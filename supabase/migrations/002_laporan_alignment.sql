-- Menyelaraskan skema dengan Laporan UTS (ERD, aturan bisnis, RLS). Jalankan setelah schema.sql dan 001.
create or replace function public.set_updated_at() returns trigger language plpgsql set search_path=public as $$
begin new.updated_at = now(); return new; end; $$;

alter table public.profiles
  add column if not exists email text, add column if not exists username text, add column if not exists address text,
  add column if not exists is_active boolean not null default true,
  add column if not exists updated_at timestamptz not null default now();
create unique index if not exists profiles_email_key on public.profiles (lower(email)) where email is not null;
create unique index if not exists profiles_username_key on public.profiles (lower(username)) where username is not null;
create index if not exists idx_profiles_role on public.profiles(role);

create or replace function public.is_admin() returns boolean language sql stable security definer set search_path=public as $$
  select exists(select 1 from public.profiles where id = auth.uid() and role = 'admin' and is_active);
$$;

create or replace function public.guard_profile_role() returns trigger language plpgsql security definer set search_path=public as $$
begin
  if new.role is distinct from old.role and auth.uid() is not null and not public.is_admin() then
    raise exception 'Role hanya dapat diubah oleh admin';
  end if;
  return new;
end; $$;
drop trigger if exists profiles_guard_role on public.profiles;
create trigger profiles_guard_role before update on public.profiles for each row execute function public.guard_profile_role();

create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path=public as $$
begin
  insert into public.profiles (id, full_name, email, phone, username, role)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name',''), new.email,
          nullif(new.raw_user_meta_data->>'phone',''), nullif(new.raw_user_meta_data->>'username',''), 'customer');
  return new;
end; $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

create table if not exists public.services (
  id uuid primary key default gen_random_uuid(), name text not null, description text, sample_photo_url text,
  is_active boolean not null default true, created_at timestamptz not null default now(), updated_at timestamptz not null default now());

alter table public.service_packages
  add column if not exists service_id uuid references public.services(id) on delete restrict,
  add column if not exists facilities text,
  add column if not exists updated_at timestamptz not null default now();
create index if not exists idx_packages_service on public.service_packages(service_id);

do $$ begin create type public.slot_status as enum ('available','held','booked','closed'); exception when duplicate_object then null; end $$;
create table if not exists public.schedule_slots (
  id uuid primary key default gen_random_uuid(), slot_date date not null, start_time time not null, end_time time not null,
  status public.slot_status not null default 'available', held_until timestamptz,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (slot_date, start_time), check (end_time > start_time));
create index if not exists idx_slots_date_status on public.schedule_slots(slot_date, status);

create or replace function public.gen_booking_code() returns text language sql volatile set search_path=public as $$
  select 'TNK-' || to_char(now() at time zone 'Asia/Jakarta','YYMMDD') || '-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,6));
$$;
alter table public.bookings
  add column if not exists booking_code text not null default public.gen_booking_code(),
  add column if not exists slot_id uuid references public.schedule_slots(id),
  add column if not exists location text,
  add column if not exists payment_scheme text not null default 'dp',
  add column if not exists payment_deadline timestamptz,
  add column if not exists updated_at timestamptz not null default now();
create unique index if not exists bookings_booking_code_key on public.bookings(booking_code);
create unique index if not exists bookings_slot_id_key on public.bookings(slot_id) where slot_id is not null and status in ('pending','confirmed','paid','completed');
do $$ begin alter table public.bookings add constraint bookings_payment_scheme_check check (payment_scheme in ('dp','full')); exception when duplicate_object then null; end $$;
create index if not exists idx_bookings_customer_id on public.bookings(customer_id);
create index if not exists idx_bookings_booking_date on public.bookings(booking_date);
create index if not exists idx_bookings_status on public.bookings(status);

do $$ begin
  if exists (select 1 from information_schema.columns where table_schema='public' and table_name='payments' and column_name='provider_reference') then
    alter table public.payments rename column provider_reference to gateway_transaction_id;
  end if;
end $$;
alter table public.payments
  add column if not exists gateway_order_id text, add column if not exists method text, add column if not exists payment_url text,
  add column if not exists expires_at timestamptz, add column if not exists refund_amount numeric(12,2) not null default 0,
  add column if not exists updated_at timestamptz not null default now();
