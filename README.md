# Titiknol Creative — React + Supabase

## Menjalankan project
Persyaratan: Node.js 20.19+ atau 22.12+.

```bash
npm install
cp .env.example .env
npm run dev
```
Buka alamat lokal yang ditampilkan Vite (umumnya http://localhost:5173).

## Hubungkan Supabase
1. Buat project di https://supabase.com.
2. Buka Project Settings → API.
3. Salin Project URL dan publishable key (atau anon key) ke file `.env`.
4. Jalankan `supabase/schema.sql` melalui SQL Editor Supabase.

Contoh `.env`:
```env
VITE_SUPABASE_URL=https://xxxx.supabase.co
VITE_SUPABASE_ANON_KEY=your-publishable-or-anon-key
```

Starter ini sudah berisi landing page responsive, animasi dasar, client Supabase, dan fondasi tabel database. Sistem login, booking, pembayaran gateway, RLS admin, dan invoice masih tahap berikutnya. Harga/status pembayaran wajib divalidasi melalui backend tepercaya/Edge Functions. Jangan pernah menaruh `service_role` atau secret key di variabel `VITE_*`.

## Alur pemesanan (terhubung ke Supabase)
- Database: jalankan `supabase/schema.sql`, lalu `supabase/migrations/001` → `002` → `003` (sudah diterapkan ke project live).
- `/` landing page (paket diambil dari tabel `service_packages`), `/book/new` pilih paket + jadwal kosong, `/booking/:id` status, hitung mundur 30 menit, dan pembatalan.
- Pemesanan dibuat lewat RPC `create_booking` (cek + tahan slot atomik, harga dari server). Pelanggan tidak bisa menulis langsung ke tabel `bookings`.
- Pembayaran online: ubah `PAYMENT_ENABLED` di `src/lib/api.js` setelah Edge Function Midtrans/Xendit dipasang; hasil webhook diterapkan lewat `apply_payment_result` (service_role).
- Jadikan admin: `update public.profiles set role='admin' where email='...';` di SQL Editor. Admin membuat jadwal lewat `select generate_slots('2026-12-10','2026-12-31','09:00','17:00',60);`.
