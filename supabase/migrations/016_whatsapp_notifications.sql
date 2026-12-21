-- Notifikasi WhatsApp otomatis (Fonnte), berjalan di samping email.
-- Baris lama sengaja dibiarkan NULL agar tidak ada pesan lama yang terkirim massal.
alter table public.notifications
  add column if not exists wa_status text check (wa_status in ('pending','sent','failed','skipped')),
  add column if not exists wa_attempts integer not null default 0,
  add column if not exists wa_error text,
  add column if not exists wa_sent_at timestamptz;
alter table public.notifications alter column wa_status set default 'pending';
create index if not exists idx_notifications_wa_pending on public.notifications(created_at) where wa_status = 'pending';

-- Nomor WA admin penerima notifikasi (kosong = pakai wa_number studio)
insert into public.site_settings(key, value) values ('admin_notify_wa', '') on conflict (key) do nothing;
