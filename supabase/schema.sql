-- Skema dasar starter. Urutan: schema.sql -> migrations/001 -> 002 -> 003 (sudah diterapkan ke project Supabase live).
create type public.app_role as enum ('customer','admin');
create type public.booking_status as enum ('pending','confirmed','completed','cancelled');
create type public.payment_status as enum ('unpaid','dp_paid','paid','failed','refunded');

create table public.profiles(
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  phone text,
  role public.app_role not null default 'customer',
  created_at timestamptz not null default now()
);

create table public.service_packages(
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  price numeric(12,2) not null check(price>=0),
  duration_minutes integer,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.portfolio_items(
  id uuid primary key default gen_random_uuid(),
  title text not null,
  category text,
  image_url text not null,
  description text,
  is_published boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.bookings(
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.profiles(id),
  package_id uuid not null references public.service_packages(id),
  booking_date date not null,
  start_time time not null,
  customer_name text not null,
  customer_phone text not null,
  notes text,
  status public.booking_status not null default 'pending',
  payment_status public.payment_status not null default 'unpaid',
  total_price numeric(12,2) not null check(total_price>=0),
  dp_amount numeric(12,2) generated always as(round(total_price*0.5,2)) stored,
  created_at timestamptz not null default now()
);

create table public.payments(
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings(id) on delete cascade,
  amount numeric(12,2) not null check(amount>0),
  payment_type text not null check(payment_type in('dp','settlement')),
  provider text,
  provider_reference text,
  status text not null default 'pending',
  paid_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.service_packages enable row level security;
alter table public.portfolio_items enable row level security;
alter table public.bookings enable row level security;
alter table public.payments enable row level security;

create policy "Public reads active packages" on public.service_packages for select using(is_active=true);
create policy "Public reads published portfolio" on public.portfolio_items for select using(is_published=true);
create policy "Read own profile" on public.profiles for select to authenticated using(auth.uid()=id);
create policy "Update own profile" on public.profiles for update to authenticated using(auth.uid()=id) with check(auth.uid()=id);
create policy "Customer reads own bookings" on public.bookings for select to authenticated using(auth.uid()=customer_id);
create policy "Customer reads own payments" on public.payments for select to authenticated using(exists(select 1 from public.bookings b where b.id=booking_id and b.customer_id=auth.uid()));

-- Admin policies
create policy "Admin reads all profiles" on public.profiles for select to authenticated using(
  exists(select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin')
);
create policy "Admin updates all profiles" on public.profiles for update to authenticated using(
  exists(select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin')
);
create policy "Admin reads all bookings" on public.bookings for select to authenticated using(
  exists(select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin')
);
create policy "Admin updates all bookings" on public.bookings for update to authenticated using(
  exists(select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin')
);
create policy "Admin reads all payments" on public.payments for select to authenticated using(
  exists(select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin')
);
create policy "Admin reads all packages" on public.service_packages for select to authenticated using(
  exists(select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin')
);
create policy "Admin manages packages" on public.service_packages for all to authenticated using(
  exists(select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin')
);
create policy "Admin manages portfolio" on public.portfolio_items for all to authenticated using(
  exists(select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin')
);

-- Trigger function for auto profile creation
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', ''),
    'customer'
  );
  return new;
end;
$$;

-- Trigger on auth.users insert
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- Trigger function for updated_at
create or replace function public.set_updated_at()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- Add updated_at to tables that need it
alter table public.profiles add column if not exists updated_at timestamptz not null default now();
alter table public.service_packages add column if not exists updated_at timestamptz not null default now();
alter table public.portfolio_items add column if not exists updated_at timestamptz not null default now();
alter table public.bookings add column if not exists updated_at timestamptz not null default now();
alter table public.payments add column if not exists updated_at timestamptz not null default now();

create trigger profiles_updated_at before update on public.profiles for each row execute procedure public.set_updated_at();
create trigger service_packages_updated_at before update on public.service_packages for each row execute procedure public.set_updated_at();
create trigger portfolio_items_updated_at before update on public.portfolio_items for each row execute procedure public.set_updated_at();
create trigger bookings_updated_at before update on public.bookings for each row execute procedure public.set_updated_at();
create trigger payments_updated_at before update on public.payments for each row execute procedure public.set_updated_at();

-- Indexes for performance
create index if not exists idx_bookings_customer_id on public.bookings(customer_id);
create index if not exists idx_bookings_booking_date on public.bookings(booking_date);
create index if not exists idx_bookings_status on public.bookings(status);
create index if not exists idx_payments_booking_id on public.payments(booking_id);
create index if not exists idx_payments_status on public.payments(status);
create index if not exists idx_profiles_role on public.profiles(role);

-- Function to check booking conflicts
create or replace function public.check_booking_conflict(
  p_package_id uuid,
  p_booking_date date,
  p_start_time time,
  p_duration_minutes integer,
  p_exclude_booking_id uuid default null
)
returns boolean language plpgsql security definer set search_path = public as $$
declare
  v_end_time time;
  v_conflict boolean;
begin
  v_end_time := p_start_time + (p_duration_minutes || ' minutes')::interval;

  select exists(
    select 1 from public.bookings b
    join public.service_packages sp on sp.id = b.package_id
    where b.package_id = p_package_id
      and b.booking_date = p_booking_date
      and b.status in ('pending', 'confirmed')
      and (p_exclude_booking_id is null or b.id != p_exclude_booking_id)
      and b.start_time < v_end_time
      and (b.start_time + (sp.duration_minutes || ' minutes')::interval) > p_start_time
  ) into v_conflict;

  return v_conflict;
end;
$$;

-- Jangan pernah mengekspos service_role key di frontend.