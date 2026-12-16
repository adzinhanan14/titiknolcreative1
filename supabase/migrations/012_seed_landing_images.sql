-- 012 (OPSIONAL): isi awal gambar beranda agar admin langsung punya data untuk diedit.
-- Jalankan SETELAH frontend baru (yang berisi folder public/landing/) sudah ter-deploy,
-- karena URL di bawah menunjuk ke file /landing/... di situs.
-- Hanya mengisi yang masih kosong; data yang sudah diisi admin tidak ditimpa.

-- Hero beranda
insert into public.site_images (section, title, description, image_url, sort_order, is_published)
select 'hero', 'Hero beranda', 'Foto latar layar pembuka', '/landing/hero.jpg', 0, true
where not exists (select 1 from public.site_images where section = 'hero');

-- Portofolio (Recent projects + Stills) hanya bila tabel masih kosong
insert into public.portfolio_items (title, category, image_url, description, sort_order, is_featured, is_published)
select t.title, t.category, t.image_url, t.description, t.sort_order, t.is_featured, true
from (values
  ('Prewedding Heritage Jogja', 'Prewedding', '/landing/work-01.jpg', 'Prewedding bernuansa heritage di Jogja', 1, true),
  ('Wedding Adat Jawa',          'Wedding',    '/landing/work-02.jpg', 'Dokumentasi pernikahan adat Jawa', 2, true),
  ('Prewedding Outdoor Merapi',  'Prewedding', '/landing/work-03.jpg', 'Prewedding outdoor', 3, true),
  ('Wedding Modern Ballroom',    'Wedding',    '/landing/work-04.jpg', 'Pernikahan modern', 4, true),
  ('Fotomodel Editorial',        'Studio',     '/landing/work-05.jpg', 'Sesi editorial di studio', 5, true),
  ('Keluarga',                   'Family',     '/landing/still-02.jpg', 'Potret keluarga', 6, false),
  ('Detail',                     'Detail',     '/landing/still-03.jpg', 'Foto produk dan detail', 7, false),
  ('Potret Studio',              'Studio',     '/landing/still-04.jpg', 'Potret studio hitam putih', 8, false),
  ('Wisuda',                     'Wisuda',     '/landing/still-06.jpg', 'Sesi foto kelulusan', 9, false)
) as t(title, category, image_url, description, sort_order, is_featured)
where not exists (select 1 from public.portfolio_items);

-- Foto layanan yang masih kosong (urut nama)
with s as (
  select id, row_number() over (order by name) as rn from public.services
  where sample_photo_url is null or sample_photo_url = ''
)
update public.services v set sample_photo_url = '/landing/svc-0' || (((s.rn - 1) % 6) + 1) || '.jpg'
from s where v.id = s.id;

-- Foto paket yang masih kosong (urut harga)
with p as (
  select id, row_number() over (order by price) as rn from public.service_packages
  where image_url is null or image_url = ''
)
update public.service_packages k set image_url = '/landing/pkg-0' || (((p.rn - 1) % 4) + 1) || '.jpg'
from p where k.id = p.id;
