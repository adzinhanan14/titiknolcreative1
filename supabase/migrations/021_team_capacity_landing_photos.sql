-- 021: satu jam bisa dipesan beberapa pelanggan sekaligus (tim berbeda, tempat berbeda),
-- foto beranda diatur per posisi, dan data footer. Jalankan SEBELUM tampilan baru online.
--
-- Kapasitas = site_settings.slot_capacity (1–10, awal 4). booked_count dan status slot tidak lagi
-- diisi manual oleh fungsi pesanan: trigger menghitungnya dari pesanan aktif. Fungsi lama yang masih
-- menulis status (cancel_booking, apply_payment_result, dst.) tetap aman karena nilainya dihitung ulang.
--   available = masih ada tim · held = penuh, ada yang belum bayar · booked = penuh · closed = ditutup admin

/* ================= Pengaturan baru ================= */
insert into public.site_settings(key, value) values
  ('slot_capacity', '4'),
  ('instagram_studio_url', 'https://www.instagram.com/titiknol.studio/'),
  ('maps_query', 'TitiknoL CreativE Studio, Jl. Wonocatur No.11, Banguntapan, Bantul')
on conflict (key) do nothing;
update public.site_settings set value = 'https://www.instagram.com/titiknol_creative/' where key = 'instagram_url' and coalesce(value,'') = '';
update public.site_settings set value = 'Jl. Wonocatur No.11, Banguntapan, Bantul, Yogyakarta' where key = 'studio_address' and coalesce(value,'') = '';

drop policy if exists "Public reads public settings" on public.site_settings;
create policy "Public reads public settings" on public.site_settings for select
  using (key in ('studio_name','wa_number','studio_email','studio_address','open_hours','instagram_url','instagram_studio_url','tiktok_url','youtube_url','maps_query','refund_full_days','settlement_due_days','slot_capacity'));

/* ================= Foto beranda per posisi ================= */
do $$ declare c text; begin
  for c in select conname from pg_constraint where conrelid = 'public.site_images'::regclass and contype = 'c' and pg_get_constraintdef(oid) like '%section%' loop
    execute format('alter table public.site_images drop constraint %I', c);
  end loop;
end $$;
alter table public.site_images add constraint site_images_section_check
  check (section in ('hero','collage','chapter','statement','works','studio'));

/* ================= Kapasitas jadwal ================= */
drop index if exists public.bookings_slot_id_key;  -- dulu: satu slot hanya satu pesanan
create index if not exists idx_bookings_slot_id on public.bookings(slot_id);
alter table public.schedule_slots add column if not exists booked_count integer not null default 0;

create or replace function public.slot_capacity() returns integer
language sql stable security definer set search_path = 'public' as $$
  select least(10, greatest(1, coalesce(
    (select value::int from public.site_settings where key = 'slot_capacity' and value ~ '^\d{1,3}$'), 4)));
$$;

-- Hitung ulang isi slot setiap kali barisnya ditulis.
create or replace function public.slot_occupancy() returns trigger
language plpgsql security definer set search_path = 'public' as $$
declare v_all int; v_pending int; v_until timestamptz;
begin
  select count(*), count(*) filter (where status = 'pending'), min(payment_deadline) filter (where status = 'pending')
    into v_all, v_pending, v_until
    from public.bookings
   where booking_date = new.slot_date and new.id = any(slot_ids) and status in ('pending','confirmed','paid','completed');
  new.booked_count := v_all;
  if new.status <> 'closed' then
    new.status := (case when v_all < public.slot_capacity() then 'available' when v_pending > 0 then 'held' else 'booked' end)::public.slot_status;
  end if;
  new.held_until := case when new.status = 'held' then v_until end;
  return new;
end; $$;
drop trigger if exists schedule_slots_occupancy on public.schedule_slots;
create trigger schedule_slots_occupancy before insert or update on public.schedule_slots
  for each row execute function public.slot_occupancy();

-- Sentuh slot supaya trigger di atas menghitung ulang; dikunci berurutan agar tidak deadlock.
create or replace function public.refresh_slots(p_ids uuid[]) returns void
language plpgsql security definer set search_path = 'public' as $$
begin
  perform 1 from public.schedule_slots where id = any(p_ids) order by slot_date, start_time for update;
  update public.schedule_slots set booked_count = booked_count where id = any(p_ids);
end; $$;

create or replace function public.bookings_refresh_slots() returns trigger
language plpgsql security definer set search_path = 'public' as $$
begin
  perform public.refresh_slots(
    case when tg_op = 'INSERT' then '{}'::uuid[] else coalesce(old.slot_ids, '{}') end
    || case when tg_op = 'DELETE' then '{}'::uuid[] else coalesce(new.slot_ids, '{}') end);
  return null;
end; $$;
drop trigger if exists bookings_refresh_slots on public.bookings;
create trigger bookings_refresh_slots after insert or delete or update of status, slot_ids, booking_date on public.bookings
  for each row execute function public.bookings_refresh_slots();

