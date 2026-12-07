insert into public.services (name, description)
select v.name, v.description from (values
  ('Foto Wisuda','Foto wisuda untuk wisudawan dan mahasiswa'),
  ('Foto Pasangan & Prewedding','Sesi foto untuk pasangan dan prewedding'),
  ('Foto Keluarga','Potret keluarga di studio'),
  ('Foto Produk','Foto produk untuk pelaku UMKM'),
  ('Dokumentasi Acara','Dokumentasi untuk penyelenggara acara')) as v(name, description)
where not exists (select 1 from public.services s where s.name = v.name);
insert into public.service_packages (name, price)
select v.name, v.price from (values ('Basic',350000),('Standar',550000),('Keluarga',650000),('Premium',850000)) as v(name, price)
where not exists (select 1 from public.service_packages p where p.name = v.name);
