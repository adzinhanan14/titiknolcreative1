// Smoke test kontrak beranda editorial (tanpa browser). Jalankan: node --test tests/landing-tn.test.mjs
import assert from 'node:assert/strict';
import { readFile, access } from 'node:fs/promises';
import test from 'node:test';

const home = await readFile('src/pages/Home.jsx', 'utf8');
const shell = await readFile('src/components/tn/TnShell.jsx', 'utf8');
const layout = await readFile('src/components/SiteLayout.jsx', 'utf8');
const css = await readFile('src/components/tn/tn-theme.css', 'utf8');
const api = await readFile('src/lib/api.js', 'utf8');
const adminSvc = await readFile('src/pages/AdminServices.jsx', 'utf8');

test('beranda memiliki section wajib dan urutan konten', () => {
  for (const id of ['home', 'cerita', 'cara', 'proses', 'layanan', 'karya', 'paket']) assert.match(home, new RegExp(`id="${id}"`));
  for (const cls of ['tn-hero', 'tn-collage', 'tn-chapters', 'tn-statement', 'tn-panel', 'tn-ends', 'tn-feature']) assert.ok(home.includes(cls), cls);
});

test('alur pembelian tidak berubah: Pilih paket menuju /book/new?package=', () => {
  assert.match(home, /to=\{`\/book\/new\?package=\$\{p\.id\}`\}/);
  assert.match(home, /to="\/book\/new"/);
});

test('data beranda dari Supabase dengan realtime dan fallback gambar lokal', () => {
  for (const fn of ['fetchPackages', 'fetchServices', 'fetchPortfolio', 'fetchTestimonials', 'fetchSiteImages', 'subscribeToTables']) assert.ok(home.includes(fn), fn);
  assert.match(home, /landingPhoto\(/);
});

test('gambar bawaan tersedia di public/landing', async () => {
  const files = ['hero', 'work-01', 'work-05', 'still-01', 'still-09', 'svc-01', 'svc-06', 'pkg-01', 'pkg-04'].map((n) => `public/landing/${n}.jpg`);
  await Promise.all([...files, 'public/landing/logo.png'].map((f) => access(f)));
});

test('reduced motion: mode soften menjaga animasi tetap jalan, mode respect mematikan', async () => {
  const cfg = await readFile('src/lib/motionConfig.js', 'utf8');
  assert.match(cfg, /export const REDUCED_MOTION_MODE = 'soften'/);
  assert.match(shell, /useState\(\(\) => motionOff\(\)\)/);
  assert.match(shell, /if \(!reduce\) \{\s*smoother = ScrollSmoother\.create/);
  assert.match(css, /html\.tn-motion-off \.tn-chapters-pin \{ height: auto/);
});

test('beranda memakai ReactBits dan motion, bukan hanya GSAP', () => {
  for (const c of ['ScrollVelocity', 'Magnet']) assert.match(home, new RegExp(`<${c}[\\s\\S]*?respectReducedMotion=\\{reduce\\}`), c);
  assert.match(home, /from 'motion\/react'/);
  assert.match(home, /<motion\.article/);
});

test('scroll halus: tanpa refresh per foto dan tanpa animasi width/height', async () => {
  const reveal = await readFile('src/components/tn/useTnReveal.js', 'utf8');
  const hero = await readFile('src/components/tn/TnPageHero.jsx', 'utf8');
  for (const src of [home, reveal]) assert.doesNotMatch(src, /ScrollTrigger\.refresh\(/);
  for (const src of [home, hero]) assert.doesNotMatch(src, /\b(width|height): '\d+v[wh]'/);
});

test('smooth scroll memakai GSAP ScrollSmoother, bukan Lenis', () => {
  assert.doesNotMatch(home + shell, /lenis/i);
  assert.match(shell, /ScrollSmoother/);
});

test('kursor dan preview hanya untuk pointer presisi, listener dibersihkan', () => {
  assert.match(shell, /\(hover: hover\) and \(pointer: fine\)/);
  assert.match(shell, /removeEventListener\('pointermove', onMove\)/);
});

test('admin dapat CRUD foto paket (kolom image_url, bucket package-images)', async () => {
  assert.match(api, /export async function uploadPackagePhoto/);
  assert.match(api, /from\("package-images"\)/);
  assert.match(api, /service_id,image_url,service:services\(name\)/);
  assert.match(adminSvc, /uploadPackagePhoto/);
  assert.match(adminSvc, /image_url: formData\.sample_photo_url \|\| null/);
  const mig = await readFile('supabase/migrations/011_package_images.sql', 'utf8');
  assert.match(mig, /add column if not exists image_url text/);
});

test('koreografi scroll mengikuti video referensi (pin + huruf blur)', () => {
  assert.match(home, /pinStage\('\.tn-hero', '\.tn-hero-pin'\)/);
  assert.match(home, /pinStage\('\.tn-collage', '\.tn-collage-pin'\)/);
  assert.match(home, /pinStage\('\.tn-chapters', '\.tn-chapters-pin'\)/);
  assert.match(home, /pinStage\('\.tn-ends', '\.tn-ends-pin'\)/);
  assert.match(home, /filter: 'blur\(12px\)'/);
  // Panel layanan: yang di-pin elemen dalam (.tn-panel-inner), bukan <article> milik React (mencegah crash removeChild)
  assert.match(home, /pin: p\.querySelector\('\.tn-panel-inner'\), pinSpacing: false/);
  assert.doesNotMatch(home, /pin: true/);
});

test('semua halaman publik memakai kerangka & tema yang sama, tanpa tombol WhatsApp melayang', async () => {
  assert.match(layout, /<TnShell/);
  assert.match(home, /<TnShell/);
  for (const f of ['About', 'Portfolio', 'Services', 'Contact']) {
    const src = await readFile(`src/pages/${f}.jsx`, 'utf8');
    assert.match(src, /TnPageHero/, f);
    assert.match(src, /useTnReveal/, f);
  }
  for (const src of [home, shell]) assert.doesNotMatch(src, /className="tn-wa"|wa-float/);
  assert.doesNotMatch(css, /\.tn-wa\b(?!-)/);
  const main = await readFile('src/main.jsx', 'utf8');
  assert.match(main, /@fontsource\/bebas-neue/);
});

test('Layanan & Harga mempertahankan alur pembelian lama', async () => {
  const svc = await readFile('src/pages/Services.jsx', 'utf8');
  assert.match(svc, /to=\{`\/book\/new\?package=\$\{p\.id\}&service=\$\{sel\.id\}`\}/);
  const port = await readFile('src/pages/Portfolio.jsx', 'utf8');
  assert.match(port, /createPortal\(/);
});

test('tema publik memakai token warna bersama dari theme.css', async () => {
  const theme = await readFile('src/theme.css', 'utf8');
  for (const [tn, c] of [['--tn-bg', '--c-ink'], ['--tn-plum', '--c-accent'], ['--tn-text', '--c-bone']]) {
    assert.ok(css.includes(`${tn}: var(${c});`), tn);
    assert.match(theme, new RegExp(`${c}:\\s*#`), c);
  }
});
