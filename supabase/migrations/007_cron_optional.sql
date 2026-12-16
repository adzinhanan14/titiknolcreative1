-- 007 (OPSIONAL tapi disarankan): jadwal otomatis di Supabase.
-- Aktifkan dulu extension: Dashboard → Database → Extensions → pg_cron dan pg_net.
-- Ganti <PROJECT_REF> dan <CRON_SECRET> (samakan dengan secret CRON_SECRET pada Edge Function).

-- 1) Tiap 5 menit: lepas jadwal yang kedaluwarsa
select cron.schedule('release-expired-bookings', '*/5 * * * *', $$ select public.release_expired_bookings(); $$);

-- 2) Tiap hari 08.00 WIB (01.00 UTC): buat pengingat pelunasan & pengingat sesi besok
select cron.schedule('enqueue-reminders', '0 1 * * *', $$ select public.enqueue_reminders(); $$);

-- 3) Tiap 5 menit: kirim email yang antre (cadangan bila webhook/trigger gagal mengirim)
select cron.schedule('send-notifications', '*/5 * * * *', $$
  select net.http_post(
    url := 'https://<PROJECT_REF>.supabase.co/functions/v1/send-notifications',
    headers := jsonb_build_object('Content-Type','application/json','x-cron-secret','<CRON_SECRET>'),
    body := '{}'::jsonb
  );
$$);

-- Melihat / menghapus job:  select * from cron.job;   select cron.unschedule('send-notifications');
