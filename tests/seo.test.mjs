import test from 'node:test';
import assert from 'node:assert/strict';
import { PAGES, seoFor, openingHours, businessData } from '../src/lib/seo.js';

test('judul dan deskripsi setiap halaman unik', () => {
  const all = Object.values(PAGES);
  assert.equal(new Set(all.map((p) => p.title)).size, all.length);
  assert.equal(new Set(all.map((p) => p.desc)).size, all.length);
});

test('halaman pribadi dan alamat salah tidak masuk Google', () => {
  for (const p of ['/login', '/dashboard', '/admin/pesanan', '/booking/1', '/tidak-ada']) assert.equal(seoFor(p).noindex, true, p);
  assert.equal(seoFor('/kontak/').noindex, undefined);
  assert.equal(seoFor('/layanan/abc').url, seoFor('/layanan').url);
});

test('jam buka dibaca dari Pengaturan, format lain dilewati', () => {
  const h = openingHours('Setiap hari, 08.00–20.00 WIB');
  assert.deepEqual([h.opens, h.closes], ['08:00', '20:00']);
  assert.equal(openingHours('Senin–Jumat 09.00–17.00'), undefined);
  assert.equal(openingHours(''), undefined);
});

test('data studio tidak dibuat tanpa alamat', () => {
  assert.equal(businessData({}, []), null);
  assert.equal(businessData({ studio_address: 'Jl. A', wa_number: '628' }, []).telephone, '+628');
});
