-- 018: paket panjang mengunci semua slot yang dipakai, pembayaran terlambat tercatat,
-- akun nonaktif tidak bisa mengaktifkan diri, nama paket nonaktif terlihat di pesanan pemiliknya,
-- dan pelepasan pesanan kedaluwarsa + cek status Midtrans berjalan otomatis.

-- 1) Semua slot yang dipakai satu pesanan (slot_id tetap = slot pertama)
alter table public.bookings add column if not exists slot_ids uuid[] not null default '{}';
update public.bookings set slot_ids = array[slot_id] where slot_id is not null and slot_ids = '{}';

-- Kunci slot berurutan mulai p_slot_id sampai durasi terpenuhi. Gagal bila ada yang terisi / tidak bersambung.
create or replace function public.claim_slots(p_slot_id uuid, p_minutes integer)
returns uuid[] language plpgsql security definer set search_path = 'public' as $$
declare v_s public.schedule_slots; v_next public.schedule_slots; v_ids uuid[] := '{}'; v_got numeric := 0; v_need int := coalesce(p_minutes, 0);
begin
  select * into v_s from public.schedule_slots where id = p_slot_id for update;
  if not found then raise exception 'Jadwal tidak ditemukan'; end if;
  loop
    if v_s.status <> 'available' then
      if v_ids = '{}' then raise exception 'Jadwal sudah terisi, silakan pilih waktu lain'; end if;
      raise exception 'Paket ini butuh % jam berturut-turut, tetapi sebagian jamnya sudah terisi. Pilih waktu lain.', round(v_need / 60.0, 1)::float;
    end if;
    v_ids := v_ids || v_s.id;
    v_got := v_got + extract(epoch from (v_s.end_time - v_s.start_time)) / 60;
    exit when v_got >= v_need;
    select * into v_next from public.schedule_slots where slot_date = v_s.slot_date and start_time = v_s.end_time for update;
    if not found then
      raise exception 'Paket ini butuh % jam berturut-turut. Pilih jam mulai yang lebih awal.', round(v_need / 60.0, 1)::float;
    end if;
    v_s := v_next;
  end loop;
  return v_ids;
end; $$;
revoke all on function public.claim_slots(uuid, integer) from public, anon, authenticated;

create or replace function public.create_booking(p_package_id uuid, p_slot_id uuid, p_location text, p_notes text, p_scheme text)
returns public.bookings language plpgsql security definer set search_path = 'public' as $$
declare v_pkg public.service_packages; v_slot public.schedule_slots; v_prof public.profiles; v_b public.bookings; v_ids uuid[];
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
  v_ids := public.claim_slots(p_slot_id, v_pkg.duration_minutes);
  select * into v_slot from public.schedule_slots where id = p_slot_id;
  if public.session_start_at(v_slot.slot_date, v_slot.start_time) < now() + interval '1 hour' then
    raise exception 'Jadwal ini sudah terlalu dekat atau lewat. Pilih waktu lain.';
  end if;
  update public.schedule_slots set status = 'held', held_until = now() + interval '30 minutes' where id = any(v_ids);
  insert into public.bookings (customer_id, package_id, slot_id, slot_ids, booking_date, start_time, customer_name, customer_phone, notes, location, payment_scheme, total_price, payment_deadline)
  values (auth.uid(), v_pkg.id, v_slot.id, v_ids, v_slot.slot_date, v_slot.start_time, coalesce(nullif(v_prof.full_name,''),'Pelanggan'), v_prof.phone, p_notes, p_location, p_scheme, v_pkg.price, now() + interval '30 minutes')
  returning * into v_b;
  insert into public.notifications(booking_id, type, recipient) values (v_b.id, 'booking_created', 'customer');
  return v_b;
end; $$;

create or replace function public.reschedule_booking(p_booking_id uuid, p_new_slot_id uuid)
returns public.bookings language plpgsql security definer set search_path = 'public' as $$
declare v_b public.bookings; v_new public.schedule_slots; v_st public.slot_status; v_dur integer; v_ids uuid[];
begin
  if not public.is_admin() then raise exception 'Hanya admin'; end if;
  select * into v_b from public.bookings where id = p_booking_id for update;
  if not found then raise exception 'Pesanan tidak ditemukan'; end if;
  if v_b.status not in ('pending','confirmed','paid') then raise exception 'Jadwal pesanan berstatus % tidak dapat diubah', v_b.status; end if;
  select duration_minutes into v_dur from public.service_packages where id = v_b.package_id;
  -- lepas slot lama dulu supaya jadwal baru boleh beririsan dengan jadwal lama pesanan ini
  update public.schedule_slots set status = 'available', held_until = null where id = any(v_b.slot_ids) and status in ('held','booked');
  v_ids := public.claim_slots(p_new_slot_id, v_dur);
  select * into v_new from public.schedule_slots where id = p_new_slot_id;
  v_st := case when v_b.status = 'pending' then 'held' else 'booked' end::public.slot_status;
  update public.schedule_slots set status = v_st, held_until = case when v_b.status = 'pending' then v_b.payment_deadline end where id = any(v_ids);
  update public.bookings set slot_id = v_new.id, slot_ids = v_ids, booking_date = v_new.slot_date, start_time = v_new.start_time,
         settlement_due_at = case when v_b.status = 'confirmed' then public.calc_settlement_due(v_new.slot_date, v_new.start_time) else null end
   where id = v_b.id returning * into v_b;
  insert into public.notifications(booking_id, type, recipient, dedupe_key) values (v_b.id, 'rescheduled', 'customer', v_new.id::text) on conflict do nothing;
  return v_b;
