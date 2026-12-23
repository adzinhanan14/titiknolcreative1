// Satu daftar untuk judul, deskripsi, pratinjau link, dan sitemap.
// Dipakai di browser (components/Seo.jsx) dan saat build (scripts/seo.mjs).
// Kalau nanti memakai domain sendiri, cukup ganti SITE_URL.
export const SITE_URL = 'https://titiknol-creative.vercel.app';
export const OG_IMAGE = `${SITE_URL}/landing/hero.jpg`;

export const PAGES = {
  '/': {
    title: 'Foto Prewedding & Wedding Jogja | Titiknol Creative',
    desc: 'Studio foto prewedding, wedding, dan potret di Yogyakarta sejak 2012. Lihat karya, pilih paket, dan pesan jadwalmu langsung secara online.',
  },
  '/layanan': {
    title: 'Paket & Harga Foto Prewedding, Wedding, Keluarga | Titiknol Creative',
    desc: 'Harga paket foto prewedding, wedding, lamaran, keluarga, dan ulang tahun di Jogja, lengkap dengan fasilitasnya. DP 50% untuk mengunci jadwal.',
  },
  '/portofolio': {
    title: 'Portofolio Foto Prewedding & Wedding | Titiknol Creative',
    desc: 'Kumpulan karya Titiknol Creative: sesi prewedding, wedding, wisuda, dan potret studio di Yogyakarta.',
  },
  '/tentang': {
    title: 'Tentang Studio Foto Kami di Jogja | Titiknol Creative',
    desc: 'Kenalan dengan Titiknol Creative, studio foto di Yogyakarta sejak 2012 untuk pasangan, keluarga, wisuda, dan dokumentasi acara.',
  },
  '/kontak': {
    title: 'Kontak & Lokasi Studio di Bantul, Yogyakarta | Titiknol Creative',
    desc: 'Alamat studio, peta, jam buka, WhatsApp, dan Instagram Titiknol Creative di Banguntapan, Bantul, Yogyakarta.',
  },
  '/ketentuan': {
    title: 'Syarat & Ketentuan | Titiknol Creative',
    desc: 'Aturan pemesanan, DP dan pelunasan, perubahan jadwal, pembatalan, dan hasil foto di Titiknol Creative.',
  },
  '/privasi': {
    title: 'Kebijakan Privasi | Titiknol Creative',
    desc: 'Data yang disimpan Titiknol Creative saat kamu memesan sesi foto, untuk apa dipakai, dan siapa yang ikut memprosesnya.',
  },
};

// Halaman lain (login, dashboard, admin, alamat salah) tidak boleh masuk Google.
export const PRIVATE_PAGE = { title: 'Titiknol Creative', desc: PAGES['/'].desc, noindex: true };

export function seoFor(pathname) {
  let path = pathname.replace(/\/+$/, '') || '/';
  if (path.startsWith('/layanan/')) path = '/layanan'; // /layanan/:id menampilkan halaman yang sama
  const page = PAGES[path];
  return page ? { ...page, url: SITE_URL + (path === '/' ? '/' : path) } : PRIVATE_PAGE;
}

/** "Setiap hari, 08.00–20.00 WIB" → jam buka untuk Google; format lain dilewati, bukan ditebak. */
export function openingHours(text) {
  const m = /^\s*setiap hari\D*(\d{1,2})[.:](\d{2})\s*[-–—]\s*(\d{1,2})[.:](\d{2})/i.exec(text || '');
  if (!m) return undefined;
  return {
    '@type': 'OpeningHoursSpecification',
    dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
    opens: `${m[1].padStart(2, '0')}:${m[2]}`,
    closes: `${m[3].padStart(2, '0')}:${m[4]}`,
  };
}

/** Data studio untuk Google, dibaca dari Pengaturan admin. */
export function businessData(s, sameAs) {
  if (!s.studio_address) return null; // alamat wajib menurut Google
  return {
    '@context': 'https://schema.org',
    '@type': 'LocalBusiness',
    '@id': `${SITE_URL}/#studio`,
    name: s.studio_name || 'Titiknol Creative',
    description: PAGES['/'].desc,
    url: `${SITE_URL}/`,
    image: OG_IMAGE,
    logo: `${SITE_URL}/landing/logo.png`,
    foundingDate: '2012',
    telephone: s.wa_number ? `+${s.wa_number}` : undefined,
    email: s.studio_email || undefined,
    address: { '@type': 'PostalAddress', streetAddress: s.studio_address, addressRegion: 'Daerah Istimewa Yogyakarta', addressCountry: 'ID' },
    openingHoursSpecification: openingHours(s.open_hours),
    sameAs,
  };
}
