import assert from 'node:assert/strict';
import { access } from 'node:fs/promises';
import test from 'node:test';
import { LANDING_SLOTS, landingPhoto, servicePhoto, packagePhoto, withPackagePhotos } from '../src/lib/landingPhotos.js';

test('foto admin menggantikan foto bawaan pada posisinya saja, dan draf diabaikan', () => {
  const rows = [
    { section: 'collage', sort_order: 2, image_url: 'baru.jpg', is_published: true },
    { section: 'collage', sort_order: 3, image_url: 'draf.jpg', is_published: false },
  ];
  assert.equal(landingPhoto(rows, 'collage', 2), 'baru.jpg');
  assert.equal(landingPhoto(rows, 'collage', 3), '/landing/work-04.jpg');
  assert.equal(landingPhoto(rows, 'hero', 1), '/landing/hero.jpg');
});

test('foto layanan sesuai jenisnya, bukan nomor urut', () => {
  assert.equal(servicePhoto({ name: 'Prewedding Candi' }), '/landing/svc-03.jpg');
  assert.equal(servicePhoto({ name: 'Wedding' }), '/landing/svc-06.jpg');
  assert.equal(servicePhoto({ name: 'Foto Wisuda' }), '/landing/svc-05.jpg');
  assert.equal(servicePhoto({ name: 'Wedding', sample_photo_url: 'x.jpg' }), 'x.jpg');
  assert.equal(packagePhoto({ name: 'Prewedding Villa' }), '/landing/still-07.jpg');
  assert.notEqual(packagePhoto({ name: 'Candi Plaosan 1' }), '/landing/svc-03.jpg', 'Plaosan bukan foto Prambanan');
  const eng = withPackagePhotos([{ name: 'Engagement Villa' }, { name: 'Wedding Villa' }, { name: 'Engagement Holly' }]);
  assert.notEqual(eng[0].img, eng[2].img);
});

test('semua foto bawaan ada di public', async () => {
  const names = ['Candi', 'Plaosan', 'Lamaran', 'Ulang Tahun', 'Prewedding', 'Wedding', 'Wisuda', 'Keluarga', 'Produk', 'Acara', 'lain'];
  const urls = [...LANDING_SLOTS.map((s) => s.fallback), ...names.flatMap((name) => [0, 1, 2, 3].map((i) => packagePhoto({ name }, i)))];
  await Promise.all([...new Set(urls)].map((u) => access(`public${u}`)));
});
