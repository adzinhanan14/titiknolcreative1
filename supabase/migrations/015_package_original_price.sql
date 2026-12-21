-- 015: Harga normal (sebelum promo) untuk ditampilkan sebagai harga coret.
-- Diisi dari teks "Harga normal RpX." yang ditulis migrasi 014, lalu teks itu dihapus dari deskripsi.
alter table public.service_packages
  add column if not exists original_price numeric
  check (original_price is null or original_price >= 0);

update public.service_packages
set original_price = replace(substring(description from 'Harga normal Rp([0-9.]+)'), '.', '')::numeric,
    description = nullif(trim(regexp_replace(description, '\s*Harga normal Rp[0-9.]+\.?', '')), '')
where description ~ 'Harga normal Rp[0-9.]+';
