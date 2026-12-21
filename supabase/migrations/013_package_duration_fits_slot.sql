-- 013: Tolak pemesanan / pindah jadwal bila durasi paket lebih panjang dari slot.
-- Tanpa cek ini, paket 180 menit bisa dipesan di slot 120 menit dan bentrok dengan slot berikutnya.
-- Jalankan setelah 006. Isi create_booking sama dengan versi 006, hanya ditambah cek durasi.

create or replace function public.create_booking(p_package_id uuid, p_slot_id uuid, p_location text, p_notes text, p_scheme text)
returns public.bookings language plpgsql security definer set search_path=public as $$
declare v_pkg public.service_packages; v_slot public.schedule_slots; v_prof public.profiles; v_b public.bookings;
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
  select * into v_slot from public.schedule_slots where id = p_slot_id for update;
  if not found then raise exception 'Jadwal tidak ditemukan'; end if;
  if v_slot.status <> 'available' then raise exception 'Jadwal sudah terisi, silakan pilih waktu lain'; end if;
  if public.session_start_at(v_slot.slot_date, v_slot.start_time) < now() + interval '1 hour' then
    raise exception 'Jadwal ini sudah terlalu dekat atau lewat. Pilih waktu lain.';
  end if;
  if v_pkg.duration_minutes is not null
     and v_pkg.duration_minutes > extract(epoch from (v_slot.end_time - v_slot.start_time)) / 60 then
    raise exception 'Durasi paket (% menit) lebih panjang dari slot jadwal ini. Hubungi admin untuk sesi panjang.', v_pkg.duration_minutes;
  end if;
  update public.schedule_slots set status = 'held', held_until = now() + interval '30 minutes' where id = v_slot.id;
  insert into public.bookings (customer_id, package_id, slot_id, booking_date, start_time, customer_name, customer_phone, notes, location, payment_scheme, total_price, payment_deadline)
  values (auth.uid(), v_pkg.id, v_slot.id, v_slot.slot_date, v_slot.start_time, coalesce(nullif(v_prof.full_name,''),'Pelanggan'), v_prof.phone, p_notes, p_location, p_scheme, v_pkg.price, now() + interval '30 minutes')
  returning * into v_b;
  insert into public.notifications(booking_id, type, recipient) values (v_b.id, 'booking_created', 'customer');
  return v_b;
end; $$;

create or replace function public.reschedule_booking(p_booking_id uuid, p_new_slot_id uuid) returns public.bookings
language plpgsql security definer set search_path=public as $$
declare v_b public.bookings; v_new public.schedule_slots; v_old_status public.slot_status; v_dur integer;
begin
  if not public.is_admin() then raise exception 'Hanya admin'; end if;
  select * into v_b from public.bookings where id = p_booking_id for update;
  if not found then raise exception 'Pesanan tidak ditemukan'; end if;
  if v_b.status not in ('pending','confirmed','paid') then raise exception 'Jadwal pesanan berstatus % tidak dapat diubah', v_b.status; end if;
  select * into v_new from public.schedule_slots where id = p_new_slot_id for update;
  if not found then raise exception 'Slot baru tidak ditemukan'; end if;
  if v_new.status <> 'available' then raise exception 'Slot baru sudah terisi, pilih slot lain'; end if;
  select duration_minutes into v_dur from public.service_packages where id = v_b.package_id;
  if v_dur is not null and v_dur > extract(epoch from (v_new.end_time - v_new.start_time)) / 60 then
    raise exception 'Durasi paket (% menit) lebih panjang dari slot baru', v_dur;
  end if;
  v_old_status := case when v_b.status = 'pending' then 'held'::public.slot_status else 'booked'::public.slot_status end;
  update public.schedule_slots set status = 'available', held_until = null where id = v_b.slot_id;
  update public.schedule_slots set status = v_old_status,
         held_until = case when v_old_status = 'held'::public.slot_status then v_b.payment_deadline else null end where id = v_new.id;
  update public.bookings set slot_id = v_new.id, booking_date = v_new.slot_date, start_time = v_new.start_time,
         settlement_due_at = case when v_b.status = 'confirmed' then public.calc_settlement_due(v_new.slot_date, v_new.start_time) else null end
   where id = v_b.id returning * into v_b;
  insert into public.notifications(booking_id, type, recipient, dedupe_key) values (v_b.id, 'rescheduled', 'customer', v_new.id::text);
  return v_b;
end; $$;

revoke all on function public.create_booking(uuid,uuid,text,text,text) from public, anon;
grant execute on function public.create_booking(uuid,uuid,text,text,text) to authenticated;
revoke all on function public.reschedule_booking(uuid,uuid) from public, anon;
grant execute on function public.reschedule_booking(uuid,uuid) to authenticated;
