# PRD: Titiknol Creative Realtime Motion dan Admin CRUD

**Versi:** 1.0
**Tanggal:** 16 Desember 2026
**Status:** Siap dijadikan baseline implementasi
**Produk:** Titiknol Creative, studio fotografi Yogyakarta
**Pemilik keputusan:** Tim Titiknol Creative
**Basis data target:** Proyek Supabase `titiknollcreative`

## 1. Ringkasan keputusan

Titiknol Creative membutuhkan pengalaman web yang terasa mewah, elegan, dan hidup tanpa mengorbankan fungsi pemesanan. Perbaikan dipusatkan pada tiga hasil yang dapat diverifikasi:

1. Landing page menampilkan motion yang kuat dan terarah: hero mengikuti scroll, gallery berjalan otomatis, reveal 3D berubah sesuai posisi scroll, dan smooth cursor mengikuti pointer pada perangkat yang mendukung.
2. Konten publik membaca data Supabase secara realtime, sehingga perubahan foto, layanan, paket, testimoni, dan status publikasi dari admin terlihat tanpa reload manual.
3. Semua modul admin memiliki alur CRUD yang lengkap, validasi, status loading/error, proteksi role, audit dasar, dan sinkronisasi realtime.

Implementasi menggunakan GSAP dan komponen React Bits yang tersedia secara lokal atau open source. React Bits Pro dan lisensi `REACTBITS_LICENSE_KEY` tidak menjadi dependency proyek.

## 2. Latar belakang dan masalah

### Masalah pengguna publik

- Perubahan visual sebelumnya terasa belum terlihat karena layer foto dan panel cerita tersembunyi saat browser memakai `prefers-reduced-motion`.
- Hero, gallery, dan reveal belum memiliki kontrak perilaku scroll yang eksplisit, sehingga urutan gerak dapat terasa loncat atau berhenti di breakpoint tertentu.
- Konten yang diubah admin belum dijamin muncul realtime di landing page.
- Motion yang terlalu banyak berisiko mengganggu pembacaan teks, performa mobile, dan aksesibilitas.

### Masalah admin

- Admin memiliki banyak halaman, tetapi pengalaman CRUD perlu diseragamkan agar create, edit, delete, filter, dan perubahan status tidak terasa berbeda-beda.
- Perubahan data dari satu sesi admin belum memiliki jaminan terlihat di tab publik atau tab admin lain secara realtime.
- Error backend, konflik update, dan data kosong perlu ditampilkan sebagai kondisi produk yang jelas, bukan hanya kegagalan diam-diam.

### Dampak bisnis

- Pengunjung sulit memahami kualitas studio dan layanan dalam beberapa detik pertama.
- Admin berisiko menampilkan foto, harga, atau jadwal yang sudah tidak berlaku.
- Pesanan dan jadwal yang tidak sinkron dapat menurunkan kepercayaan dan meningkatkan pekerjaan manual melalui WhatsApp.

## 3. Tujuan dan indikator keberhasilan

### Tujuan produk

- Membangun landing page premium yang terasa sinematik namun tetap cepat dan mudah digunakan.
- Membuat perubahan konten dan status operasional mengalir realtime melalui Supabase.
- Menyelesaikan seluruh alur CRUD admin untuk data katalog, konten, jadwal, pelanggan, pesanan, dan pembayaran.
- Menjaga motion tetap dapat dipahami pada desktop, tablet, mobile, keyboard, touch, dan mode reduced motion.

### Indikator keberhasilan

| Area | Target penerimaan |
| --- | --- |
| Realtime publik | Perubahan data terpublikasi dari admin terlihat di tab publik maksimal 2 detik setelah event Supabase diterima, tanpa reload |
| Realtime admin | Update status booking, pembayaran, atau jadwal terlihat pada sesi admin lain maksimal 2 detik setelah event diterima |
| CRUD | 100% modul dalam scope memiliki create, read, update, delete atau status action sesuai model datanya |
| Motion | Tidak ada section yang blank, tumpang tindih parah, atau tidak dapat dilewati akibat GSAP/ScrollTrigger |
| Performa | LCP target kurang dari 2,5 detik pada koneksi mobile yang wajar; tidak ada long task motion berulang di idle |
| Aksesibilitas | Tidak ada aksi penting yang hanya dapat dilakukan dengan pointer; fokus keyboard terlihat; reduced motion tetap menampilkan konten |
| Stabilitas | Build produksi berhasil dan test smoke untuk landing, auth, CRUD, serta realtime lulus sebelum rilis |