create unique index if not exists payments_gateway_order_id_key on public.payments(gateway_order_id) where gateway_order_id is not null;
alter table public.payments drop constraint if exists payments_payment_type_check;
alter table public.payments add constraint payments_payment_type_check check (payment_type in ('dp','settlement','full'));
alter table public.payments drop constraint if exists payments_method_check;
alter table public.payments add constraint payments_method_check check (method is null or method in ('va','qris','ewallet'));
alter table public.payments drop constraint if exists payments_status_check;
alter table public.payments add constraint payments_status_check check (status in ('pending','paid','failed','expired','refunded'));
create index if not exists idx_payments_booking_id on public.payments(booking_id);
create index if not exists idx_payments_status on public.payments(status);

create table if not exists public.callback_logs (
  id uuid primary key default gen_random_uuid(), payment_id uuid references public.payments(id) on delete set null,
  payload jsonb not null, signature_valid boolean not null default false, received_at timestamptz not null default now());
create index if not exists idx_callback_logs_payment on public.callback_logs(payment_id);
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(), booking_id uuid not null references public.bookings(id) on delete cascade,
  type text not null, channel text not null default 'email' check (channel in ('email','whatsapp')),
  send_status text not null default 'pending' check (send_status in ('pending','sent','failed')),
  sent_at timestamptz, created_at timestamptz not null default now());
create index if not exists idx_notifications_booking on public.notifications(booking_id);

do $$ declare t text; begin
  foreach t in array array['profiles','services','service_packages','portfolio_items','schedule_slots','bookings','payments'] loop
    if exists (select 1 from information_schema.columns where table_schema='public' and table_name=t and column_name='updated_at') then
      execute format('drop trigger if exists %I on public.%I', t||'_updated_at', t);
      execute format('create trigger %I before update on public.%I for each row execute function public.set_updated_at()', t||'_updated_at', t);
    end if;
  end loop;
end $$;

create or replace function public.notify_status_change() returns trigger language plpgsql security definer set search_path=public as $$
begin
  if new.status is distinct from old.status then
    insert into public.notifications(booking_id, type) values (new.id, 'status_' || new.status::text);
  end if;
  return new;
end; $$;
drop trigger if exists bookings_notify_status on public.bookings;
create trigger bookings_notify_status after update of status on public.bookings for each row execute function public.notify_status_change();

alter table public.services enable row level security;
alter table public.schedule_slots enable row level security;
alter table public.callback_logs enable row level security;
alter table public.notifications enable row level security;

drop policy if exists "Admin reads all profiles" on public.profiles;
drop policy if exists "Admin updates all profiles" on public.profiles;
create policy "Admin reads all profiles" on public.profiles for select to authenticated using (public.is_admin());
create policy "Admin updates all profiles" on public.profiles for update to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "Update own profile" on public.profiles;
create policy "Update own profile" on public.profiles for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);

drop policy if exists "Public reads active services" on public.services;
drop policy if exists "Admin manages services" on public.services;
create policy "Public reads active services" on public.services for select using (is_active = true);
create policy "Admin manages services" on public.services for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Admin manages packages" on public.service_packages;
create policy "Admin manages packages" on public.service_packages for all to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "Admin manages portfolio" on public.portfolio_items;
create policy "Admin manages portfolio" on public.portfolio_items for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Logged in reads slots" on public.schedule_slots;
drop policy if exists "Admin manages slots" on public.schedule_slots;
create policy "Logged in reads slots" on public.schedule_slots for select to authenticated using (true);
create policy "Admin manages slots" on public.schedule_slots for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Admin reads all bookings" on public.bookings;
drop policy if exists "Admin updates all bookings" on public.bookings;
create policy "Admin reads all bookings" on public.bookings for select to authenticated using (public.is_admin());
create policy "Admin updates all bookings" on public.bookings for update to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Admin reads all payments" on public.payments;
create policy "Admin reads all payments" on public.payments for select to authenticated using (public.is_admin());
drop policy if exists "Admin reads callback logs" on public.callback_logs;
create policy "Admin reads callback logs" on public.callback_logs for select to authenticated using (public.is_admin());
drop policy if exists "Customer reads own notifications" on public.notifications;
drop policy if exists "Admin reads notifications" on public.notifications;
create policy "Customer reads own notifications" on public.notifications for select to authenticated using (exists (select 1 from public.bookings b where b.id = booking_id and b.customer_id = auth.uid()));
create policy "Admin reads notifications" on public.notifications for select to authenticated using (public.is_admin());

