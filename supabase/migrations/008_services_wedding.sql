-- Tambah layanan Wedding. Paket tanpa service_id berlaku untuk SEMUA layanan;
-- untuk paket khusus satu layanan, atur "service_id"-nya di Admin → Layanan & Paket.
insert into public.services (name, description)
select 'Wedding', 'Dokumentasi pernikahan, dari akad hingga resepsi'
where not exists (select 1 from public.services where name = 'Wedding');
