# Titiknol Creative — React + Supabase + Midtrans

Situs studio foto (gaya nesnumoto.com) dengan pemesanan, pembayaran otomatis Midtrans, dan notifikasi email.

## Alur sistem
1. Pengunjung melihat Beranda / Portofolio / Harga / FAQ tanpa login.
2. Login → pilih paket & slot kosong → `create_booking` (slot **ditahan 30 menit**, kode `TNK-…`).
3. Halaman pesanan membuka **Midtrans Snap** (VA, QRIS, e-wallet). Nominal dihitung di server (`create-payment`).
4. Midtrans memanggil `midtrans-webhook` → verifikasi signature → cek ulang status ke Midtrans → `apply_payment_result` (idempoten) → status berubah **otomatis** (`confirmed` bila DP, `paid` bila lunas).
5. DP: sisa dibayar lewat tagihan baru ("Lunasi sekarang") paling lambat N hari sebelum sesi; pengingat email harian.
6. Admin: tandai **Selesai** (hanya bila lunas), ubah jadwal, batalkan + refund (kebijakan otomatis atau manual), kelola konten.
7. Semua perubahan status mengantre di tabel `notifications` → dikirim email (Brevo/Resend). WhatsApp hanya tombol chat (wa.me).

## Setup
```bash
npm install
cp .env.example .env        # isi Supabase + VITE_MIDTRANS_CLIENT_KEY
npm run dev
```
**Database** (SQL Editor, berurutan): `schema.sql` → `001` → `002` → `003` → `004` → `005` → `006_realistic_flow.sql` → `008_services_wedding.sql` → `009_drop_faq.sql` → `010_google_auth_site_images_revenue.sql` → (opsional) `007_cron_optional.sql`.
Jadikan admin: `update public.profiles set role='admin' where email='...';` lalu buat jadwal dari Admin → Jadwal.

**Edge Functions**
```bash
cp supabase/functions/.env.example supabase/functions/.env   # isi rahasia
supabase secrets set --env-file supabase/functions/.env
supabase functions deploy create-payment midtrans-webhook send-notifications refund-payment
```
Midtrans Dashboard (Sandbox) → Settings → Payment → **Payment Notification URL**:
`https://<PROJECT_REF>.supabase.co/functions/v1/midtrans-webhook`
Uji dengan kartu/VA simulator Midtrans Sandbox sebelum ke Production (`MIDTRANS_IS_PRODUCTION=true`, ganti key).

**Email**: Brevo (kirim ke siapa saja setelah verifikasi sender) atau Resend (perlu verifikasi domain). Untuk email verifikasi akun Supabase, pasang juga SMTP kustom di Auth → SMTP (SMTP bawaan sangat terbatas).
Isi nomor WA, email admin, alamat, dan kebijakan refund di **Admin → Konten → Pengaturan**.

Foto landing page dikelola dari dashboard: **Admin → Konten → Foto Beranda & Portofolio** untuk foto galeri dan kolase hero, lalu **Admin → Layanan & Paket → Kategori Layanan** untuk foto pada kartu layanan. Foto dapat diunggah sebagai JPG, PNG, atau WebP (maks. 5 MB).

## Catatan
- `service_role`, server key Midtrans, dan API key email hanya di secrets Edge Function, tidak pernah di `VITE_*`.
- Home lama (animasi sinematik) disimpan sebagai `src/pages/HomeCinematic.jsx` (tidak dirutekan).
- Refund via API Midtrans hanya untuk metode tertentu (mis. kartu, GoPay, ShopeePay); VA/transfer ditandai "perlu transfer manual".


## Daftar / masuk dengan Google
1. Google Cloud Console → APIs & Services → Credentials → **OAuth client ID (Web)**.
   Authorized redirect URI: `https://<PROJECT_REF>.supabase.co/auth/v1/callback`
2. Supabase → Authentication → Providers → **Google** → aktifkan, isi Client ID & Secret.
3. Supabase → Authentication → URL Configuration: **Site URL** = domain situsmu, tambahkan `http://localhost:5173/auth/callback` dan `https://domainmu/auth/callback` ke Redirect URLs.
4. Profil dibuat otomatis oleh trigger `handle_new_user` (migrasi 010). Nomor telepon dilengkapi saat pemesanan pertama.

## Midtrans
- **Client Key** (publik) → `.env` (`VITE_MIDTRANS_CLIENT_KEY`).
- **Server Key** (RAHASIA) → hanya lewat `supabase secrets set MIDTRANS_SERVER_KEY=...`; jangan pernah di file `.env` frontend atau di chat/screenshot.
- **Signature Secret Key** (RAHASIA) → `MIDTRANS_SIGNATURE_KEY` di Supabase secrets. Dipakai untuk memeriksa keaslian notifikasi pembayaran.
- Key tanpa awalan `SB-` = Production (uang sungguhan). Uji dulu dengan key Sandbox (`SB-Mid-…`) dan `MIDTRANS_IS_PRODUCTION=false`.

## Admin
Ringkasan (grafik pendapatan 30 hari / 12 bulan), Pesanan, Jadwal, Layanan & Paket, Pembayaran, Pelanggan, **Konten** (Gambar Landing, Foto Beranda & Portofolio, Testimoni, Pengaturan), Laporan.