create or replace function public.release_expired_bookings() returns void language plpgsql security definer set search_path=public as $$
begin
  with e as (
    update public.bookings set status = 'expired'
    where status = 'pending' and payment_deadline is not null and payment_deadline < now() returning id, slot_id
  ), p as (
    update public.payments set status = 'expired' where status = 'pending' and booking_id in (select id from e)
  )
  update public.schedule_slots s set status = 'available', held_until = null from e where s.id = e.slot_id and s.status = 'held';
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
  select * into v_slot from public.schedule_slots where id = p_slot_id for update;
  if not found then raise exception 'Jadwal tidak ditemukan'; end if;
  if v_slot.status <> 'available' then raise exception 'Jadwal sudah terisi, silakan pilih waktu lain'; end if;
  update public.schedule_slots set status = 'held', held_until = now() + interval '30 minutes' where id = v_slot.id;
  insert into public.bookings (customer_id, package_id, slot_id, booking_date, start_time, customer_name, customer_phone, notes, location, payment_scheme, total_price, payment_deadline)
  values (auth.uid(), v_pkg.id, v_slot.id, v_slot.slot_date, v_slot.start_time, coalesce(nullif(v_prof.full_name,''),'Pelanggan'), v_prof.phone, p_notes, p_location, p_scheme, v_pkg.price, now() + interval '30 minutes')
  returning * into v_b;
  return v_b;
end; $$;

create or replace function public.cancel_booking(p_booking_id uuid) returns public.bookings language plpgsql security definer set search_path=public as $$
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
  update public.schedule_slots set status = 'available', held_until = null where id = v_b.slot_id and status = 'held';
  return v_b;
end; $$;

create or replace function public.apply_payment_result(p_order_id text, p_status text, p_gateway_txn text default null, p_method text default null)
returns void language plpgsql security definer set search_path=public as $$
declare v_p public.payments; v_b public.bookings;
begin
  if p_status not in ('paid','failed','expired') then raise exception 'Status tidak valid'; end if;
  select * into v_p from public.payments where gateway_order_id = p_order_id for update;
  if not found then raise exception 'Order tidak ditemukan'; end if;
  if v_p.status <> 'pending' then return; end if;
  select * into v_b from public.bookings where id = v_p.booking_id for update;
  update public.payments set status = p_status, gateway_transaction_id = coalesce(p_gateway_txn, gateway_transaction_id),
         method = coalesce(p_method, method), paid_at = case when p_status = 'paid' then now() else paid_at end where id = v_p.id;
  if p_status = 'paid' then
    if v_p.payment_type = 'dp' then update public.bookings set status = 'confirmed', payment_status = 'dp_paid' where id = v_b.id;
    else update public.bookings set status = 'paid', payment_status = 'paid' where id = v_b.id; end if;
    update public.schedule_slots set status = 'booked', held_until = null where id = v_b.slot_id;
  elsif v_b.status = 'pending' then
    update public.bookings set status = 'expired', payment_status = 'failed' where id = v_b.id;
    update public.schedule_slots set status = 'available', held_until = null where id = v_b.slot_id and status = 'held';
  end if;
end; $$;

create or replace function public.generate_slots(p_from date, p_to date, p_open time, p_close time, p_minutes integer)
returns integer language plpgsql security definer set search_path=public as $$
declare d date; t time; n integer := 0; c integer;
begin
  if not public.is_admin() then raise exception 'Hanya admin'; end if;
  if p_minutes < 15 or p_to < p_from then raise exception 'Parameter tidak valid'; end if;
  d := p_from;
  while d <= p_to loop
    t := p_open;
    while t + make_interval(mins => p_minutes) <= p_close loop
      insert into public.schedule_slots(slot_date, start_time, end_time) values (d, t, t + make_interval(mins => p_minutes)) on conflict do nothing;
      get diagnostics c = row_count; n := n + c;
      t := t + make_interval(mins => p_minutes);
    end loop;
    d := d + 1;
  end loop;
  return n;
end; $$;

revoke all on function public.create_booking(uuid,uuid,text,text,text) from public, anon;
revoke all on function public.cancel_booking(uuid) from public, anon;
revoke all on function public.release_expired_bookings() from public, anon;
revoke all on function public.apply_payment_result(text,text,text,text) from public, anon, authenticated;
revoke all on function public.generate_slots(date,date,time,time,integer) from public, anon;
revoke all on function public.is_admin() from public, anon;
revoke all on function public.guard_profile_role() from public, anon, authenticated;
revoke all on function public.handle_new_user() from public, anon, authenticated;
revoke all on function public.notify_status_change() from public, anon, authenticated;
grant execute on function public.create_booking(uuid,uuid,text,text,text) to authenticated;
grant execute on function public.cancel_booking(uuid) to authenticated;
grant execute on function public.release_expired_bookings() to authenticated;
grant execute on function public.generate_slots(date,date,time,time,integer) to authenticated;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.apply_payment_result(text,text,text,text) to service_role;
