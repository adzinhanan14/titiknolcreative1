-- 006: alur realistis — pembayaran Midtrans (DP/lunas/pelunasan), refund, notifikasi email,
-- konten situs (testimoni/portofolio/pengaturan), reschedule & pembatalan oleh admin.
-- Jalankan SETELAH 001–005. Aman dijalankan ulang (idempotent).

-- ============ PENGATURAN SITUS ============
create table if not exists public.site_settings (
  key text primary key, value text not null default '', updated_at timestamptz not null default now());
insert into public.site_settings(key, value) values
  ('studio_name','Titiknol Creative'),
  ('wa_number','6280000000000'),            -- GANTI: format 62xxxxxxxxxx tanpa + / 0
  ('studio_email','hello@titiknolcreative.id'),
  ('studio_address','Alamat studio — ubah di Admin → Konten → Pengaturan'),
  ('open_hours','Senin–Sabtu, 09.00–17.00 WIB'),
  ('instagram_url',''), ('tiktok_url',''), ('youtube_url',''),
  ('admin_notify_email',''),                -- email admin yang menerima pemberitahuan pesanan baru
  ('refund_full_days','3'),                 -- batal >= N hari sebelum sesi: refund penuh; kurang dari itu: DP hangus
  ('settlement_due_days','1')               -- pelunasan paling lambat N hari sebelum sesi
on conflict (key) do nothing;

create table if not exists public.testimonials (
  id uuid primary key default gen_random_uuid(), customer_name text not null, role_label text,
  quote text not null, sort_order integer not null default 0, is_published boolean not null default true,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());
alter table public.portfolio_items
  add column if not exists sort_order integer not null default 0,
  add column if not exists is_featured boolean not null default false;

-- ============ KOLOM BARU ============
alter table public.bookings
  add column if not exists settlement_due_at timestamptz,
  add column if not exists cancel_requested_at timestamptz,
  add column if not exists cancel_reason text,
  add column if not exists completed_at timestamptz;
alter table public.payments
  add column if not exists snap_token text,
  add column if not exists needs_review boolean not null default false,
  add column if not exists refund_status text not null default 'none',
  add column if not exists refund_note text,
  add column if not exists refunded_at timestamptz;
alter table public.payments drop constraint if exists payments_refund_status_check;
alter table public.payments add constraint payments_refund_status_check
  check (refund_status in ('none','requested','processed','manual_needed'));
alter table public.payments drop constraint if exists payments_method_check;
alter table public.payments add constraint payments_method_check
  check (method is null or method in ('va','qris','ewallet','card','other'));
-- satu transaksi pending per jenis per pesanan (mencegah tagihan ganda)
create unique index if not exists payments_one_pending_per_type
  on public.payments(booking_id, payment_type) where status = 'pending';

alter table public.notifications
  add column if not exists recipient text not null default 'customer' check (recipient in ('customer','admin')),
  add column if not exists attempts integer not null default 0,
  add column if not exists last_error text,
  add column if not exists dedupe_key text,
  add column if not exists meta jsonb;
create unique index if not exists notifications_dedupe_key
  on public.notifications(booking_id, type, recipient, dedupe_key) where dedupe_key is not null;
create index if not exists idx_notifications_pending on public.notifications(send_status, created_at) where send_status = 'pending';

-- ============ HELPER ============
create or replace function public.setting(p_key text, p_default text default null) returns text
language sql stable security definer set search_path=public as $$
  select coalesce((select value from public.site_settings where key = p_key), p_default);
$$;

create or replace function public.session_start_at(p_date date, p_time time) returns timestamptz
language sql immutable as $$ select (p_date + p_time) at time zone 'Asia/Jakarta'; $$;

-- Tenggat pelunasan: N hari sebelum sesi (23:59 WIB), minimal 12 jam dari sekarang, tidak melewati jam sesi.
create or replace function public.calc_settlement_due(p_date date, p_time time) returns timestamptz
language plpgsql stable security definer set search_path=public as $$
declare d int := coalesce(nullif(public.setting('settlement_due_days','1'),'')::int, 1); v_due timestamptz; v_start timestamptz;
begin
  v_start := public.session_start_at(p_date, p_time);
  v_due := ((p_date - d) + time '23:59') at time zone 'Asia/Jakarta';
  return least(v_start, greatest(v_due, now() + interval '12 hours'));
