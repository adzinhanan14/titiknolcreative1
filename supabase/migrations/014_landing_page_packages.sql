-- 014: Samakan layanan & paket dengan landing page titiknolcreative.com (promo booking Desember 2026)
-- Sumber: /prewedding-promo, /prewedding-candi, /wedding-promo, /promo-enggagement,
--         /promo-birthday, /family (price list di gambar).
-- price = harga promo; harga normal ditulis di description.
-- duration_minutes hanya diisi bila muat di slot jadwal 2 jam; sesi panjang (outdoor/acara)
-- dibiarkan NULL agar tetap bisa dipesan (slot = jam mulai), durasinya tercantum di fasilitas.
-- Paket & layanan lama TIDAK dihapus (dipakai booking lama), hanya dinonaktifkan.

begin;

-- Layanan baru
insert into public.services (name, description, is_active)
select v.name, v.description, true
from (values
  ('Prewedding Candi', 'Prewedding di Candi Plaosan, Tamansari, dan Prambanan, termasuk sewa lokasi + HTM.'),
  ('Engagement / Lamaran', 'Dokumentasi foto dan video acara lamaran atau engagement.'),
  ('Foto Ulang Tahun', 'Sesi foto ulang tahun di studio dengan pose diarahkan.')
) as v(name, description)
where not exists (select 1 from public.services s where s.name = v.name);

update public.services set description = 'Prewedding foto & video di lokasi pilihan, villa hingga sinematik.'
where name = 'Foto Pasangan & Prewedding';
update public.services set description = 'Dokumentasi hari pernikahan 8 jam kerja, foto dan video sinematik.'
where name = 'Wedding';
update public.services set description = 'Foto keluarga di studio, hingga 15 orang.'
where name = 'Foto Keluarga';

-- Layanan yang tidak ada di landing page
update public.services set is_active = false
where name in ('Foto Produk', 'Foto Wisuda', 'Dokumentasi Acara');

-- Paket umum lama (tanpa layanan)
update public.service_packages set is_active = false where service_id is null;