end; $$;

create or replace function public.release_expired_bookings()
returns void language plpgsql security definer set search_path = 'public' as $$
begin
  with e as (
    update public.bookings set status = 'expired'
    where status = 'pending' and payment_deadline is not null and payment_deadline < now() returning id, slot_ids
  ), p as (
    update public.payments set status = 'expired' where status = 'pending' and booking_id in (select id from e)
  )
  update public.schedule_slots s set status = 'available', held_until = null from e where s.id = any(e.slot_ids) and s.status = 'held';
  update public.payments set status = 'expired'
   where status = 'pending' and payment_type = 'settlement' and expires_at is not null and expires_at < now() - interval '15 minutes';
end; $$;

create or replace function public.cancel_booking(p_booking_id uuid)
returns public.bookings language plpgsql security definer set search_path = 'public' as $$
declare v_b public.bookings;
begin
  select * into v_b from public.bookings where id = p_booking_id and customer_id = auth.uid() for update;
  if not found then raise exception 'Pesanan tidak ditemukan'; end if;
  if v_b.status in ('completed','cancelled','expired') then raise exception 'Pesanan tidak dapat dibatalkan'; end if;
  if exists (select 1 from public.payments where booking_id = v_b.id and status = 'paid') then
    raise exception 'Pesanan sudah dibayar. Hubungi admin untuk pembatalan dan refund';
  end if;
  update public.bookings set status = 'cancelled' where id = v_b.id returning * into v_b;
  update public.payments set status = 'expired' where booking_id = v_b.id and status = 'pending';
  update public.schedule_slots set status = 'available', held_until = null where id = any(v_b.slot_ids) and status = 'held';
  return v_b;
end; $$;

create or replace function public.admin_cancel_booking(p_booking_id uuid, p_reason text default null, p_refund_percent integer default null)
returns jsonb language plpgsql security definer set search_path = 'public' as $$
declare v_b public.bookings; v_days int; v_full int; v_pct int; v_total numeric := 0; v_paid numeric;
begin
  if not public.is_admin() then raise exception 'Hanya admin'; end if;
  select * into v_b from public.bookings where id = p_booking_id for update;
  if not found then raise exception 'Pesanan tidak ditemukan'; end if;
  if v_b.status in ('completed','cancelled','expired') then raise exception 'Pesanan tidak dapat dibatalkan'; end if;
  v_full := coalesce(nullif(public.setting('refund_full_days','3'),'')::int, 3);
  v_days := v_b.booking_date - (now() at time zone 'Asia/Jakarta')::date;
  v_pct := coalesce(p_refund_percent, case when v_days >= v_full then 100 else 0 end);
  if v_pct < 0 or v_pct > 100 then raise exception 'Persentase refund tidak valid'; end if;
  -- pembayaran yang sudah ditandai refund penuh (uang dobel/terlambat) tidak ikut dipotong kebijakan ini
  select coalesce(sum(amount),0) into v_paid from public.payments where booking_id = v_b.id and status = 'paid' and refund_status = 'none';

  update public.payments set status = 'expired' where booking_id = v_b.id and status = 'pending';
  if v_pct > 0 and v_paid > 0 then
    update public.payments set refund_amount = round(amount * v_pct / 100.0, 2), refund_status = 'requested'
     where booking_id = v_b.id and status = 'paid' and refund_status = 'none';
    v_total := round(v_paid * v_pct / 100.0, 2);
  end if;
  update public.bookings set status = 'cancelled', cancel_reason = coalesce(nullif(trim(p_reason),''), cancel_reason), cancel_requested_at = coalesce(cancel_requested_at, now())
   where id = v_b.id;
  update public.schedule_slots set status = 'available', held_until = null where id = any(v_b.slot_ids) and status in ('held','booked');
  return jsonb_build_object('booking_id', v_b.id, 'paid', v_paid, 'refund_percent', v_pct, 'refund_total', v_total);
end; $$;