## 4. Non-goals

Hal berikut tidak termasuk dalam release ini:

- Membuat marketplace multi-studio atau multi-tenant.
- Mengganti Midtrans dengan payment gateway baru.
- Membuat editor foto atau video di browser.
- Mengharuskan React Bits Pro atau membeli lisensi komponen.
- Mengubah kebijakan harga, pembatalan, atau pajak tanpa keputusan bisnis terpisah.
- Menyimpan secret Supabase service role key di frontend.

## 5. Persona dan kebutuhan utama

### Pengunjung baru

Datang dari Instagram atau pencarian lokal, ingin melihat kualitas visual, jenis sesi, kisaran harga, lalu memesan tanpa kebingungan.

### Pelanggan terdaftar

Ingin memilih slot, membayar DP atau lunas, melihat status pesanan, dan mengetahui langkah berikutnya tanpa harus bertanya manual.

### Admin studio

Mengelola katalog, foto, jadwal, booking, pembayaran, pelanggan, dan laporan dari satu area yang aman serta mudah dipantau.

### Pemilik studio

Memerlukan ringkasan pendapatan, status operasional, dan bukti bahwa perubahan konten serta transaksi tercatat dengan benar.

## 6. Prinsip pengalaman dan desain

- **Luxury editorial:** dasar warna charcoal atau espresso, ivory, champagne, dan aksen burgundy; kontras teks harus tetap memenuhi aksesibilitas.
- **Satu fokus per viewport:** motion mengarahkan mata ke satu judul, satu foto, atau satu CTA pada satu waktu.
- **Motion memiliki alasan:** setiap transformasi menjelaskan perubahan state, perpindahan chapter, atau hierarki konten.
- **Konten tidak boleh hilang:** mode reduced motion menghapus transformasi dan transisi, bukan menyembunyikan foto atau informasi inti.
- **Scroll harus dapat diprediksi:** hero menyelesaikan ekspansi dan kontraksi yang diperlukan sebelum halaman melanjutkan ke section berikutnya.
- **Touch-first di mobile:** cursor follower dan hover-only effects dimatikan; autoplay tetap tidak menghalangi swipe atau tap.
- **Tidak ada kontrol dekoratif palsu:** tombol panah atau pause hanya ditampilkan bila benar-benar menjalankan aksi yang dibutuhkan.

### 6.1 Penggunaan UI/UX Pro Max

