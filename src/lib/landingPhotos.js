// Satu daftar untuk semua foto beranda: dipakai Home.jsx (tampil) dan AdminContent.jsx (ganti).
// Baris site_images dicocokkan lewat section + sort_order; tanpa baris yang terbit, foto bawaan dipakai.
const slots = (section, group, list) => list.map(([label, fallback], i) => ({ section, group, sort_order: i + 1, label, fallback: `/landing/${fallback}.jpg` }));

export const LANDING_SLOTS = [
  ...slots('hero', 'Latar besar', [
    ['Layar pembuka', 'hero'], ['Latar “Cara kami”', 'svc-03'], ['“Momen yang tetap hidup”', 'still-01'], ['Latar “Paket tersedia”', 'pkg-04'], ['Footer beranda', 'hero'],
  ]),
  ...slots('collage', 'Kolase foto', [
    ['Kolase 1', 'work-01'], ['Kolase 2', 'still-02'], ['Kolase 3', 'work-04'], ['Kolase 4', 'still-04'],
    ['Kolase 5', 'work-03'], ['Kolase 6', 'still-03'], ['Kolase 7', 'still-07'], ['Kolase 8', 'work-05'],
  ]),
  ...slots('chapter', 'Proses kami', [['Konsep', 'still-03'], ['Cahaya', 'work-03'], ['Kenangan', 'still-09']]),
  ...slots('statement', 'Kalimat besar', [['Foto samping kalimat', 'work-02']]),
  ...slots('works', 'Karya sebelumnya', [['Latar “Karya sebelumnya”', 'svc-06']]),
];
export const LANDING_SECTIONS = [...new Map(LANDING_SLOTS.map((s) => [s.section, s.group]))];

/** Baris admin yang mengisi satu posisi (undefined = memakai foto bawaan). */
export const slotRow = (rows, section, order) =>
  rows.find((r) => r.is_published !== false && r.section === section && Number(r.sort_order) === order && r.image_url);

export const landingPhoto = (rows, section, order) =>
  slotRow(rows, section, order)?.image_url || LANDING_SLOTS.find((s) => s.section === section && s.sort_order === order)?.fallback;

// Foto bawaan layanan & paket dipilih dari jenisnya, bukan nomor urut. Urutan penting: yang khusus lebih dulu.
const BY_KIND = [
  [/plaosan|taman ?sari/i, ['work-02', 'work-04', 'still-07']], // belum ada foto di lokasinya: potret pasangan lain
  [/candi|prambanan/i, ['svc-03', 'still-04']],
  [/lamaran|engagement|tunangan/i, ['pkg-04', 'work-04', 'work-03']],
  [/ulang tahun|birthday/i, ['../editorial-keluarga']],
  [/pre-?wedding|pasangan|couple/i, ['still-07', 'pkg-02', 'work-03', 'still-01']],
  [/wedding|nikah|akad|resepsi/i, ['svc-06', 'work-01', 'work-04']],
  [/wisuda|graduat/i, ['svc-05', 'pkg-01', 'work-05']],
  [/keluarga|family/i, ['svc-04', 'svc-05', 'pkg-03']],
  [/produk|product/i, ['svc-02']],
  [/acara|event|dokumentasi/i, ['svc-01']],
];
const ANY_KIND = ['pkg-04', 'work-03', 'still-07'];
const kindSet = (name) => BY_KIND.find(([re]) => re.test(name))?.[1];
const kindPhoto = (name, i) => {
  const set = kindSet(name) || ANY_KIND;
  const f = set[i % set.length];
  return f.startsWith('../') ? `/${f.slice(3)}.jpg` : `/landing/${f}.jpg`;
};

export const servicePhoto = (s) => s.sample_photo_url || kindPhoto(s.name || '', 0);

/** Foto paket: unggahan admin, atau foto bawaan yang sesuai nama paket (lalu layanannya). `i` memvariasikan foto. */
export const packagePhoto = (p, i = 0, serviceName = p.service?.name || '') => {
  if (p.image_url) return p.image_url;
  return kindPhoto(kindSet(p.name || '') ? p.name : serviceName, i);
};

/** Tambahkan `img` ke daftar paket; paket sejenis mendapat foto bawaan yang bergantian. */
export const withPackagePhotos = (list, serviceName) => {
  const seen = new Map();
  return list.map((p) => {
    const kind = kindSet(p.name || '') || ANY_KIND;
    const n = seen.get(kind) || 0;
    seen.set(kind, n + 1);
    return { ...p, img: packagePhoto(p, n, serviceName) };
  });
};