-- 2) Uang masuk selalu dicatat, walau tagihannya sudah ditandai kedaluwarsa/gagal
create or replace function public.apply_payment_result(p_order_id text, p_status text, p_gateway_txn text default null, p_method text default null)
returns void language plpgsql security definer set search_path = 'public' as $$
declare v_p public.payments; v_b public.bookings;
begin
  if p_status not in ('paid','failed','expired','refunded') then raise exception 'Status tidak valid'; end if;
  select * into v_p from public.payments where gateway_order_id = p_order_id for update;
  if not found then raise exception 'Order tidak ditemukan'; end if;
  select * into v_b from public.bookings where id = v_p.booking_id for update;

  if p_status = 'refunded' then
    if v_p.status = 'paid' then
      update public.payments set status='refunded', refund_status='processed', refunded_at=now(),
             refund_amount = case when refund_amount > 0 then refund_amount else amount end where id = v_p.id;
      if not exists (select 1 from public.payments where booking_id = v_b.id and status = 'paid') then
        update public.bookings set payment_status = 'refunded' where id = v_b.id;
      end if;
      insert into public.notifications(booking_id, type, recipient, dedupe_key) values (v_b.id, 'refund_processed', 'customer', v_p.id::text) on conflict do nothing;
    end if;
    return;
  end if;

  if v_p.status in ('paid','refunded') then return; end if;               -- callback ganda diabaikan (idempoten)
  if v_p.status <> 'pending' and p_status <> 'paid' then return; end if;  -- tagihan sudah gugur: hanya uang masuk yang berarti

  update public.payments set status = p_status, gateway_transaction_id = coalesce(p_gateway_txn, gateway_transaction_id),
         method = coalesce(p_method, method), paid_at = case when p_status = 'paid' then now() else paid_at end where id = v_p.id;

  if p_status = 'paid' then
    if (v_p.payment_type = 'settlement' and v_b.status <> 'confirmed')
       or (v_p.payment_type <> 'settlement' and v_b.status <> 'pending') then
      -- pesanan sudah gugur, atau tagihan ini sudah dilunasi lewat tagihan lain: tandai untuk refund
      update public.payments set needs_review = true, refund_status = 'requested', refund_amount = amount where id = v_p.id;
      insert into public.notifications(booking_id, type, recipient, dedupe_key) values (v_b.id, 'admin_needs_review', 'admin', v_p.id::text) on conflict do nothing;
      return;
    end if;
    -- tagihan lain untuk kewajiban yang sama tidak perlu dibayar lagi
    update public.payments set status = 'expired' where booking_id = v_b.id and id <> v_p.id and status = 'pending';
    if v_p.payment_type = 'dp' then
      update public.bookings set status='confirmed', payment_status='dp_paid',
             settlement_due_at = public.calc_settlement_due(v_b.booking_date, v_b.start_time) where id = v_b.id;
    else
      update public.bookings set status='paid', payment_status='paid', settlement_due_at = null where id = v_b.id;
    end if;
    update public.schedule_slots set status='booked', held_until=null where id = any(v_b.slot_ids);
  elsif v_b.status = 'pending' then
    update public.bookings set status='expired', payment_status='failed' where id = v_b.id;
    update public.schedule_slots set status='available', held_until=null where id = any(v_b.slot_ids) and status='held';
  end if;
end; $$;

-- 3) Hanya admin yang boleh mengubah role dan status aktif akun
create or replace function public.guard_profile_role()
returns trigger language plpgsql security definer set search_path = 'public' as $$
begin
  if auth.uid() is not null and not public.is_admin() then
    if new.role is distinct from old.role then raise exception 'Role hanya dapat diubah oleh admin'; end if;
    if new.is_active is distinct from old.is_active then raise exception 'Status akun hanya dapat diubah oleh admin'; end if;
  end if;
  return new;
end; $$;

-- 4) Pelanggan tetap bisa membaca paket yang pernah dipesannya walau sudah dinonaktifkan
drop policy if exists "Customer reads booked packages" on public.service_packages;
create policy "Customer reads booked packages" on public.service_packages for select to authenticated
  using (exists (select 1 from public.bookings b where b.package_id = service_packages.id and b.customer_id = (select auth.uid())));

-- 5) Rapikan hak akses fungsi internal
alter function public.session_start_at(date, time) set search_path = '';
revoke all on function public.check_booking_conflict(uuid, date, time, integer, uuid) from public, anon, authenticated;
revoke all on function public.guard_booking_transition() from public, anon, authenticated;

-- 6) Otomatis tiap 5 menit: tanya status tagihan ke Midtrans (cadangan webhook), lalu lepas pesanan kedaluwarsa
create or replace function public.invoke_sync_payment()
returns bigint language sql security definer set search_path = '' as $$
  select net.http_post(
    url := 'https://imezgueqddoowubpflyx.supabase.co/functions/v1/sync-payment',
    headers := jsonb_build_object('Content-Type', 'application/json',
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'notify_cron_secret')),
    body := '{}'::jsonb,
    timeout_milliseconds := 30000
  );
$$;
revoke all on function public.invoke_sync_payment() from public, anon, authenticated;
select cron.schedule('sync-payment', '*/5 * * * *', $$ select public.invoke_sync_payment(); $$);
select cron.schedule('release-expired-bookings', '*/5 * * * *', $$ select public.release_expired_bookings(); $$);
-- Pengingat harian (enqueue_reminders) belum dijadwalkan; perintahnya ada di 007_cron_optional.sql.
