-- 020: pelanggan boleh menentukan jam mulai sendiri (mis. 09.30), tidak harus sama dengan awal slot.
-- p_slot_id = slot yang memuat jam mulai. Semua slot yang tersentuh sesi ikut terkunci.
-- Parameter baru opsional, jadi tampilan lama tetap bekerja. Jalankan SEBELUM tampilan baru online.
drop function if exists public.create_booking(uuid, uuid, text, text, text);
drop function if exists public.reschedule_booking(uuid, uuid);
drop function if exists public.claim_slots(uuid, integer);

create or replace function public.claim_slots(p_slot_id uuid, p_minutes integer, p_start time default null)
returns uuid[] language plpgsql security definer set search_path = 'public' as $$
declare v_s public.schedule_slots; v_next public.schedule_slots; v_ids uuid[] := '{}'; v_need numeric; v_until numeric;
begin
  select * into v_s from public.schedule_slots where id = p_slot_id for update;
  if not found then raise exception 'Jadwal tidak ditemukan'; end if;
  if p_start is not null and (p_start < v_s.start_time or p_start >= v_s.end_time or extract(second from p_start) <> 0) then
    raise exception 'Jam mulai tidak valid. Pilih ulang jamnya.';
  end if;
  v_need := coalesce(p_minutes, extract(epoch from (v_s.end_time - v_s.start_time)) / 60);
  v_until := extract(epoch from coalesce(p_start, v_s.start_time)) / 60 + v_need;  -- menit selesai, dihitung dari pukul 00.00
  loop
    if v_s.status <> 'available' then
      if v_ids = '{}' then raise exception 'Jadwal sudah terisi, silakan pilih waktu lain'; end if;
      raise exception 'Paket ini butuh % jam berturut-turut, tetapi sebagian jamnya sudah terisi. Pilih waktu lain.', round(v_need / 60.0, 1)::float;
    end if;
    v_ids := v_ids || v_s.id;
    exit when extract(epoch from v_s.end_time) / 60 >= v_until;
    select * into v_next from public.schedule_slots where slot_date = v_s.slot_date and start_time = v_s.end_time for update;
    if not found then
      raise exception 'Paket ini butuh % jam berturut-turut. Pilih jam mulai yang lebih awal.', round(v_need / 60.0, 1)::float;
    end if;
    v_s := v_next;
  end loop;
  return v_ids;
end; $$;

create or replace function public.create_booking(p_package_id uuid, p_slot_id uuid, p_location text, p_notes text, p_scheme text, p_start_time time default null)
returns public.bookings language plpgsql security definer set search_path = 'public' as $$
declare v_pkg public.service_packages; v_slot public.schedule_slots; v_prof public.profiles; v_b public.bookings; v_ids uuid[]; v_start time;
begin
  if auth.uid() is null then raise exception 'Login diperlukan'; end if;
  if p_scheme not in ('dp','full') then raise exception 'Skema pembayaran tidak valid'; end if;
  select * into v_prof from public.profiles where id = auth.uid() and is_active;
  if not found then raise exception 'Akun tidak aktif'; end if;
  if coalesce(v_prof.phone,'') = '' then raise exception 'Lengkapi nomor telepon di profil terlebih dahulu'; end if;
  select * into v_pkg from public.service_packages where id = p_package_id and is_active;
  if not found then raise exception 'Paket tidak tersedia'; end if;
  perform public.release_expired_bookings();
  if (select count(*) from public.bookings where customer_id = auth.uid() and status = 'pending') >= 3 then
    raise exception 'Kamu masih punya 3 pesanan yang belum dibayar. Selesaikan atau batalkan dulu.';
  end if;
  v_ids := public.claim_slots(p_slot_id, v_pkg.duration_minutes, p_start_time);
  select * into v_slot from public.schedule_slots where id = p_slot_id;
  v_start := coalesce(p_start_time, v_slot.start_time);
  if public.session_start_at(v_slot.slot_date, v_start) < now() + interval '1 hour' then
    raise exception 'Jadwal ini sudah terlalu dekat atau lewat. Pilih waktu lain.';
  end if;
  update public.schedule_slots set status = 'held', held_until = now() + interval '30 minutes' where id = any(v_ids);
  insert into public.bookings (customer_id, package_id, slot_id, slot_ids, booking_date, start_time, customer_name, customer_phone, notes, location, payment_scheme, total_price, payment_deadline)
  values (auth.uid(), v_pkg.id, v_slot.id, v_ids, v_slot.slot_date, v_start, coalesce(nullif(v_prof.full_name,''),'Pelanggan'), v_prof.phone, p_notes, p_location, p_scheme, v_pkg.price, now() + interval '30 minutes')
  returning * into v_b;
  insert into public.notifications(booking_id, type, recipient) values (v_b.id, 'booking_created', 'customer');
  return v_b;
end; $$;

create or replace function public.reschedule_booking(p_booking_id uuid, p_new_slot_id uuid, p_start_time time default null)
returns public.bookings language plpgsql security definer set search_path = 'public' as $$
declare v_b public.bookings; v_new public.schedule_slots; v_st public.slot_status; v_dur integer; v_ids uuid[]; v_start time;
begin
  if not public.is_admin() then raise exception 'Hanya admin'; end if;
  select * into v_b from public.bookings where id = p_booking_id for update;
  if not found then raise exception 'Pesanan tidak ditemukan'; end if;
  if v_b.status not in ('pending','confirmed','paid') then raise exception 'Jadwal pesanan berstatus % tidak dapat diubah', v_b.status; end if;
  select duration_minutes into v_dur from public.service_packages where id = v_b.package_id;
  -- lepas slot lama dulu supaya jadwal baru boleh beririsan dengan jadwal lama pesanan ini
  update public.schedule_slots set status = 'available', held_until = null where id = any(v_b.slot_ids) and status in ('held','booked');
  v_ids := public.claim_slots(p_new_slot_id, v_dur, p_start_time);
  select * into v_new from public.schedule_slots where id = p_new_slot_id;
  v_start := coalesce(p_start_time, v_new.start_time);
  v_st := case when v_b.status = 'pending' then 'held' else 'booked' end::public.slot_status;
  update public.schedule_slots set status = v_st, held_until = case when v_b.status = 'pending' then v_b.payment_deadline end where id = any(v_ids);
  update public.bookings set slot_id = v_new.id, slot_ids = v_ids, booking_date = v_new.slot_date, start_time = v_start,
         settlement_due_at = case when v_b.status = 'confirmed' then public.calc_settlement_due(v_new.slot_date, v_start) else null end
   where id = v_b.id returning * into v_b;
  insert into public.notifications(booking_id, type, recipient, dedupe_key) values (v_b.id, 'rescheduled', 'customer', v_new.id::text || ' ' || v_start::text) on conflict do nothing;
  return v_b;
end; $$;

revoke all on function public.claim_slots(uuid, integer, time) from public, anon, authenticated;
revoke all on function public.create_booking(uuid, uuid, text, text, text, time) from public, anon;
grant execute on function public.create_booking(uuid, uuid, text, text, text, time) to authenticated;
revoke all on function public.reschedule_booking(uuid, uuid, time) from public, anon;
grant execute on function public.reschedule_booking(uuid, uuid, time) to authenticated;
notify pgrst, 'reload schema';