end; $$;

-- ============ TRIGGER: notifikasi status & aturan transisi ============
create or replace function public.notify_status_change() returns trigger language plpgsql security definer set search_path=public as $$
begin
  if new.status is distinct from old.status then
    insert into public.notifications(booking_id, type, recipient) values (new.id, 'status_' || new.status::text, 'customer');
    if new.status in ('confirmed','paid') then
      insert into public.notifications(booking_id, type, recipient) values (new.id, 'admin_payment', 'admin');
    end if;
    if new.status = 'completed' then new.completed_at := coalesce(new.completed_at, now()); end if;
  end if;
  return new;
end; $$;

create or replace function public.guard_booking_transition() returns trigger language plpgsql security definer set search_path=public as $$
begin
  if new.status is distinct from old.status then
    if old.status in ('completed','cancelled','expired') then
      raise exception 'Pesanan berstatus % tidak dapat diubah lagi', old.status;
    end if;
    if new.status = 'completed' and old.status <> 'paid' and auth.uid() is not null then
      raise exception 'Pesanan baru bisa diselesaikan setelah lunas';
    end if;
  end if;
  return new;
end; $$;
drop trigger if exists bookings_guard_transition on public.bookings;
create trigger bookings_guard_transition before update of status on public.bookings for each row execute function public.guard_booking_transition();
drop trigger if exists bookings_notify_status on public.bookings;
create trigger bookings_notify_status before update of status on public.bookings for each row execute function public.notify_status_change();
-- (BEFORE agar completed_at ikut tersimpan; notifikasi tetap tercatat dalam transaksi yang sama)

-- ============ PEMBAYARAN: hasil dari Midtrans (hanya service_role) ============
create or replace function public.apply_payment_result(p_order_id text, p_status text, p_gateway_txn text default null, p_method text default null)
returns void language plpgsql security definer set search_path=public as $$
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

  if v_p.status <> 'pending' then return; end if;   -- callback ganda diabaikan (idempoten)

  update public.payments set status = p_status, gateway_transaction_id = coalesce(p_gateway_txn, gateway_transaction_id),
         method = coalesce(p_method, method), paid_at = case when p_status = 'paid' then now() else paid_at end where id = v_p.id;

  if p_status = 'paid' then
    if v_b.status in ('expired','cancelled') then
      -- uang masuk padahal pesanan sudah gugur: jangan hidupkan lagi, tandai untuk ditinjau admin (refund)
      update public.payments set needs_review = true, refund_status = 'requested', refund_amount = amount where id = v_p.id;
      insert into public.notifications(booking_id, type, recipient, dedupe_key) values (v_b.id, 'admin_needs_review', 'admin', v_p.id::text) on conflict do nothing;
      return;
    end if;
    if v_p.payment_type = 'dp' then
      update public.bookings set status='confirmed', payment_status='dp_paid',
             settlement_due_at = public.calc_settlement_due(v_b.booking_date, v_b.start_time) where id = v_b.id;
    else
      update public.bookings set status='paid', payment_status='paid', settlement_due_at = null where id = v_b.id;
    end if;
    update public.schedule_slots set status='booked', held_until=null where id = v_b.slot_id;
  elsif v_b.status = 'pending' then
    -- DP/lunas gagal atau kedaluwarsa → pesanan gugur, jadwal dilepas. (Pelunasan gagal tidak menggugurkan pesanan.)
    update public.bookings set status='expired', payment_status='failed' where id = v_b.id;
    update public.schedule_slots set status='available', held_until=null where id = v_b.slot_id and status='held';
  end if;
end; $$;

