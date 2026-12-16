# Prompt Implementasi PRD Titiknol Creative

Salin prompt di bawah ini ke Codex atau coding agent yang memiliki akses ke repository proyek.

---

Kamu adalah senior full-stack engineer yang mengerjakan repository Titiknol Creative, aplikasi studio fotografi berbasis React, Vite, Supabase, GSAP, dan Midtrans. Implementasikan PRD `docs/PRD-titiknol-creative-realtime-motion-crud.md` sampai kriteria penerimaan utamanya terpenuhi. Jangan hanya memberi rekomendasi atau membuat mockup; inspeksi kode yang ada, lakukan perubahan nyata, dan verifikasi hasilnya.

## Skill desain wajib

Gunakan skill [ui-ux-pro-max](plugin://ui-ux-pro-max@ui-ux-pro-max-skill) untuk semua pekerjaan antarmuka, motion, layout admin, aksesibilitas, dan responsive. Baca `SKILL.md` sebelum mengubah UI. Untuk arahan visual produk secara keseluruhan, jalankan pencarian `--design-system` yang sesuai dengan studio fotografi/editorial, lalu pencarian terfokus untuk UX/accessibility, GSAP, serta stack React. Terapkan hasil yang benar-benar cocok dengan produk dan dokumentasikan ringkasan token/pola yang dipilih dalam laporan akhir.

Jika plugin atau script pencariannya tidak tersedia, jangan mengklaim hasil pencarian. Gunakan prinsip fallback dalam skill: aksesibilitas lebih dulu, target sentuh minimal 44×44 px, mobile-first tanpa horizontal overflow, tipografi dan warna berbasis token, performa gambar, feedback form, dan reduced motion. Sebutkan bahwa arahan tersebut memakai fallback skill.

## Konteks dan batasan

- Pertahankan stack yang sudah digunakan di repository. Jangan menambah framework atau dependency animasi tanpa alasan kuat.
- Gunakan GSAP/ScrollTrigger untuk motion scroll yang sudah dirancang dan komponen React Bits dari source lokal/open source. Jangan memerlukan React Bits Pro atau `REACTBITS_LICENSE_KEY`.
- Proyek Supabase target adalah `titiknollcreative`. Jangan mengganti project atau menjalankan perubahan database destruktif tanpa bukti dan rencana migrasi yang aman.
- Jangan pernah menaruh Supabase service role key atau secret Midtrans di frontend, log, dokumentasi, atau artifact.
- Pertahankan perilaku booking, autentikasi, payment webhook, RLS, serta navigasi yang sudah bekerja.
- Periksa perubahan lokal dan file yang sudah dimodifikasi sebelum mengedit. Jangan menghapus atau menimpa pekerjaan pengguna yang tidak terkait.

## Hasil yang harus dikerjakan

### 1. Audit sebelum implementasi

- Baca PRD, `README.md`, konfigurasi Vite, route, komponen Home, API Supabase, halaman admin, schema dan migrations Supabase, serta edge functions payment.
- Catat modul CRUD yang sudah lengkap, yang sebagian, dan yang rusak. Gunakan bukti dari source code, jangan menganggap ada fungsi yang belum diperiksa.
- Petakan skema booking, slot, payment, package, service, portfolio, testimonials, site images, settings, profile, dan policy RLS.
- Jangan mengubah schema sampai kebutuhan dan migration yang ada dipahami.

### 2. Pembayaran DP dan lunas

Implementasikan dan verifikasi dua opsi yang dapat dipilih customer saat membuat pesanan:

1. **DP 50%**: customer membayar 50% dari total harga untuk mengunci jadwal. Sisa 50% tercatat sebagai saldo yang harus dilunasi sebelum sesi.
2. **Lunas**: customer membayar 100% dari total harga pada transaksi awal.

Ketentuan:

- Tampilkan total harga, jumlah DP atau jumlah lunas, sisa tagihan, dan tenggat pelunasan dengan jelas sebelum customer mengonfirmasi.
- Nilai nominal dihitung di server/database dari harga paket yang sah. Jangan mempercayai nominal pembayaran yang dikirim browser.
- Pastikan payment kind atau skema pembayaran tersimpan konsisten pada booking/payment record.
- DP dan pembayaran penuh harus memakai payment flow Midtrans yang sama-sama tervalidasi melalui webhook.
- Jangan menandai pembayaran berhasil hanya dari redirect browser atau callback client. Webhook terverifikasi menjadi sumber kebenaran status transaksi.
- Untuk booking DP, sediakan aksi pelunasan sisa tagihan yang membuat transaksi payment baru untuk nilai saldo, tanpa mengubah transaksi DP sebelumnya.
- Untuk booking lunas, tidak boleh muncul tombol pelunasan dan sisa tagihan harus nol.
- Booking dan slot harus tetap konsisten jika transaksi gagal, kedaluwarsa, diulang, atau webhook diterima lebih dari sekali.
- Terapkan idempotency atau pemeriksaan duplikasi agar retry webhook atau submit ganda tidak menggandakan payment maupun booking.
- Admin dapat melihat total harga, DP dibayar, saldo tersisa, pembayaran lunas, status transaksi, dan riwayat pembayaran. Refund atau perubahan status tetap mengikuti policy yang ada.
- Jangan mengubah nominal DP dari 50% atau aturan tenggat tanpa instruksi bisnis eksplisit.

Kriteria penerimaan payment:

- Customer bisa memilih DP atau lunas sebelum membuat payment.
- Nilai DP adalah tepat 50% dari total sesuai aturan pembulatan Rupiah yang konsisten; nilai lunas 100%.
- Status hanya berubah menjadi paid setelah notifikasi Midtrans yang valid diproses.
- Pembayaran DP berhasil membuat saldo 50% dan memungkinkan customer memulai pelunasan.
- Setelah pelunasan berhasil, total paid sama dengan total harga dan saldo nol.
- Pembayaran lunas langsung memiliki saldo nol serta tidak meminta pelunasan kedua.
- Payment gagal, pending, expired, canceled, dan refund ditampilkan dengan status yang benar tanpa kehilangan jejak transaksi.
- Customer hanya dapat melihat transaksi miliknya dan admin hanya dapat mengelola transaksi sesuai RLS/role.

### 3. CRUD dan realtime

- Selesaikan alur create, read, update, delete/archive atau status action pada modul yang termasuk PRD.
- Semua form mempunyai validasi, loading, success, error, retry, konfirmasi untuk tindakan penting, serta proteksi submit ganda.
- Tambahkan sinkronisasi Supabase Realtime pada domain yang diperlukan, dengan cleanup channel, dedup event, reconnect, dan fallback ke data query terakhir.
- Pastikan konten publik hanya menampilkan record yang published.
- Pastikan akses ditegakkan RLS/server-side; menyembunyikan tombol pada UI tidak cukup.

### 4. Motion landing page

- Perbaiki hero scroll agar fase ukuran background/media selesai sebelum halaman bergerak ke section selanjutnya.
- Gallery berjalan otomatis tanpa tombol pause atau panah jika memang tidak dibutuhkan desain; timer harus bersih saat komponen unmount.
- ThreeDTextReveal berubah mengikuti scroll naik dan turun. Foto, kata, metadata, dan copy cerita harus terlihat pada awal, tengah, dan akhir progress.
- `prefers-reduced-motion` mengurangi gerakan tetapi tidak menyembunyikan foto, teks, atau informasi penting.
- Smooth cursor hanya aktif pada perangkat pointer presisi; nonaktif pada touch atau reduced motion dan tidak mengganggu klik.
- Periksa breakpoint mobile, tablet, dan desktop; hindari horizontal overflow dan konten bertumpuk.
- Gunakan hasil pencarian GSAP dari UI/UX Pro Max untuk memilih timing/easing yang sesuai; jangan menambahkan efek hanya demi jumlah animasi.
- Ikuti design system hasil pencarian untuk token warna, tipografi, spacing, border, elevation, dan focus state. Hindari raw hex tersebar di JSX/CSS bila token semantik dapat digunakan.
- Jalankan checklist aksesibilitas dan responsif UI/UX Pro Max pada landing page dan modul admin yang diubah.

### 5. Pengujian dan pelaporan

- Tambahkan atau perbarui test yang tepat untuk aturan DP/lunas, saldo, webhook idempotency, RLS contract yang dapat diuji lokal, reducer realtime, CRUD, dan motion.
- Jalankan build serta test yang tersedia di repo. Jika pengujian memerlukan credential Supabase/Midtrans yang tidak ada, jangan memalsukan hasil; laporkan apa yang berhasil dites dan langkah manual yang masih perlu dilakukan.
- Periksa console/browser untuk error pada alur utama bila lingkungan preview tersedia.
- Jangan mengklaim integrasi payment production berhasil tanpa webhook dan credentials yang valid.
- Pada akhir pengerjaan, laporkan file yang berubah, alur yang telah diverifikasi, hasil perintah test/build, kekurangan atau blocker, serta migration yang perlu dijalankan.

## Prioritas pengerjaan

1. Keamanan, konsistensi database, booking, DP/lunas, dan webhook.
2. CRUD admin dan realtime.
3. Landing motion, responsive behavior, dan aksesibilitas.
4. Dokumentasi deployment, environment, migration, dan rollback.

Mulai dengan audit repository dan lanjutkan implementasi dalam urutan prioritas di atas. Jangan berhenti setelah audit kecuali ada blocker nyata seperti schema penting yang tidak tersedia atau credential yang hanya dapat diberikan oleh pemilik proyek. Dalam hal itu, selesaikan semua pekerjaan lokal yang tidak bergantung pada blocker dan jelaskan tindakan yang perlu dilakukan pemilik.

---
