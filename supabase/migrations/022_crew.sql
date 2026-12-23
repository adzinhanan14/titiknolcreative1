-- 022: pembagian tim. Admin mencatat kru dan menugaskannya ke pesanan.
-- Satu kru tidak bisa bertugas di dua pesanan aktif yang jam sesinya bertabrakan.
-- Jalankan SEBELUM tampilan baru online (halaman Pesanan dan Jadwal membaca tabel ini). Aman dijalankan ulang.

create table if not exists public.crew_members (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(btrim(name)) between 1 and 80),
  role text not null default 'Fotografer' check (length(role) <= 60),
  phone text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
create table if not exists public.booking_crew (
  booking_id uuid not null references public.bookings(id) on delete cascade,
  crew_id uuid not null references public.crew_members(id) on delete restrict,
  created_at timestamptz not null default now(),
  primary key (booking_id, crew_id)
);
create index if not exists idx_booking_crew_crew on public.booking_crew(crew_id);

-- Hanya admin. Penugasan hanya bisa ditulis lewat set_booking_crew supaya aturan bentrok selalu berlaku.
alter table public.crew_members enable row level security;
alter table public.booking_crew enable row level security;
drop policy if exists "Admin manages crew" on public.crew_members;
create policy "Admin manages crew" on public.crew_members for all to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "Admin reads booking crew" on public.booking_crew;
create policy "Admin reads booking crew" on public.booking_crew for select to authenticated using (public.is_admin());
revoke all on public.crew_members, public.booking_crew from public, anon, authenticated;
grant select, insert, update, delete on public.crew_members to authenticated;
grant select on public.booking_crew to authenticated;

-- Rentang sesi sebenarnya. Paket tanpa durasi: sampai akhir slotnya.
create or replace function public.session_range(b public.bookings) returns tsrange
language sql stable security definer set search_path = 'public' as $$
  select tsrange(b.booking_date + b.start_time, greatest(b.booking_date + b.start_time, coalesce(
    b.booking_date + b.start_time + make_interval(mins => (select p.duration_minutes from public.service_packages p where p.id = b.package_id)),
    (select max(s.slot_date + s.end_time) from public.schedule_slots s where s.id = any(b.slot_ids)),
    b.booking_date + b.start_time + interval '2 hours')));
$$;

-- Pesanan aktif lain milik kru ini yang jamnya bertabrakan.
create or replace function public.crew_clash(p_crew_id uuid, p_booking public.bookings) returns public.bookings
language sql stable security definer set search_path = 'public' as $$
  select o.* from public.booking_crew c join public.bookings o on o.id = c.booking_id
   where c.crew_id = p_crew_id and o.id <> p_booking.id
     and o.status in ('pending','confirmed','paid','completed')
     and o.booking_date between p_booking.booking_date - 1 and p_booking.booking_date + 1
     and public.session_range(o) && public.session_range(p_booking)
   order by o.start_time limit 1;
$$;

create or replace function public.set_booking_crew(p_booking_id uuid, p_crew_ids uuid[]) returns void
language plpgsql security definer set search_path = 'public' as $$
declare v_b public.bookings; v_c public.crew_members; v_o public.bookings; v_ids uuid[] := coalesce(p_crew_ids, '{}'); v_found int := 0;
begin
  if not public.is_admin() then raise exception 'Hanya admin'; end if;
  select * into v_b from public.bookings where id = p_booking_id for update;
  if not found then raise exception 'Pesanan tidak ditemukan'; end if;
  if v_b.status in ('cancelled','expired') then raise exception 'Pesanan ini sudah tidak aktif, tim tidak bisa diatur.'; end if;
  -- kru dikunci berurutan: dua admin tidak bisa menugaskan orang yang sama ke dua tempat sekaligus
  for v_c in select * from public.crew_members where id = any(v_ids) order by id for update loop
    v_found := v_found + 1;
    if not v_c.is_active and not exists (select 1 from public.booking_crew where booking_id = v_b.id and crew_id = v_c.id) then
      raise exception '% sudah nonaktif.', v_c.name;
    end if;
    v_o := public.crew_clash(v_c.id, v_b);
    if v_o.id is not null then
      raise exception '% sudah bertugas di pesanan % (mulai %). Pilih kru lain.', v_c.name, v_o.booking_code, to_char(v_o.start_time, 'HH24:MI');
    end if;
  end loop;
  if v_found <> (select count(distinct x) from unnest(v_ids) x) then raise exception 'Kru tidak ditemukan. Muat ulang halaman.'; end if;
  delete from public.booking_crew where booking_id = v_b.id and crew_id <> all(v_ids);
  insert into public.booking_crew(booking_id, crew_id) select v_b.id, x from (select distinct unnest(v_ids) x) t on conflict do nothing;
end; $$;

-- Jadwal dipindah atau pesanan aktif lagi: kru yang jadi bentrok dilepas, sisanya tetap.
create or replace function public.bookings_recheck_crew() returns trigger
language plpgsql security definer set search_path = 'public' as $$
begin
  if new.status not in ('pending','confirmed','paid','completed') then return null; end if;
  if (new.booking_date, new.start_time) is not distinct from (old.booking_date, old.start_time)
     and old.status in ('pending','confirmed','paid','completed') then return null; end if;
  perform 1 from public.crew_members where id in (select crew_id from public.booking_crew where booking_id = new.id) order by id for update;
  delete from public.booking_crew c where c.booking_id = new.id and (public.crew_clash(c.crew_id, new)).id is not null;
  return null;
end; $$;
drop trigger if exists bookings_recheck_crew on public.bookings;
create trigger bookings_recheck_crew after update of booking_date, start_time, status on public.bookings
  for each row execute function public.bookings_recheck_crew();

revoke all on function public.session_range(public.bookings) from public, anon, authenticated;
revoke all on function public.crew_clash(uuid, public.bookings) from public, anon, authenticated;
revoke all on function public.bookings_recheck_crew() from public, anon, authenticated;
revoke all on function public.set_booking_crew(uuid, uuid[]) from public, anon, authenticated;
grant execute on function public.set_booking_crew(uuid, uuid[]) to authenticated;

do $$ declare t text; begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach t in array array['crew_members','booking_crew'] loop
      if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
        execute format('alter publication supabase_realtime add table public.%I', t);
      end if;
    end loop;
  end if;
end $$;
notify pgrst, 'reload schema';
