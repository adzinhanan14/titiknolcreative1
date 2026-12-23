import { Link } from 'react-router-dom';
import SiteLayout from '../components/SiteLayout';
import TnPageHero from '../components/tn/TnPageHero';
import { useSettings } from '../lib/useSettings';
import { waLink } from '../lib/api';

// Isi halaman ini harus sama dengan aturan yang dijalankan sistem.
// Angka refund dan pelunasan dibaca dari Konten > Pengaturan; ubah tanggal ini setiap kali isinya berubah.
const UPDATED = '24 Desember 2026';

function Doc({ kicker, lines, desc, sections, other }) {
  const s = useSettings();
  const email = s.studio_email || 'project.titiknollcreative@gmail.com';
  return (
    <>
      <TnPageHero kicker={kicker} lines={lines} desc={desc} />
      <article className="tn-legal">
        <p className="tn-legal-date">Terakhir diperbarui: {UPDATED}</p>
        {sections.map(([title, items]) => (
          <section key={title}>
            <h2>{title}</h2>
            <ul>{items.map((x, i) => <li key={i}>{x}</li>)}</ul>
          </section>
        ))}
        <section>
          <h2>Hubungi kami</h2>
          <p>
            {s.studio_name || 'Titiknol Creative'}, {s.studio_address || 'Yogyakarta, Indonesia'}.{' '}
            Email <a href={`mailto:${email}`}>{email}</a>
            {s.wa_number && <> atau <a href={waLink(s.wa_number, 'Halo, saya mau bertanya tentang ketentuan layanan.')} target="_blank" rel="noopener noreferrer">WhatsApp +{s.wa_number}</a></>}.
          </p>
          <p>Baca juga <Link to={other[0]}>{other[1]}</Link>.</p>
        </section>
      </article>
    </>
  );
}

function TermsContent() {
  const s = useSettings();
  const full = Number(s.refund_full_days || 3);
  const due = Number(s.settlement_due_days || 1);
  return (
    <Doc
      kicker="Ketentuan layanan"
      lines={['Syarat &', 'Ketentuan']}
      desc="Aturan memesan, membayar, membatalkan, dan menerima hasil foto. Dengan memesan sesi, kamu menyetujui ketentuan ini."
      other={['/privasi', 'Kebijakan Privasi']}
      sections={[
        ['Pemesanan', [
          'Kamu perlu akun dengan nama dan nomor telepon yang benar supaya kami bisa menghubungimu.',
          'Sesi dipesan paling lambat 1 jam sebelum mulai, selama jadwalnya masih tersedia.',
          'Jadwal ditahan 30 menit setelah pesanan dibuat. Kalau belum dibayar sampai batas itu, pesanan kedaluwarsa dan jadwal dilepas.',
          'Harga dan isi paket mengikuti yang tertulis di website saat kamu memesan.',
          'Tulis lokasi acara dengan lengkap. Tim kami datang ke alamat yang tertulis di pesanan.',
        ]],
        ['Pembayaran', [
          'Kamu bisa membayar DP 50% atau langsung lunas. Pesanan terkonfirmasi setelah pembayaran diterima.',
          'Pesanan lewat website dibayar melalui Midtrans, misalnya dengan virtual account, QRIS, atau e-wallet.',
          'Pesanan yang dicatat admin, misalnya lewat WhatsApp atau di studio, bisa dibayar tunai atau transfer sesuai kesepakatan dengan admin.',
          `Kalau membayar DP, sisanya dilunasi paling lambat ${due > 0 ? `${due} hari sebelum hari sesi` : 'pada hari sesi, sebelum sesi dimulai'}. Batas pastinya tertulis di detail pesananmu.`,
          'Kalau pelunasan melewati batas, segera hubungi admin. Pesanan yang belum lunas bisa dibatalkan.',
        ]],
        ['Mengubah jadwal', [
          'Untuk pindah jadwal, hubungi admin. Perubahan bergantung pada jadwal dan tim yang tersedia.',
        ]],
        ['Pembatalan oleh kamu', [
          'Pesanan yang belum dibayar bisa kamu batalkan sendiri dari detail pesanan.',
          'Pesanan yang sudah dibayar dibatalkan dengan menekan Ajukan pembatalan di detail pesanan. Admin memproses pengajuannya.',
          `Dibatalkan ${full} hari atau lebih sebelum hari sesi: uang yang sudah dibayar dikembalikan penuh.`,
          `Dibatalkan kurang dari ${full} hari sebelum hari sesi: DP maupun pembayaran penuh tidak dikembalikan. Admin dapat meninjau keadaan tertentu.`,
          'Jarak hari dihitung dari tanggal admin memproses pembatalan, jadi ajukan secepatnya.',
        ]],
        ['Pembatalan oleh studio', [
          'Kalau kami yang membatalkan sesi, kamu bebas memilih: uang kembali 100% atau pindah ke jadwal lain tanpa biaya tambahan.',
        ]],
        ['Hari sesi', [
          'Datanglah tepat waktu. Sesi tetap berakhir sesuai jadwal, jadi keterlambatan mengurangi durasi foto.',
        ]],
        ['Hasil foto', [
          'Jumlah foto edit, cetakan, dan file yang kamu terima mengikuti isi paketmu.',
          'Link hasil foto muncul di detail pesanan atau dikirim lewat WhatsApp setelah siap.',
          'Segera unduh dan simpan filenya. Kami tidak menjamin file tersimpan selamanya.',
          'Siapa pun yang memegang link bisa membuka fotonya, jadi bagikan hanya kepada orang yang kamu percaya.',
          'Kami hanya memakai fotomu untuk portofolio atau media sosial setelah kamu mengizinkannya.',
        ]],
        ['Ulasan', [
          'Setelah sesi selesai, kamu bisa memberi satu ulasan per pesanan. Ulasan bisa kami tampilkan di beranda dengan namamu.',
          'Isi ulasan tidak kami ubah. Kami bisa memilih untuk tidak menampilkannya.',
        ]],
      ]}
    />
  );
}