-- ============ PESAN, BATAL, KEDALUWARSA ============
create or replace function public.release_expired_bookings() returns void language plpgsql security definer set search_path=public as $$
begin
  with e as (
    update public.bookings set status = 'expired'
    where status = 'pending' and payment_deadline is not null and payment_deadline < now() returning id, slot_id
  ), p as (
    update public.payments set status = 'expired' where status = 'pending' and booking_id in (select id from e)
  )
  update public.schedule_slots s set status = 'available', held_until = null from e where s.id = e.slot_id and s.status = 'held';
  -- tagihan pelunasan yang sudah lewat batas + toleransi 15 menit (Midtrans sudah kedaluwarsa duluan)
  update public.payments set status = 'expired'
   where status = 'pending' and payment_type = 'settlement' and expires_at is not null and expires_at < now() - interval '15 minutes';
end; $$;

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
  update public.schedule_slots set status = 'held', held_until = now() + interval '30 minutes' where id = v_slot.id;
  insert into public.bookings (customer_id, package_id, slot_id, booking_date, start_time, customer_name, customer_phone, notes, location, payment_scheme, total_price, payment_deadline)
  values (auth.uid(), v_pkg.id, v_slot.id, v_slot.slot_date, v_slot.start_time, coalesce(nullif(v_prof.full_name,''),'Pelanggan'), v_prof.phone, p_notes, p_location, p_scheme, v_pkg.price, now() + interval '30 minutes')
  returning * into v_b;
  insert into public.notifications(booking_id, type, recipient) values (v_b.id, 'booking_created', 'customer');
  return v_b;
end; $$;

-- Pelanggan: batal sebelum bayar (langsung) ...
-- (cancel_booking dari 002 tetap dipakai)
-- ... atau ajukan pembatalan setelah bayar (diproses admin sesuai kebijakan refund)
create or replace function public.request_cancellation(p_booking_id uuid, p_reason text) returns public.bookings
language plpgsql security definer set search_path=public as $$
declare v_b public.bookings;
begin
  select * into v_b from public.bookings where id = p_booking_id and customer_id = auth.uid() for update;
  if not found then raise exception 'Pesanan tidak ditemukan'; end if;
  if v_b.status not in ('confirmed','paid') then raise exception 'Pembatalan tidak dapat diajukan pada status ini'; end if;
  if v_b.cancel_requested_at is not null then raise exception 'Pengajuan pembatalan sudah dikirim, tunggu konfirmasi admin'; end if;
  update public.bookings set cancel_requested_at = now(), cancel_reason = nullif(trim(p_reason),'') where id = v_b.id returning * into v_b;
  insert into public.notifications(booking_id, type, recipient, dedupe_key) values (v_b.id, 'admin_cancel_requested', 'admin', now()::text);
  return v_b;
end; $$;

-- Admin: batalkan + hitung refund. p_refund_percent null = ikut kebijakan (refund_full_days).
create or replace function public.admin_cancel_booking(p_booking_id uuid, p_reason text default null, p_refund_percent integer default null)
returns jsonb language plpgsql security definer set search_path=public as $$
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
  select coalesce(sum(amount),0) into v_paid from public.payments where booking_id = v_b.id and status = 'paid';

  update public.payments set status = 'expired' where booking_id = v_b.id and status = 'pending';
  if v_pct > 0 and v_paid > 0 then
    update public.payments set refund_amount = round(amount * v_pct / 100.0, 2), refund_status = 'requested'
     where booking_id = v_b.id and status = 'paid';
    v_total := round(v_paid * v_pct / 100.0, 2);
  end if;
  update public.bookings set status = 'cancelled', cancel_reason = coalesce(nullif(trim(p_reason),''), cancel_reason), cancel_requested_at = coalesce(cancel_requested_at, now())
   where id = v_b.id;
  update public.schedule_slots set status = 'available', held_until = null where id = v_b.slot_id and status in ('held','booked');
  return jsonb_build_object('booking_id', v_b.id, 'paid', v_paid, 'refund_percent', v_pct, 'refund_total', v_total);
end; $$;

