-- 010: daftar/masuk via Google, gambar landing yang bisa dikelola admin, dan data grafik pendapatan.
-- Jalankan setelah 006–009. Aman dijalankan ulang.

-- ===== 1) Profil otomatis untuk pengguna Google (metadata Google: full_name / name) =====
create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path=public as $$
declare v_name text;
begin
  v_name := coalesce(nullif(new.raw_user_meta_data->>'full_name',''), nullif(new.raw_user_meta_data->>'name',''),
                     nullif(split_part(coalesce(new.email,''),'@',1),''), '');
  insert into public.profiles (id, full_name, email, phone, username, role)
  values (new.id, v_name, new.email, nullif(new.raw_user_meta_data->>'phone',''), nullif(new.raw_user_meta_data->>'username',''), 'customer')
  on conflict (id) do nothing;
  return new;
end; $$;

-- ===== 2) Gambar landing page (hero & sudut studio) =====
create table if not exists public.site_images (
  id uuid primary key default gen_random_uuid(),
  section text not null check (section in ('hero','studio')),
  title text, description text, image_url text not null,
  sort_order integer not null default 0, is_published boolean not null default true,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create index if not exists idx_site_images_section on public.site_images(section, sort_order);
alter table public.site_images enable row level security;
drop policy if exists "Public reads published site images" on public.site_images;
create policy "Public reads published site images" on public.site_images for select using (is_published);
drop policy if exists "Admin manages site images" on public.site_images;
create policy "Admin manages site images" on public.site_images for all to authenticated using (public.is_admin()) with check (public.is_admin());
drop trigger if exists site_images_updated_at on public.site_images;
create trigger site_images_updated_at before update on public.site_images for each row execute function public.set_updated_at();
grant select on public.site_images to anon, authenticated;
grant insert, update, delete on public.site_images to authenticated;

-- ===== 3) Grafik pendapatan (net = dibayar − refund). Zona waktu WIB. =====
create or replace function public.admin_revenue(p_group text default 'month', p_from date default (current_date - 365))
returns table(bucket date, net numeric, dp numeric, settlement numeric, full_paid numeric, refunded numeric, trx bigint)
language plpgsql stable security definer set search_path=public as $$
begin
  if not public.is_admin() then raise exception 'Hanya admin'; end if;
  if p_group not in ('day','week','month') then raise exception 'Grup tidak valid'; end if;
  return query
  select date_trunc(p_group, p.paid_at at time zone 'Asia/Jakarta')::date,
         sum(p.amount - case when p.status='refunded' then coalesce(p.refund_amount,0) else 0 end),
         sum(case when p.payment_type='dp' then p.amount else 0 end),
         sum(case when p.payment_type='settlement' then p.amount else 0 end),
         sum(case when p.payment_type='full' then p.amount else 0 end),
         sum(case when p.status='refunded' then coalesce(p.refund_amount,0) else 0 end),
         count(*)
  from public.payments p
  where p.status in ('paid','refunded') and p.paid_at is not null
    and (p.paid_at at time zone 'Asia/Jakarta')::date >= p_from
  group by 1 order by 1;
end; $$;
revoke all on function public.admin_revenue(text,date) from public, anon;
grant execute on function public.admin_revenue(text,date) to authenticated;
