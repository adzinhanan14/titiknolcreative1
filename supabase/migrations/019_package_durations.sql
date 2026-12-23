-- 019: jalankan SETELAH tampilan yang mendukung multi-slot (NewBooking.jsx) online.
-- Tampilan lama menyembunyikan paket yang lebih panjang dari satu slot, jadi urutannya penting.
-- Durasi paket diambil dari tulisan fasilitasnya ("8 Jam Kerja", "Maksimal 6 Jam", "3 Jam Pemotretan")
update public.service_packages set duration_minutes = substring(facilities from '(\d+) Jam')::int * 60
 where is_active and duration_minutes is null and facilities ~ '\d+ Jam';