-- Admin: tandai refund manual selesai (VA/transfer bank tidak bisa direfund lewat API)
create or replace function public.mark_refund_manual_done(p_payment_id uuid) returns void
language plpgsql security definer set search_path=public as $$
declare v_p public.payments;
begin
  if not public.is_admin() then raise exception 'Hanya admin'; end if;
  select * into v_p from public.payments where id = p_payment_id for update;
  if not found or v_p.refund_status not in ('requested','manual_needed') then raise exception 'Tidak ada refund yang menunggu'; end if;
  update public.payments set status='refunded', refund_status='processed', refunded_at=now() where id = v_p.id;
  if not exists (select 1 from public.payments where booking_id = v_p.booking_id and status = 'paid') then
    update public.bookings set payment_status = 'refunded' where id = v_p.booking_id;
  end if;
  insert into public.notifications(booking_id, type, recipient, dedupe_key) values (v_p.booking_id, 'refund_processed', 'customer', v_p.id::text) on conflict do nothing;
end; $$;

-- Admin: ubah jadwal (atomik: tahan slot baru, lepas slot lama, kabari pelanggan)
create or replace function public.reschedule_booking(p_booking_id uuid, p_new_slot_id uuid) returns public.bookings
language plpgsql security definer set search_path=public as $$
declare v_b public.bookings; v_new public.schedule_slots; v_old_status public.slot_status;
begin
  if not public.is_admin() then raise exception 'Hanya admin'; end if;
  select * into v_b from public.bookings where id = p_booking_id for update;
  if not found then raise exception 'Pesanan tidak ditemukan'; end if;
  if v_b.status not in ('pending','confirmed','paid') then raise exception 'Jadwal pesanan berstatus % tidak dapat diubah', v_b.status; end if;
  select * into v_new from public.schedule_slots where id = p_new_slot_id for update;
  if not found then raise exception 'Slot baru tidak ditemukan'; end if;
  if v_new.status <> 'available' then raise exception 'Slot baru sudah terisi, pilih slot lain'; end if;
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

-- Admin: tutup / buka tanggal
create or replace function public.set_date_closed(p_date date, p_closed boolean) returns integer
language plpgsql security definer set search_path=public as $$
declare n int;
begin
  if not public.is_admin() then raise exception 'Hanya admin'; end if;
  if p_closed then
    update public.schedule_slots set status='closed' where slot_date = p_date and status = 'available';
  else
    update public.schedule_slots set status='available' where slot_date = p_date and status = 'closed';
  end if;
  get diagnostics n = row_count; return n;
end; $$;

-- ============ PENGINGAT OTOMATIS (dipanggil pg_cron, lihat 007) ============
create or replace function public.enqueue_reminders() returns integer language plpgsql security definer set search_path=public as $$
declare n int := 0; c int; today date := (now() at time zone 'Asia/Jakarta')::date;
begin
  -- ingatkan pelunasan: tiap hari saat tenggat <= 3 hari lagi
  insert into public.notifications(booking_id, type, recipient, dedupe_key)
  select b.id, 'settlement_reminder', 'customer', today::text from public.bookings b
   where b.status = 'confirmed' and b.cancel_requested_at is null and b.settlement_due_at is not null
     and b.settlement_due_at <= now() + interval '3 days'
  on conflict do nothing;
  get diagnostics c = row_count; n := n + c;
  -- ingatkan sesi besok
  insert into public.notifications(booking_id, type, recipient, dedupe_key)
  select b.id, 'session_reminder', 'customer', b.booking_date::text from public.bookings b
   where b.status in ('confirmed','paid') and b.booking_date = today + 1
  on conflict do nothing;
  get diagnostics c = row_count; n := n + c;
  perform public.release_expired_bookings();
  return n;
end; $$;

-- ============ KONTEN: RLS & GRANT ============
alter table public.site_settings enable row level security;
alter table public.testimonials enable row level security;

drop policy if exists "Public reads public settings" on public.site_settings;
create policy "Public reads public settings" on public.site_settings for select
  using (key in ('studio_name','wa_number','studio_email','studio_address','open_hours','instagram_url','tiktok_url','youtube_url','refund_full_days','settlement_due_days'));