-- Paket baru
insert into public.service_packages (service_id, name, price, duration_minutes, description, facilities, is_active)
select s.id, v.name, v.price, v.dur, v.descr, v.fac, true
from (values
  -- Prewedding (/prewedding-promo)
  ('Foto Pasangan & Prewedding', 'Prewedding Villa', 1200000, 120, 'Foto saja. Harga normal Rp1.500.000.',
   E'1 Photographer\n1 Asisten\n2 Jam Pemotretan\n1 Lokasi\nMaksimal 1 Konsep\nUnlimited Take Photo\n1 Cetak 16RW + Frame Minimalis\n20 Edit Photo\nAll File Google Drive'),
  ('Foto Pasangan & Prewedding', 'Prewedding Holly', 1900000, null, 'Foto saja. Harga normal Rp2.500.000.',
   E'1 Photographer\n1 Asisten\n4 Jam Pemotretan\n2 Lokasi\nMaksimal 2 Konsep\nUnlimited Take Photo\n2 Cetak 16RW + Frame Minimalis\n40 Edit Photo\nAll File Google Drive'),
  ('Foto Pasangan & Prewedding', 'Prewedding Aquilla', 2600000, null, 'Foto & video. Harga normal Rp3.500.000.',
   E'1 Photographer\n1 Videographer\nFree Drone\n4 Jam Pemotretan\n1 Lokasi\nMaksimal 2 Konsep\nUnlimited Take Photo\n1 Cetak 16RW + Frame Minimalis\nUndangan Pernikahan Website\n30 Edit Photo\nAll File Google Drive\nVideo Teaser 1 Menit'),
  ('Foto Pasangan & Prewedding', 'Prewedding Floamy', 3900000, null, 'Foto & video sinematik. Harga normal Rp5.000.000.',
   E'1 Photographer\n1 Videographer\n1 Asisten\nFree Drone\n8 Jam Pemotretan\n2 Lokasi\nMaksimal 3 Konsep\nUnlimited Take Photo\n1 Cetak 16RW + Frame Minimalis\nUndangan Pernikahan Website\n40 Edit Photo\nAll File Google Drive\nVideo Teaser 1 Menit\nVideo Cinematic 3–5 Menit'),
  ('Foto Pasangan & Prewedding', 'Prewedding Majestic', 5300000, null, 'Foto & video sinematik + make up. Harga normal Rp6.500.000.',
   E'1 Photographer\n1 Videographer\n1 Asisten\nFree Drone\n8 Jam Pemotretan\n2 Lokasi\nMaksimal 3 Konsep\nUnlimited Take Photo\n2 Cetak 16RW + Frame Minimalis\nUndangan Pernikahan Website\nMake Up Follow\nHairdo/Hijabdo Follow\n50 Edit Photo\nAll File Google Drive\nVideo Teaser 1 Menit\nVideo Cinematic 3–5 Menit'),
  -- Prewedding Candi (/prewedding-candi)
  ('Prewedding Candi', 'Candi Plaosan 1', 2400000, 120, 'Harga normal Rp3.500.000.',
   E'1 Photographer\n1 Asisten\n2 Jam Pemotretan\nLokasi Candi Plaosan\nSewa Lokasi + HTM\nUndangan Pernikahan Website\n30 Edit Photo\nAll File Google Drive'),
  ('Prewedding Candi', 'Candi Plaosan 2', 2900000, 120, 'Termasuk make up dan baju adat. Harga normal Rp4.000.000.',
   E'1 Photographer\n1 Asisten\n2 Jam Pemotretan\nLokasi Candi Plaosan\nSewa Lokasi + HTM\nMake Up\nHairdo/Hijabdo (No Follow)\nBaju Adat Jawa (Reguler)\nUndangan Pernikahan Website\n30 Edit Photo\nAll File Google Drive'),
  ('Prewedding Candi', 'Tamansari', 3600000, null, 'Termasuk make up dan baju adat sepasang. Harga normal Rp5.000.000.',
   E'1 Photographer\n1 Asisten\n3 Jam Pemotretan\nLokasi Tamansari\nSewa Lokasi + HTM\nMake Up\nHairdo/Hijabdo\nBaju Adat Jawa Sepasang (Reguler)\nUndangan Pernikahan Website\n50 Edit Photo\nAll File Google Drive'),
  ('Prewedding Candi', 'Prambanan', 5300000, null, 'Termasuk dekorasi, make up, dan baju adat sepasang. Harga normal Rp7.000.000.',
   E'1 Photographer\n1 Asisten\n3 Jam Pemotretan\nLokasi Prambanan\nDekorasi\nSewa Lokasi + HTM\nMake Up\nHairdo/Hijabdo\nBaju Adat Jawa Sepasang\nUndangan Pernikahan Website\n50 Edit Photo\nAll File Google Drive'),
  -- Wedding (/wedding-promo)
  ('Wedding', 'Wedding Villa', 2900000, null, 'Foto saja. Harga normal Rp3.500.000.',
   E'8 Jam Kerja\n1 Photographer\n1 Asisten\nFoto Unlimited\nCetak 120 Foto 4R\nAlbum Magnetic\nCetak 10R Sampul Album\n1 Cetak 40x60 + Frame Exclusive\nAll File on Flashdisk'),
  ('Wedding', 'Wedding Holly', 4700000, null, 'Foto & video sinematik. Harga normal Rp5.500.000.',
   E'8 Jam Kerja\n2 Photographer\n1 Videographer\nQR Photo Pelaminan\nFoto Unlimited\nCetak 120 Foto 4R\nAlbum Magnetic\nCetak 10R Sampul Album\n1 Cetak 40x60 + Frame Exclusive\nUndangan Pernikahan Website\nFree edit pilihan editor\nAll File on Flashdisk\nVideo Cinematic Teaser 1 Menit\nVideo Cinematic Full 3–5 Menit'),
  ('Wedding', 'Wedding Aquilla', 6300000, null, 'Foto & video sinematik + album magazine. Harga normal Rp7.500.000.',
   E'8 Jam Kerja\n2 Photographer\n1 Videographer\nFoto Unlimited\nQR Photo Pelaminan\nCetak 120 Foto 4R\nAlbum Magnetic\nCetak 10R Sampul Album\nAlbum Magazine 20x30 cm (22 Halaman)\n1 Box Exclusive\n2 Cetak 40x60 + Frame Exclusive\nUndangan Pernikahan Website\nFree edit pilihan editor\nAll File on Flashdisk\nVideo Cinematic Teaser 1 Menit\nVideo Cinematic Full 3–5 Menit'),
  ('Wedding', 'Wedding Majestic', 9400000, null, 'Paket terlengkap, 2 videographer. Harga normal Rp11.000.000.',
   E'8 Jam Kerja\n2 Photographer\n2 Videographer\nFoto Unlimited\nQR Photo Pelaminan\nCetak 120 Foto 4R\nAlbum Magnetic\nCetak 10R Sampul Album\nAlbum Magazine 20x30 cm (22 Halaman)\n1 Box Exclusive\n2 Cetak 40x60 + Frame Exclusive\n1 Cetak 60x90 + Frame Exclusive\nUndangan Pernikahan Website\nFree edit pilihan editor\nAll File on Flashdisk\nVideo Cinematic Teaser 1 Menit\nVideo Cinematic Full 3–5 Menit'),
  -- Engagement (/promo-enggagement)
  ('Engagement / Lamaran', 'Engagement Villa', 1600000, null, 'Foto saja. Harga normal Rp2.000.000.',
   E'Maksimal 6 Jam\n1 Photographer\n1 Asisten\nUnlimited Take Photo\nFree edit pilihan editor\n1 Cetak 40x60 + Frame Exclusive\nAll File on Google Drive'),
  ('Engagement / Lamaran', 'Engagement Holly', 2900000, null, 'Foto & video teaser. Harga normal Rp3.500.000.',
   E'Maksimal 6 Jam\n1 Photographer\n1 Videographer\nUnlimited Take Photo\nFree edit pilihan editor\n1 Cetak 40x60 + Frame Exclusive\nAll File on Google Drive\nVideo Teaser 1 Menit'),
  ('Engagement / Lamaran', 'Engagement Aquilla', 4100000, null, 'Foto & video sinematik. Harga normal Rp5.000.000.',
   E'Maksimal 8 Jam\n1 Photographer\n1 Videographer\nUnlimited Take Photo\nFree edit pilihan editor\n2 Cetak 40x60 + Frame Exclusive\nAll File on Google Drive\nVideo Teaser 1 Menit\nCinematic Video 2–5 Menit'),
  -- Ulang tahun (/promo-birthday)
  ('Foto Ulang Tahun', 'Birthday Villa', 500000, 30, 'Harga normal Rp750.000.',
   E'1 Ruang Studio\n1 Konsep\n10 Edit Photo\n5 Cetak 10R\nDurasi 30 Menit\nPose Diarahkan\nAll File Dikirim Setelah Pemotretan'),
  ('Foto Ulang Tahun', 'Birthday Holly', 900000, 60, 'Harga normal Rp1.500.000.',
   E'1 Ruang Studio\n1 Konsep\n15 Edit Photo\n5 Cetak 10R\n1 Cetak 12RW + Figura Minimalis\nDurasi 60 Menit\nPose Diarahkan\nAll File Dikirim Setelah Pemotretan'),
  ('Foto Ulang Tahun', 'Birthday Aquilla', 1400000, 60, 'Harga normal Rp2.000.000.',
   E'1 Ruang Studio\n2 Konsep\n20 Edit Photo\n10 Cetak 10R\n1 Cetak 12RW + Figura Minimalis\nDurasi 60 Menit\nPose Diarahkan\nAll File Dikirim Setelah Pemotretan'),
  -- Keluarga (/family, price list gambar)
  ('Foto Keluarga', 'Family Gold', 350000, null, 'Maksimal 6 orang. Harga normal Rp500.000.',
   E'1 Ruang Studio\n2 Background\n5 Edit Photo\n5 Cetak 10R\nMaksimal 6 Orang\nFile Edit di Google Drive\nFile Dikirim Setelah Foto'),
  ('Foto Keluarga', 'Family Premium', 650000, null, 'Best seller, maksimal 10 orang. Harga normal Rp900.000.',
   E'1 Ruang Studio\n3 Background\n8 Edit Photo\n7 Cetak 10R\n1 Cetak 12RW + Frame Minimalis\nMaksimal 10 Orang\nFile Edit di Google Drive\nFile Dikirim Setelah Foto'),
  ('Foto Keluarga', 'Family Platinum', 950000, null, 'Maksimal 15 orang. Harga normal Rp1.300.000.',
   E'1 Ruang Studio\n4 Background\n12 Edit Photo\n10 Cetak 10R\n2 Cetak 12RW + Frame Minimalis\nMaksimal 15 Orang\nFile Edit di Google Drive\nFile Dikirim Setelah Foto')
) as v(service_name, name, price, dur, descr, fac)
join public.services s on s.name = v.service_name
where not exists (
  select 1 from public.service_packages p where p.service_id = s.id and p.name = v.name
);

commit;
