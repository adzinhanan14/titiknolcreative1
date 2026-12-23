-- 024: pengiriman hasil foto. Admin menyimpan link folder foto (Google Drive dll.) di pesanan; pelanggan membukanya dari akunnya.
-- Jalankan SEBELUM tampilan baru online. Aman dijalankan ulang.
-- Hak akses memakai kebijakan bookings yang ada: hanya admin yang bisa mengubah, pelanggan hanya membaca pesanannya sendiri.
alter table public.bookings add column if not exists photo_url text;
-- hanya https: link ini dibuka pelanggan, jadi skema lain (javascript:, http:) ditolak
alter table public.bookings drop constraint if exists bookings_photo_url_check;
alter table public.bookings add constraint bookings_photo_url_check
  check (photo_url is null or (photo_url ~ '^https://[^[:space:]]+$' and length(photo_url) <= 1000));
notify pgrst, 'reload schema';