const PRIVACY = [
  ['Data yang kami simpan', [
    'Akun: nama, email, dan nomor telepon. Kalau masuk dengan Google, kami menerima nama, email, dan foto profil dari akun Google-mu.',
    'Kata sandi disimpan dalam bentuk teracak oleh penyedia sistem akun kami. Kami tidak bisa membacanya.',
    'Pesanan: paket, jadwal, lokasi acara, catatan, dan alasan pembatalan.',
    'Pembayaran: jumlah, metode, status, dan nomor transaksi. Data kartu atau PIN diisi di halaman Midtrans dan tidak kami simpan.',
    'Hasil sesi: link foto dan ulasan yang kamu kirim.',
  ]],
  ['Untuk apa data dipakai', [
    'Memproses pesanan, pembayaran, dan pengembalian uang.',
    'Mengirim kabar pesanan lewat email dan WhatsApp.',
    'Mengatur jadwal dan tim yang datang ke lokasimu.',
    'Mencatat pendapatan dan membuat laporan studio.',
    'Kami tidak menjual datamu.',
  ]],
  ['Pihak yang ikut memproses data', [
    'Midtrans untuk pembayaran.',
    'Supabase untuk akun dan database, serta Vercel untuk menjalankan website.',
    'Google untuk login Google, pengiriman email, peta lokasi, dan penyimpanan hasil foto.',
    'Fonnte untuk mengirim pesan WhatsApp.',
    'Sebagian penyedia ini bisa menyimpan data di server luar Indonesia. Mereka menerima data sebatas yang dibutuhkan untuk layanannya.',
  ]],
  ['Foto kamu', [
    'Fotomu hanya dipakai untuk portofolio atau media sosial setelah kamu mengizinkannya. Kamu bisa menarik izin itu dengan menghubungi kami.',
    'Hasil foto dibagikan lewat link. Siapa pun yang memegang link bisa membukanya.',
  ]],
  ['Penyimpanan di browser', [
    'Website menyimpan data di browsermu supaya kamu tetap login. Data itu hilang saat kamu keluar.',
    'Kami tidak memasang iklan atau alat pelacak pengunjung. Peta dan halaman pembayaran berasal dari Google dan Midtrans, yang bisa memakai cookie mereka sendiri.',
  ]],
  ['Lama penyimpanan', [
    'Data akun dan pesanan disimpan selama akunmu dipakai dan selama dibutuhkan untuk catatan transaksi.',
  ]],
  ['Hak kamu', [
    'Kamu bisa mengubah nama dan nomor telepon di menu Akun pada dashboard.',
    'Kamu bisa meminta salinan, perbaikan, atau penghapusan datamu dengan menghubungi kami. Kami bisa meminta bukti bahwa akun itu milikmu.',
    'Catatan transaksi yang masih wajib kami simpan tidak bisa langsung dihapus.',
  ]],
];

export function Terms() {
  return <SiteLayout><TermsContent /></SiteLayout>;
}
export function Privacy() {
  return (
    <SiteLayout>
      <Doc
        kicker="Data pribadi"
        lines={['Kebijakan', 'Privasi']}
        desc="Data apa yang kami simpan saat kamu memakai website ini, untuk apa, dan siapa yang ikut memprosesnya."
        sections={PRIVACY}
        other={['/ketentuan', 'Syarat & Ketentuan']}
      />
    </SiteLayout>
  );
}
