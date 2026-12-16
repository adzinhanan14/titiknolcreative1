-- Enable Supabase Realtime for public catalogue and admin operations.
-- Safe to rerun: absent tables and already-published tables are skipped.
do $$
declare
  v_table text;
  v_tables text[] := array[
    'services',
    'service_packages',
    'portfolio_items',
    'site_images',
    'testimonials',
    'site_settings',
    'bookings',
    'schedule_slots',
    'payments',
    'profiles'
  ];
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    raise notice 'Publication supabase_realtime is unavailable; skipping realtime table registration.';
    return;
  end if;

  foreach v_table in array v_tables loop
    if to_regclass(format('public.%I', v_table)) is not null
      and not exists (
        select 1 from pg_publication_tables
        where pubname = 'supabase_realtime'
          and schemaname = 'public'
          and tablename = v_table
      ) then
      execute format('alter publication supabase_realtime add table public.%I', v_table);
    end if;
  end loop;
end $$;