-- Kapasitas diubah admin → jadwal mendatang langsung menyesuaikan.
create or replace function public.capacity_changed() returns trigger
language plpgsql security definer set search_path = 'public' as $$
begin
  perform public.refresh_slots(array(select id from public.schedule_slots where slot_date >= (now() at time zone 'Asia/Jakarta')::date));
  return null;
end; $$;
drop trigger if exists site_settings_capacity on public.site_settings;
create trigger site_settings_capacity after update of value on public.site_settings
  for each row when (new.key = 'slot_capacity' and new.value is distinct from old.value) execute function public.capacity_changed();

-- p_ignore: pesanan yang sedang dipindah tidak ikut dihitung.
drop function if exists public.claim_slots(uuid, integer, time);
create or replace function public.claim_slots(p_slot_id uuid, p_minutes integer, p_start time default null, p_ignore uuid default null)
returns uuid[] language plpgsql security definer set search_path = 'public' as $$
declare v_s public.schedule_slots; v_next public.schedule_slots; v_ids uuid[] := '{}'; v_need numeric; v_until numeric; v_used int;
begin
  select * into v_s from public.schedule_slots where id = p_slot_id for update;
  if not found then raise exception 'Jadwal tidak ditemukan'; end if;
  if p_start is not null and (p_start < v_s.start_time or p_start >= v_s.end_time or extract(second from p_start) <> 0) then
    raise exception 'Jam mulai tidak valid. Pilih ulang jamnya.';
  end if;
  v_need := coalesce(p_minutes, extract(epoch from (v_s.end_time - v_s.start_time)) / 60);
  v_until := extract(epoch from coalesce(p_start, v_s.start_time)) / 60 + v_need;  -- menit selesai, dihitung dari pukul 00.00
  loop
    -- slot sudah terkunci, jadi dua pelanggan tidak bisa merebut tim terakhir bersamaan
    select count(*) into v_used from public.bookings
     where booking_date = v_s.slot_date and v_s.id = any(slot_ids) and status in ('pending','confirmed','paid','completed') and id is distinct from p_ignore;
    if v_s.status = 'closed' or v_used >= public.slot_capacity() then
      if v_ids = '{}' then raise exception 'Jadwal sudah penuh, silakan pilih waktu lain'; end if;
      raise exception 'Paket ini butuh % jam berturut-turut, tetapi sebagian jamnya sudah penuh. Pilih waktu lain.', round(v_need / 60.0, 1)::float;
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
  insert into public.bookings (customer_id, package_id, slot_id, slot_ids, booking_date, start_time, customer_name, customer_phone, notes, location, payment_scheme, total_price, payment_deadline)
  values (auth.uid(), v_pkg.id, v_slot.id, v_ids, v_slot.slot_date, v_start, coalesce(nullif(v_prof.full_name,''),'Pelanggan'), v_prof.phone, p_notes, p_location, p_scheme, v_pkg.price, now() + interval '30 minutes')
  returning * into v_b;
  insert into public.notifications(booking_id, type, recipient) values (v_b.id, 'booking_created', 'customer');
  return v_b;
end; $$;

create or replace function public.reschedule_booking(p_booking_id uuid, p_new_slot_id uuid, p_start_time time default null)
returns public.bookings language plpgsql security definer set search_path = 'public' as $$
declare v_b public.bookings; v_new public.schedule_slots; v_dur integer; v_ids uuid[]; v_start time;
begin
  if not public.is_admin() then raise exception 'Hanya admin'; end if;
  select * into v_b from public.bookings where id = p_booking_id for update;
  if not found then raise exception 'Pesanan tidak ditemukan'; end if;
  if v_b.status not in ('pending','confirmed','paid') then raise exception 'Jadwal pesanan berstatus % tidak dapat diubah', v_b.status; end if;
  select duration_minutes into v_dur from public.service_packages where id = v_b.package_id;
  v_ids := public.claim_slots(p_new_slot_id, v_dur, p_start_time, v_b.id);
  select * into v_new from public.schedule_slots where id = p_new_slot_id;
  v_start := coalesce(p_start_time, v_new.start_time);
  update public.bookings set slot_id = v_new.id, slot_ids = v_ids, booking_date = v_new.slot_date, start_time = v_start,
         settlement_due_at = case when v_b.status = 'confirmed' then public.calc_settlement_due(v_new.slot_date, v_start) else null end
   where id = v_b.id returning * into v_b;
  insert into public.notifications(booking_id, type, recipient, dedupe_key) values (v_b.id, 'rescheduled', 'customer', v_new.id::text || ' ' || v_start::text) on conflict do nothing;
  return v_b;
end; $$;

revoke all on function public.claim_slots(uuid, integer, time, uuid) from public, anon, authenticated;
revoke all on function public.refresh_slots(uuid[]) from public, anon, authenticated;
revoke all on function public.slot_capacity() from public, anon, authenticated;
revoke all on function public.slot_occupancy() from public, anon, authenticated;
revoke all on function public.bookings_refresh_slots() from public, anon, authenticated;
revoke all on function public.capacity_changed() from public, anon, authenticated;

-- isi booked_count dan status untuk jadwal yang sudah ada
update public.schedule_slots set booked_count = booked_count;
notify pgrst, 'reload schema';
