-- 017: penjadwal pengiriman notifikasi (email + WhatsApp) tiap 5 menit.
-- Kunci rahasia dibuat acak di Vault (tidak pernah ditampilkan). Edge Function memeriksanya lewat cron_secret_ok().
create extension if not exists pg_net;
create extension if not exists pg_cron;

do $$ begin
  if not exists (select 1 from vault.secrets where name = 'notify_cron_secret') then
    perform vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'notify_cron_secret', 'Kunci pemanggil send-notifications dari pg_cron');
  end if;
end $$;

create or replace function public.cron_secret_ok(p_secret text)
returns boolean language sql security definer set search_path = '' stable as $$
  select exists (select 1 from vault.decrypted_secrets where name = 'notify_cron_secret' and decrypted_secret = p_secret and coalesce(p_secret, '') <> '');
$$;
revoke all on function public.cron_secret_ok(text) from public, anon, authenticated;
grant execute on function public.cron_secret_ok(text) to service_role;

-- Pemanggil fungsi (dipakai pg_cron dan untuk uji manual)
create or replace function public.invoke_send_notifications()
returns bigint language sql security definer set search_path = '' as $$
  select net.http_post(
    url := 'https://imezgueqddoowubpflyx.supabase.co/functions/v1/send-notifications',
    headers := jsonb_build_object('Content-Type', 'application/json',
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'notify_cron_secret')),
    body := '{}'::jsonb,
    timeout_milliseconds := 30000
  );
$$;
revoke all on function public.invoke_send_notifications() from public, anon, authenticated;

-- Notifikasi lama dari pesanan uji sebelum penjadwal aktif: jangan dikirim
update public.notifications set send_status = 'failed', last_error = 'tidak dikirim: dibuat sebelum penjadwal notifikasi aktif'
where send_status = 'pending' and created_at < '2026-12-22';

-- Tiap 5 menit: kirim notifikasi yang antre (email + WhatsApp)
select cron.schedule('send-notifications', '*/5 * * * *', $$ select public.invoke_send_notifications(); $$);
-- Lepas pesanan kedaluwarsa & pengingat harian BELUM diaktifkan (lihat 007_cron_optional.sql).
-- Lihat / hapus job: select * from cron.job;  select cron.unschedule('send-notifications');
