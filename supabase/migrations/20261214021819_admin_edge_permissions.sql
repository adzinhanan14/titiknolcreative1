-- Minimum Data API privileges for the existing payment and notification Edge Functions.
grant select on public.bookings, public.profiles, public.service_packages, public.site_settings,
  public.payments, public.notifications to service_role;
grant insert, update on public.payments to service_role;
grant update on public.notifications to service_role;
grant insert on public.callback_logs to service_role;
grant execute on function public.release_expired_bookings() to service_role;

-- Internal helper can read non-public site settings.
revoke all on function public.setting(text,text) from public, anon, authenticated;

-- Remove only the placeholder contact information seeded by 006.
update public.site_settings set value = '' where
  (key = 'wa_number' and value = '6280000000000')
  or (key = 'studio_address' and value = 'Alamat studio — ubah di Admin → Konten → Pengaturan')
  or (key = 'studio_email' and value = 'hello@titiknolcreative.id');