Implementasi visual dan interaksi menggunakan skill [ui-ux-pro-max](plugin://ui-ux-pro-max@ui-ux-pro-max-skill) sebagai panduan. Sebelum mengubah UI, implementer membaca skill dan menjalankan pencarian design system untuk produk studio fotografi/editorial, lalu pencarian UX, GSAP, dan React sesuai kebutuhan.

Hasil pencarian ditinjau kecocokannya dengan brand dan stack, lalu dirangkum sebagai token serta pola yang dapat diterapkan. Skill memberi rekomendasi; keputusan produk dan batasan repository tetap mengikuti PRD ini. Jika plugin atau script pencarian tidak tersedia, implementer memakai fallback yang dinyatakan secara jujur: aksesibilitas, target sentuh, mobile-first, semantic design tokens, performa, feedback form, dan reduced motion.

Persyaratan visual yang dapat diuji:

- Warna, tipografi, spacing, radius, elevation, dan focus state memakai token semantik yang konsisten antara landing page dan admin.
- Teks biasa menjaga kontras minimal WCAG AA, 4.5:1; teks besar minimal 3:1.
- Target interaktif touch berukuran sekurangnya 44 × 44 piksel dengan jarak yang cukup.
- Teks isi utama minimal 16 piksel pada viewport mobile; instruksi penting tidak disampaikan dengan teks yang terlalu kecil.
- Timing dan easing mengikuti konteks; satu durasi tidak digunakan untuk seluruh transisi.
- Layout mobile tidak memiliki horizontal scroll yang tidak disengaja dan browser zoom tidak dinonaktifkan.
- Fokus, error, sukses, disabled, dan loading dibedakan selain melalui warna saja.

## 7. Ruang lingkup pengalaman publik

### 7.1 Hero scroll choreography

**Perilaku wajib**

1. Saat halaman dibuka, hero memenuhi viewport dan menampilkan headline, subcopy, serta CTA.
2. Ketika pengguna mulai scroll, background/media mengikuti progress hero secara kontinu.
3. Background melakukan fase mengecil lalu membesar atau membuka frame sesuai desain final; fase ini harus selesai sebelum konten hero melepaskan posisi sticky.
4. Setelah fase hero selesai, scroll berlanjut normal ke gallery tanpa melompat ke tengah section.
5. CTA tetap dapat difokuskan keyboard dan tidak tertutup oleh media.

**Kriteria penerimaan**

- Tidak ada perubahan `position` yang membuat halaman terkunci di mobile touch.
- Progress ScrollTrigger memiliki start/end yang terukur dan di-refresh ketika ukuran viewport berubah.
- Saat `prefers-reduced-motion: reduce`, hero menampilkan frame statis yang lengkap dan tetap dapat di-scroll.
- Jika gambar gagal dimuat, gradient atau fallback image tetap menjaga kontras dan layout.

### 7.2 Gallery editorial autoplay

**Perilaku wajib**

- Gallery menampilkan kumpulan foto bertumpuk dengan satu frame aktif.
- Foto bergerak otomatis tanpa tombol pause atau panah yang terlihat, sesuai permintaan desain.
- Perpindahan memiliki durasi, easing, dan crossfade yang konsisten.
- Loop tidak menghasilkan lompatan visual ketika kembali ke foto pertama.
- Caption dan label mengikuti foto aktif.
- Pada mobile, frame tidak keluar dari viewport dan tidak menimbulkan horizontal overflow.

**Kriteria penerimaan**

- Autoplay berjalan setelah section terlihat, bukan sejak aplikasi pertama kali dimuat di luar viewport.
- Timer dibersihkan ketika component unmount.
- Reduced motion menampilkan satu frame yang stabil atau crossfade minimal, tetapi semua konteks penting tetap tersedia.
- Foto aktif tidak dapat berhenti karena pointer hover pada desktop.

### 7.3 Three-dimensional text reveal

**Konsep konten default**

- `Rona.` — cahaya yang menemukan wajah.
- `Hening.` — ruang kecil untuk rasa yang jujur.
- `Abadi.` — momen yang tinggal lebih lama.

**Perilaku wajib**

- Section menjadi sticky selama progress chapter.
- Wheel atau stack 3D mengubah kata berdasarkan progress scroll.
- Background light, orbit, grid, media frame, dan story card bergerak secara tersinkron.
- Foto dan story card aktif selalu terlihat pada mode normal maupun reduced motion.
- Media frame memiliki fallback lokal dari folder `public` dan tidak bergantung pada URL eksternal untuk first render.
- Story card tidak menimpa judul pada lebar 651 sampai 1100 piksel.

**Kriteria penerimaan**

- Pada progress 0, chapter pertama terlihat dengan foto, label, dan copy.
- Pada progress sekitar 0,5, chapter kedua terlihat tanpa blank state.
- Pada progress 1, chapter ketiga terlihat dan section dapat dilewati.
- Tidak ada overflow horizontal di viewport 390, 768, 1024, dan 1440 piksel.
- Unit atau smoke test memverifikasi bahwa media tidak disembunyikan oleh `prefers-reduced-motion`.

### 7.4 Smooth cursor

**Perilaku wajib**

- Cursor follower berbasis GSAP mengikuti pointer dengan spring atau lerp ringan.
- Trail hanya aktif pada perangkat dengan pointer presisi dan hover capability.
- Cursor tidak menangkap pointer event dan tidak menghalangi CTA, link, input, atau dialog.
- Cursor disembunyikan pada touch device dan reduced motion.
- Ada batas ukuran serta opacity agar tidak mengalahkan konten fotografi.

**Kriteria penerimaan**

- Pointer dapat melewati navigasi dan tombol tanpa perubahan klik.
- Tidak ada event listener global yang tersisa setelah route unmount.
- FPS tetap stabil saat pointer diam dan saat bergerak cepat.

### 7.5 Realtime konten publik

Tabel yang memengaruhi landing page dan katalog publik:

- `site_images`
- `portfolio_items`
- `services`
- `packages`
- `testimonials`
- `settings`

**Perilaku wajib**

- Hook data membuka satu channel realtime yang dikelola dan dibersihkan dengan benar.
- Event `INSERT`, `UPDATE`, dan `DELETE` memperbarui state lokal tanpa reload.
- Hanya record yang memenuhi `is_published` atau aturan visibilitas yang ditampilkan publik.
- Jika realtime gagal, UI tetap menggunakan data query terakhir dan menampilkan status koneksi non-blocking.
- Debounce atau coalescing digunakan agar beberapa event sekaligus tidak memicu render berlebihan.

## 8. Ruang lingkup admin dan CRUD

### 8.1 Dashboard ringkasan

Dashboard menampilkan:

- jumlah booking hari ini dan booking yang perlu tindakan;
- pendapatan dibayar, tertunda, dan refund;
- slot kosong serta jadwal terdekat;
- pelanggan baru;
- indikator koneksi realtime dan waktu sinkronisasi terakhir;
- shortcut ke booking, jadwal, konten, dan laporan.

### 8.2 Modul CRUD

| Modul | Read | Create | Update | Delete atau status action | Realtime |
| --- | --- | --- | --- | --- | --- |
| Layanan | Ya, search dan filter | Ya | Ya | Arsip atau hapus dengan konfirmasi | Ya |
| Paket | Ya | Ya | Ya | Arsip atau hapus dengan konfirmasi | Ya |
| Portofolio | Ya, kategori dan featured | Ya | Ya | Hapus atau unpublish | Ya |
| Site images | Ya, section dan urutan | Ya | Ya | Hapus atau unpublish | Ya |
| Testimoni | Ya | Ya | Ya | Publish, unpublish, hapus | Ya |
| Jadwal | Ya, tanggal dan status | Generate batch | Ubah status atau waktu | Hapus dengan proteksi booking | Ya |
| Booking | Ya, search, status, tanggal | Melalui flow customer | Status, reschedule, catatan | Cancel atau refund sesuai policy | Ya |
| Pembayaran | Ya, status dan tanggal | Melalui payment flow | Verifikasi status atau refund | Tidak hard delete; gunakan audit/status | Ya |
| Pelanggan | Ya | Auth registration | Profil, role sesuai izin, active status | Nonaktifkan, bukan hard delete default | Ya |

### 8.3 Kontrak CRUD yang seragam

Setiap form CRUD wajib memiliki:

- state `idle`, `loading`, `success`, dan `error`;
- validasi field sebelum request;
- pesan error yang dapat dipahami pengguna;
- tombol submit yang disabled saat request aktif;
- konfirmasi untuk delete, cancel, refund, atau perubahan irreversible;
- refresh atau patch state setelah mutation berhasil;
- rollback atau refetch bila optimistic update gagal;
- status empty, loading skeleton, dan retry.

### 8.4 Realtime admin

Admin membuka channel berdasarkan domain agar mudah diobservasi:

- `admin-catalog` untuk layanan, paket, portofolio, site images, testimoni;
- `admin-operations` untuk booking, schedule slots, payments;
- `admin-customers` untuk profile dan role.

Setiap event harus:

1. diverifikasi terhadap role dan RLS di Supabase;
2. dipetakan ke state yang benar berdasarkan `table`, `eventType`, dan `record.id`;
3. tidak menggandakan row ketika event masuk dua kali;
4. memicu toast atau badge perubahan bila user sedang melihat data lama;
5. mencatat error channel dan mencoba reconnect dengan backoff terbatas.

## 9. Data, keamanan, dan Supabase

### 9.1 Lingkungan

- Proyek Supabase resmi untuk implementasi: `titiknollcreative`.
- Frontend hanya menggunakan `VITE_SUPABASE_URL` dan `VITE_SUPABASE_ANON_KEY`.
- `.env` tidak boleh masuk repository atau ZIP distribusi.
- Service role key hanya boleh digunakan di Edge Function atau server-side environment.

### 9.2 RLS dan role

- Pengunjung hanya dapat membaca data katalog yang published.
- Customer hanya dapat membaca dan mengubah data profil miliknya sesuai policy.
- Customer hanya dapat membaca booking dan payment yang terkait user tersebut.
- Admin dapat mengelola domain yang diizinkan oleh policy.
- Operasi refund, perubahan role, dan penghapusan data sensitif memerlukan policy atau Edge Function yang eksplisit.
- UI tidak boleh dianggap sebagai satu-satunya lapisan keamanan; semua izin harus ditegakkan oleh RLS atau server-side function.

### 9.3 Konsistensi transaksi

- Booking dan slot harus dibuat melalui RPC atau transaction-safe function agar dua customer tidak mendapatkan slot yang sama.
- Status payment berasal dari webhook tervalidasi, bukan dari input bebas admin.
- Reschedule dan cancel harus mempertahankan jejak perubahan minimal berupa timestamp, actor, dan alasan.
- Hard delete payment dan booking dilarang sebagai aksi normal.

## 10. Persyaratan teknis

### Frontend

- React 19, Vite, React Router, GSAP, dan `@supabase/supabase-js`.
- Animasi scroll memakai GSAP ScrollTrigger atau wrapper yang sudah ada; jangan menambahkan Lenis tanpa keputusan terpisah.
- Komponen React Bits digunakan dari source lokal sehingga build tidak bergantung pada registry Pro.
- Animasi global dipusatkan pada konfigurasi atau utilitas yang mudah diuji.
- Semua effect membersihkan timer, observer, ScrollTrigger, channel, dan event listener.

### Realtime client

Bangun helper atau hook bersama dengan kontrak berikut:

```js
useRealtimeTable({
  channelName,
  table,
  filter,
  onInsert,
  onUpdate,
  onDelete,
  enabled,
})
```

Helper harus mengembalikan status `connecting`, `connected`, `reconnecting`, dan `error`, serta fungsi `unsubscribe` yang idempotent.

### Observability

- Log development menyebut channel, event, dan latency; jangan mencetak data sensitif.
- Production menampilkan error boundary dan pesan retry yang aman.
- Tambahkan event analytics minimal untuk CTA booking, portfolio view, form submit, payment start, dan CRUD success/error.

## 11. Persyaratan aksesibilitas dan reduced motion

- Heading memiliki urutan semantik.
- Semua gambar memiliki alt yang bermakna atau `alt=""` bila dekoratif.
- Focus ring terlihat pada keyboard.
- `aria-live="polite"` digunakan untuk status realtime, toast, dan hasil mutation penting.
- Dialog delete atau refund mengunci fokus dan dapat ditutup dengan Escape.
- `prefers-reduced-motion` mengurangi transform, blur, dan autoplay, tetapi tidak menghapus media atau copy penting.
- Kontras teks kecil dan label metadata diperiksa terhadap background gelap serta terang.

## 12. Performa

- Lazy-load gambar di bawah fold dan gunakan ukuran image yang sesuai.
- Hindari animasi layout property yang memicu reflow terus-menerus; prioritaskan transform dan opacity.
- Pause render WebGL atau canvas berat saat section tidak terlihat, bila komponen mendukungnya.
- Gunakan `ResizeObserver` hanya ketika diperlukan dan disconnect saat unmount.
- Batasi jumlah realtime channel dan gunakan satu subscription bersama per domain.
- Ukur bundle sebelum menambah library baru; tidak menambah package untuk efek yang sudah bisa dibuat dengan GSAP.

## 13. Kriteria penerimaan end-to-end

### Landing dan motion

- [ ] Hero dapat dilewati dengan mouse wheel, keyboard, touch, dan scrollbar.
- [ ] Background hero menyelesaikan fase ukuran sesuai urutan sebelum section berikutnya.
- [ ] Gallery berjalan otomatis dan tidak menampilkan kontrol pause atau panah yang tidak diperlukan.
- [ ] ThreeDTextReveal menampilkan foto, label, copy, dan kata aktif pada progress awal, tengah, dan akhir.
- [ ] Scroll naik membalikkan transformasi secara alami.
- [ ] Smooth cursor tidak muncul pada touch atau reduced motion.
- [ ] Tidak ada blank layer ketika reduced motion aktif.

### Realtime

- [ ] Admin mengubah judul atau status publish portfolio; tab publik berubah tanpa reload.
- [ ] Admin menambah layanan; kartu layanan publik muncul setelah event diterima.
- [ ] Admin menghapus atau unpublish foto; foto hilang dari query publik setelah event diterima.
- [ ] Booking baru dari customer muncul di admin.
- [ ] Perubahan status booking atau payment terlihat pada dashboard admin lain.
- [ ] Putus koneksi lalu reconnect tidak menggandakan data.

### CRUD

- [ ] Setiap form menampilkan validasi dan error backend.
- [ ] Submit ganda tidak membuat duplicate row.
- [ ] Delete memiliki konfirmasi dan tidak menghapus record yang memiliki dependensi tanpa aturan.
- [ ] Filter, search, pagination atau limit, dan reset filter bekerja konsisten.
- [ ] Empty state dan retry tersedia di setiap list.
- [ ] Role non-admin tidak dapat mengakses route admin maupun endpoint yang dilindungi.

### Quality gate

- [ ] `npm run build` berhasil.
- [ ] Test unit atau smoke motion berhasil.
- [ ] Test manual viewport 390, 768, 1024, dan 1440 piksel selesai.
- [ ] Tidak ada error console yang berasal dari aplikasi pada alur utama.
- [ ] Migration Supabase dapat dijalankan pada project target.
- [ ] Secret tidak ada di commit, artifact, atau screenshot.
- [ ] Arahan UI/UX Pro Max dan token desain telah ditinjau; hasil pencarian atau fallback skill dicatat tanpa klaim palsu.
- [ ] Kontras, target sentuh, keyboard focus, feedback form, reduced motion, dan overflow mobile diperiksa pada UI yang berubah.

## 14. Rencana pengujian

### Unit dan contract test

- Mapping realtime `INSERT`, `UPDATE`, dan `DELETE` ke state.
- Deduplication event berdasarkan primary key dan timestamp.
- Validasi payload form CRUD.
- Helper status dan error mapping API.
- Utility filter dan sorting.

### Integration test

- Login customer dan admin.
- Create, edit, publish, unpublish, dan delete katalog.
- Generate slot, booking slot, reschedule, cancel, dan refund policy.
- Payment webhook sampai status invoice.
- Reconnect realtime setelah channel error.

### Visual regression

- Hero pada awal, tengah, dan akhir progress.
- Gallery pada perpindahan frame.
- ThreeDTextReveal pada tiga chapter.
- Mode reduced motion.
- Mobile touch tanpa cursor follower.
- Admin table, form, dialog, loading, empty, dan error state.

### Performance test

- Lighthouse atau Web Vitals pada home dan booking.
- Scroll recording 60 detik untuk memeriksa long task.
- Burst event realtime 20 event dalam 2 detik untuk memastikan UI tetap stabil.

## 15. Telemetri dan metrik pascarilis

- `landing_cta_booking_click`
- `portfolio_open`
- `gallery_frame_change`
- `booking_started`
- `booking_submitted`
- `payment_started`
- `admin_crud_success`
- `admin_crud_error`
- `realtime_connected`
- `realtime_reconnected`
- `realtime_error`

Dashboard pascarilis minimal memantau:

- conversion dari home ke booking;
- drop-off pada form booking dan payment;
- waktu rata-rata admin menyelesaikan booking yang perlu tindakan;
- jumlah error CRUD per modul;
- jumlah reconnect realtime dan event latency;
- Web Vitals home dan halaman booking.

## 16. Rollout dan pemulihan

### Tahap rollout

1. Validasi schema, RLS, dan migration di Supabase staging atau project target dengan data uji.
2. Aktifkan realtime untuk katalog dan public content.
3. Rilis motion landing dengan feature flag atau fallback static bila diperlukan.
4. Aktifkan realtime operations untuk booking, jadwal, dan pembayaran.
5. Uji smoke dengan akun admin dan customer.
6. Pantau error, latency, dan conversion selama periode observasi.

### Rollback

- Feature flag dapat mematikan ThreeDTextReveal, smooth cursor, atau realtime subscription tanpa menghapus data.
- Fallback query terakhir tetap dirender bila channel realtime gagal.
- Migration destruktif tidak boleh masuk rollout ini.
- Sebelum perubahan schema, buat backup dan catat migration version.

## 17. Risiko dan mitigasi

| Risiko | Dampak | Mitigasi |
| --- | --- | --- |
| ScrollTrigger tidak refresh setelah resize | Layout sticky melompat | Panggil refresh terkontrol, gunakan `invalidateOnRefresh`, dan uji breakpoint |
| Reduced motion menyembunyikan konten | Section terlihat kosong | Hanya matikan gerak; media dan copy tetap tampil |
| Burst realtime event | Render berlebihan atau duplicate row | Deduplication, batching, dan single channel per domain |
| RLS tidak sesuai UI | Data bocor atau mutation gagal | Uji policy langsung di Supabase dengan role customer dan admin |
| Double submit CRUD | Duplicate record | Disable submit, idempotency check, dan refetch setelah success |
| Gambar besar menghambat LCP | First impression lambat | Responsive image, lazy-load, dan fallback lokal berukuran tepat |
| WebGL/canvas berat di mobile | Battery dan FPS turun | Disable atau reduce quality pada touch/mobile dan reduced motion |
| Hard delete data transaksi | Audit dan rekonsiliasi rusak | Gunakan status, archive, cancel, atau refund flow |

## 18. Dependensi dan keputusan terbuka

### Dependensi

- Akses dan migration ke project Supabase `titiknollcreative`.
- Konfigurasi environment lokal dan deployment.
- Kredensial Midtrans serta webhook yang valid untuk testing payment.
- Koleksi foto final dan izin penggunaannya.
- Definisi role admin yang disetujui pemilik studio.

### Keputusan yang perlu dikonfirmasi sebelum production

- Apakah gallery autoplay tetap berjalan tanpa henti pada semua browser, atau menghormati setting data saver pada perangkat tertentu?
- Apakah admin boleh mengedit role customer menjadi admin dari UI, atau harus melalui migration/owner-only action?
- Berapa lama retention audit log booking, payment, dan refund?
- Apakah penghapusan konten harus hard delete atau selalu archive?
- Target deployment dan domain production yang akan menjadi allowlist webhook.

## 19. Rencana implementasi

### Milestone A, fondasi data dan keamanan

- Konfirmasi project Supabase target.
- Audit schema, migration, RLS, dan index.
- Standarisasi API error dan form validation.
- Tambahkan helper realtime bersama.

### Milestone B, CRUD dan operasi admin

- Selesaikan kontrak CRUD untuk katalog dan konten.
- Selesaikan flow jadwal, booking, payment, dan customer.
- Tambahkan optimistic state yang aman, retry, dan audit metadata.

### Milestone C, landing motion

- Finalisasi hero choreography.
- Finalisasi gallery autoplay.
- Finalisasi ThreeDTextReveal dan reduced motion.
- Finalisasi smooth cursor desktop-only.
- Uji visual seluruh breakpoint.
- Terapkan design system dan checklist UI/UX Pro Max pada landing page serta komponen publik terkait.

### Milestone D, quality gate dan rilis

- Unit, integration, visual, accessibility, dan performance test.
- Catat hasil audit UI/UX Pro Max, termasuk pencarian yang digunakan atau fallback yang terpaksa dipakai.
- Smoke test Supabase project target.
- Build artifact, environment checklist, dan rollback plan.
- Rilis bertahap dan pantau metrik.

## 20. Definition of Done

Fitur dianggap selesai hanya jika seluruh kondisi berikut terpenuhi:

- Implementasi sudah masuk source code dan tidak bergantung pada React Bits Pro.
- Data flow publik dan admin menggunakan Supabase project target dengan RLS yang diuji.
- CRUD memiliki loading, empty, error, retry, validation, confirmation, dan success feedback.
- Realtime sudah diuji untuk insert, update, delete, disconnect, reconnect, dan duplicate event.
- Motion dapat dibalik saat scroll naik, tidak mengunci mobile, dan tidak menghilangkan konten pada reduced motion.
- Build, test, accessibility check, dan visual check lulus.
- Dokumentasi environment, migration, dan cara rollback tersedia.
- Tidak ada secret di repository, ZIP, build artifact, atau log produksi.