drop policy if exists "Admin manages settings" on public.site_settings;
create policy "Admin manages settings" on public.site_settings for all to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "Public reads published testimonials" on public.testimonials;
create policy "Public reads published testimonials" on public.testimonials for select using (is_published);
drop policy if exists "Admin manages testimonials" on public.testimonials;
create policy "Admin manages testimonials" on public.testimonials for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- trigger updated_at untuk tabel baru
do $$ declare t text; begin
  foreach t in array array['site_settings','testimonials'] loop
    execute format('drop trigger if exists %I on public.%I', t||'_updated_at', t);
    execute format('create trigger %I before update on public.%I for each row execute function public.set_updated_at()', t||'_updated_at', t);
  end loop;
end $$;

-- Grant eksplisit (RLS tetap membatasi). Catatan: 004/005 hanya memberi SELECT.
grant select on public.site_settings, public.testimonials, public.portfolio_items to anon, authenticated;
grant insert, update, delete on public.site_settings, public.testimonials, public.portfolio_items,
      public.services, public.service_packages, public.schedule_slots to authenticated;
grant select on public.schedule_slots, public.bookings, public.payments, public.notifications, public.callback_logs to authenticated;
grant update on public.bookings, public.profiles to authenticated;

revoke all on function public.request_cancellation(uuid,text) from public, anon;
revoke all on function public.admin_cancel_booking(uuid,text,integer) from public, anon;
revoke all on function public.mark_refund_manual_done(uuid) from public, anon;
revoke all on function public.reschedule_booking(uuid,uuid) from public, anon;
revoke all on function public.set_date_closed(date,boolean) from public, anon;
revoke all on function public.enqueue_reminders() from public, anon, authenticated;
revoke all on function public.apply_payment_result(text,text,text,text) from public, anon, authenticated;
revoke all on function public.calc_settlement_due(date,time) from public, anon, authenticated;
grant execute on function public.request_cancellation(uuid,text) to authenticated;
grant execute on function public.admin_cancel_booking(uuid,text,integer) to authenticated;
grant execute on function public.mark_refund_manual_done(uuid) to authenticated;
grant execute on function public.reschedule_booking(uuid,uuid) to authenticated;
grant execute on function public.set_date_closed(date,boolean) to authenticated;
grant execute on function public.apply_payment_result(text,text,text,text) to service_role;
grant execute on function public.enqueue_reminders() to service_role;

-- ============ STORAGE (foto portofolio & paket) ============
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('portfolio','portfolio', true, 5242880, array['image/jpeg','image/png','image/webp']),
  ('package-images','package-images', true, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
drop policy if exists "Public reads site images" on storage.objects;
create policy "Public reads site images" on storage.objects for select using (bucket_id in ('portfolio','package-images'));
drop policy if exists "Admin writes site images" on storage.objects;
create policy "Admin writes site images" on storage.objects for all to authenticated
  using (bucket_id in ('portfolio','package-images') and public.is_admin())
  with check (bucket_id in ('portfolio','package-images') and public.is_admin());

-- ============ DATA AWAL (contoh, ubah lewat Admin) ============
update public.service_packages set
  duration_minutes = coalesce(duration_minutes, v.d),
  facilities = coalesce(facilities, v.f)
from (values
  ('Basic',   30,  E'1 sesi foto 30 menit\n1 fotografer\n10 foto edit (soft file)\nLatar studio putih'),
  ('Standar', 60,  E'1 sesi foto 60 menit\n1 fotografer\n20 foto edit (soft file)\nPilihan 2 latar studio\n1 cetak 10R + frame'),
  ('Keluarga',90,  E'1 sesi foto 90 menit\n1 fotografer\nHingga 8 orang\n25 foto edit (soft file)\n1 cetak 16R + frame'),
  ('Premium', 120, E'1 sesi foto 120 menit\n1 fotografer + 1 asisten\n40 foto edit (soft file)\nSemua latar studio\n1 album + 2 cetak 10R')
) as v(n, d, f) where service_packages.name = v.n;

