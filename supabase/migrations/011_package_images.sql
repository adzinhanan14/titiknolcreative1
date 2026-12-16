-- 011: foto paket yang bisa dikelola admin (Admin > Layanan > tab Paket).
-- Aman dijalankan ulang. Tidak mengubah atau menghapus data yang ada.
alter table public.service_packages add column if not exists image_url text;
comment on column public.service_packages.image_url is 'URL foto paket (bucket package-images atau /landing/... bawaan). Tampil di kartu paket beranda.';
