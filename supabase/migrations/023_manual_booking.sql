-- 023: pesanan manual. Admin mencatat pesanan dari WhatsApp/datang langsung (tanpa akun pelanggan)
-- dan pembayaran tunai/transfer di luar Midtrans. Jalankan SEBELUM tampilan baru online. Aman dijalankan ulang.

-- customer_id kosong = pesanan manual. Kebijakan baca pelanggan (auth.uid() = customer_id) otomatis tidak cocok.
alter table public.bookings alter column customer_id drop not null;
alter table public.payments drop constraint if exists payments_method_check;
alter table public.payments add constraint payments_method_check
  check (method is null or method in ('va','qris','ewallet','card','other','cash','transfer'));

-- Pesanan manual tidak punya email atau halaman pesanan, jadi notifikasi otomatis dilewati. Admin mengabari lewat WhatsApp.
create or replace function public.skip_manual_notifications() returns trigger
language plpgsql security definer set search_path = 'public' as $$
begin
  if exists (select 1 from public.bookings where id = new.booking_id and customer_id is null) then return null; end if;
  return new;
end; $$;
drop trigger if exists notifications_skip_manual on public.notifications;
create trigger notifications_skip_manual before insert on public.notifications
  for each row execute function public.skip_manual_notifications();

-- Uang yang diterima langsung oleh admin. p_kind: 'dp' | 'full' (belum bayar) atau 'settlement' (sudah DP).
-- Berlaku juga untuk pesanan online yang akhirnya dibayar tunai; tagihan Midtrans yang masih terbuka digugurkan.
create or replace function public.record_manual_payment(p_booking_id uuid, p_kind text, p_method text) returns public.bookings
language plpgsql security definer set search_path = 'public' as $$
declare v_b public.bookings; v_amount numeric; v_order text;
begin
  if not public.is_admin() then raise exception 'Hanya admin'; end if;
  if p_method is null or p_method not in ('cash','transfer') then raise exception 'Metode pembayaran tidak valid'; end if;
  select * into v_b from public.bookings where id = p_booking_id for update;
  if not found then raise exception 'Pesanan tidak ditemukan'; end if;
  if v_b.status = 'pending' and p_kind in ('dp','full') then
    v_amount := case when p_kind = 'dp' then v_b.dp_amount else v_b.total_price end;
    update public.bookings set payment_scheme = p_kind where id = v_b.id;
  elsif v_b.status = 'confirmed' and p_kind = 'settlement' then
    v_amount := v_b.total_price - v_b.dp_amount;
  else
    raise exception 'Pembayaran ini tidak cocok dengan status pesanan. Muat ulang halaman.';
  end if;
  update public.payments set status = 'expired' where booking_id = v_b.id and status = 'pending';
  v_order := v_b.booking_code || '-' || upper(p_kind) || '-MANUAL-' || substr(gen_random_uuid()::text, 1, 8);
  insert into public.payments(booking_id, amount, payment_type, provider, gateway_order_id, method, status)
  values (v_b.id, v_amount, p_kind, 'manual', v_order, p_method, 'pending');
  perform public.apply_payment_result(v_order, 'paid', null, p_method);
  select * into v_b from public.bookings where id = v_b.id;
  return v_b;
end; $$;

-- p_pay: 'none' (belum bayar, jadwal tetap ditahan tanpa batas waktu) | 'dp' | 'full'. p_price kosong = harga paket.
create or replace function public.create_manual_booking(
  p_name text, p_phone text, p_package_id uuid, p_slot_id uuid, p_start_time time, p_location text,
  p_notes text default null, p_price numeric default null, p_pay text default 'none', p_method text default null
) returns public.bookings language plpgsql security definer set search_path = 'public' as $$
declare v_pkg public.service_packages; v_slot public.schedule_slots; v_b public.bookings; v_ids uuid[]; v_price numeric;
begin
  if not public.is_admin() then raise exception 'Hanya admin'; end if;
  if coalesce(btrim(p_name),'') = '' then raise exception 'Nama pelanggan wajib diisi'; end if;
  if regexp_replace(coalesce(p_phone,''), '\D', '', 'g') !~ '^(62|0)?8\d{7,12}$' then raise exception 'Nomor WhatsApp belum valid'; end if;
  if coalesce(btrim(p_location),'') = '' then raise exception 'Lokasi wajib diisi'; end if;
  if p_pay is null or p_pay not in ('none','dp','full') then raise exception 'Pilihan pembayaran tidak valid'; end if;
  select * into v_pkg from public.service_packages where id = p_package_id and is_active;
  if not found then raise exception 'Paket tidak tersedia'; end if;
  v_price := coalesce(p_price, v_pkg.price);
  if v_price < 1000 or v_price > 1000000000 then raise exception 'Harga tidak valid'; end if;
  perform public.release_expired_bookings();
  v_ids := public.claim_slots(p_slot_id, v_pkg.duration_minutes, p_start_time);
  select * into v_slot from public.schedule_slots where id = p_slot_id;
  if v_slot.slot_date < (now() at time zone 'Asia/Jakarta')::date then raise exception 'Tanggal ini sudah lewat'; end if;
  insert into public.bookings (customer_id, package_id, slot_id, slot_ids, booking_date, start_time, customer_name, customer_phone, notes, location, payment_scheme, total_price, payment_deadline)
  values (null, v_pkg.id, v_slot.id, v_ids, v_slot.slot_date, coalesce(p_start_time, v_slot.start_time), btrim(p_name), btrim(p_phone),
          nullif(btrim(p_notes),''), btrim(p_location), case when p_pay = 'dp' then 'dp' else 'full' end, v_price, null)
  returning * into v_b;
  if p_pay <> 'none' then v_b := public.record_manual_payment(v_b.id, p_pay, p_method); end if;
  return v_b;
end; $$;

-- Sama seperti sebelumnya, kecuali: pembayaran manual tidak bisa direfund lewat Midtrans, langsung ditandai transfer manual.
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
    update public.payments set refund_amount = round(amount * v_pct / 100.0, 2),
           refund_status = case when provider = 'manual' then 'manual_needed' else 'requested' end
     where booking_id = v_b.id and status = 'paid' and refund_status = 'none';
    v_total := round(v_paid * v_pct / 100.0, 2);
  end if;
  update public.bookings set status = 'cancelled', cancel_reason = coalesce(nullif(trim(p_reason),''), cancel_reason), cancel_requested_at = coalesce(cancel_requested_at, now())
   where id = v_b.id;
  update public.schedule_slots set status = 'available', held_until = null where id = any(v_b.slot_ids) and status in ('held','booked');
  return jsonb_build_object('booking_id', v_b.id, 'paid', v_paid, 'refund_percent', v_pct, 'refund_total', v_total);
end; $$;

revoke all on function public.skip_manual_notifications() from public, anon, authenticated;
revoke all on function public.record_manual_payment(uuid, text, text) from public, anon, authenticated;
revoke all on function public.create_manual_booking(text, text, uuid, uuid, time, text, text, numeric, text, text) from public, anon, authenticated;
grant execute on function public.record_manual_payment(uuid, text, text) to authenticated;
grant execute on function public.create_manual_booking(text, text, uuid, uuid, time, text, text, numeric, text, text) to authenticated;
notify pgrst, 'reload schema';
