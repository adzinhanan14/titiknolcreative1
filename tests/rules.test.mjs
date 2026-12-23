import assert from 'node:assert/strict';
import test from 'node:test';
import { durationLabel, friendlyError, isPastSession, isValidPhone, startOptions } from '../src/lib/rules.js';

const day = (times, date = '2027-01-05') => times.map((h) => ({ id: `${date}-${h}`, slot_date: date, start_time: `${String(h).padStart(2, '0')}:00:00`, end_time: `${String(h + 2).padStart(2, '0')}:00:00` }));
const starts = (list) => list.map((s) => s.start_time.slice(0, 5));

test('paket pendek memakai satu slot apa adanya', () => {
  const slots = day([8, 10]);
  assert.deepEqual(startOptions(slots, 60), slots);
  assert.deepEqual(startOptions(slots, null), slots);
});
test('paket 8 jam butuh empat slot bersambung', () => {
  const o = startOptions(day([8, 10, 12, 14, 16, 18]), 480);
  assert.deepEqual(starts(o), ['08:00', '10:00', '12:00']);
  assert.equal(o[0].end_time, '16:00:00');
});
test('jam yang terisi di tengah dan pergantian hari memutus rangkaian', () => {
  assert.deepEqual(starts(startOptions(day([8, 12, 14]), 240)), ['12:00']);
  assert.deepEqual(startOptions([...day([18]), ...day([8], '2027-01-06')], 240), []);
});
test('paket 3 jam memakai dua slot dan menampilkan jam selesai sebenarnya', () => {
  assert.equal(startOptions(day([8, 10]), 180)[0].end_time, '11:00:00');
});
test('nomor WhatsApp', () => {
  for (const ok of ['081234567890', '+62 812-3456-7890', '81234567890']) assert.ok(isValidPhone(ok), ok);
  for (const bad of ['', 'abcdefgh', '0812', '12345678901', null]) assert.ok(!isValidPhone(bad), String(bad));
});
test('label durasi', () => {
  assert.deepEqual([30, 90, 120, 480, null].map(durationLabel), ['30 menit', '90 menit', '2 jam', '8 jam', '']);
});
test('sesi lewat dihitung dari jam selesai', () => {
  const at = (ms) => { const [d, t] = new Date(Date.now() + ms + 7 * 3600e3).toISOString().split('T'); return { booking_date: d, start_time: t.slice(0, 8) }; };
  assert.equal(isPastSession(at(-3600e3)), false);
  assert.equal(isPastSession(at(-3 * 3600e3)), true);
  assert.equal(isPastSession({ ...at(-3 * 3600e3), package: { duration_minutes: 480 } }), false);
});
test('pesan teknis diterjemahkan, pesan server dibiarkan', () => {
  assert.match(friendlyError({ code: 'PGRST116', message: 'x' }), /tidak ditemukan/);
  assert.match(friendlyError(new Error('Failed to send a request to the Edge Function')), /koneksi internet/);
  assert.equal(friendlyError(new Error('Jadwal sudah terisi')), 'Jadwal sudah terisi');
});
