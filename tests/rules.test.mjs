import assert from 'node:assert/strict';
import test from 'node:test';
import { durationLabel, fitStart, friendlyError, isPastSession, isValidPhone, sessionTime, slotCapacity, startOptions, startRanges, teamsLeft, crewBusy, upcomingJobs, needsCrew, needsPhotos, canReview, photoLink, } from '../src/lib/rules.js';

const day = (times, date = '2027-01-05') => times.map((h) => ({ id: `${date}-${h}`, slot_date: date, start_time: `${String(h).padStart(2, '0')}:00:00`, end_time: `${String(h + 2).padStart(2, '0')}:00:00` }));
const starts = (list) => list.map((s) => s.start_time.slice(0, 5));

test('paket pendek memakai satu slot dan selesai sesuai durasinya', () => {
  const slots = day([8, 10]);
  assert.deepEqual(startOptions(slots, 60).map((s) => s.end_time), ['09:00:00', '11:00:00']);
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
test('jam mulai bebas: rentang mengikuti durasi dan slot yang terisi', () => {
  assert.deepEqual(startRanges(day([8, 10, 12, 14, 16, 18]), '2027-01-05', 480), [{ from: '08:00', to: '12:00' }]);
  assert.deepEqual(startRanges(day([8, 12, 14]), '2027-01-05', 120), [{ from: '08:00', to: '08:00' }, { from: '12:00', to: '14:00' }]);
  assert.deepEqual(startRanges(day([18]), '2027-01-05', 240), []);
});
test('jam mulai bebas: memakai slot yang memuat jam itu', () => {
  const all = day([8, 10, 12, 14, 16, 18]);
  const f = fitStart(all, '2027-01-05', '09:30', 480);
  assert.deepEqual([f.id, f.start_time, f.end_time], ['2027-01-05-8', '09:30:00', '17:30:00']);
  assert.equal(fitStart(all, '2027-01-05', '10:00', 120).id, '2027-01-05-10');
  for (const t of ['12:05', '07:55', '20:00', '']) assert.equal(fitStart(all, '2027-01-05', t, 480), null, t);
  assert.equal(fitStart(day([8, 12]), '2027-01-05', '09:30', 120), null);
});
test('jam sesi untuk admin', () => {
  assert.equal(sessionTime({ start_time: '09:30:00', package: { duration_minutes: 480 } }), '09:30 – 17:30');
  assert.equal(sessionTime({ start_time: '09:30:00' }), '09:30');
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

test('sisa tim mengikuti slot tersibuk yang disentuh sesi', () => {
  const day = (h, booked_count) => ({ id: String(h), slot_date: '2027-01-05', start_time: `${String(h).padStart(2, '0')}:00:00`, end_time: `${String(h + 2).padStart(2, '0')}:00:00`, booked_count });
  const slots = [day(8, 1), day(10, 3), day(12, 0)];
  assert.equal(teamsLeft(slots, fitStart(slots, '2027-01-05', '08:00', 60), 4), 3);
  assert.equal(teamsLeft(slots, fitStart(slots, '2027-01-05', '09:30', 60), 4), 1);
  assert.equal(teamsLeft(slots, null, 4), null);
  assert.equal(slotCapacity({ slot_capacity: '10' }), 10);
  assert.equal(slotCapacity({ slot_capacity: '99' }), 10);
  assert.equal(slotCapacity({}), 4);
});

test('pembagian tim: bentrok dihitung dari jam sesi', () => {
  const b = (id, start_time, mins, status = 'paid', booking_date = '2099-01-05') => ({ id, booking_date, start_time, status, package: { duration_minutes: mins } });
  const rina = { bookings: [b('1', '08:00:00', 60), b('2', '14:00:00', 120, 'cancelled')] };
  assert.equal(crewBusy(rina, b('9', '08:30:00', 60))?.id, '1');
  assert.equal(crewBusy(rina, b('9', '09:00:00', 60)), null, 'sesi bersambung boleh');
  assert.equal(crewBusy(rina, b('9', '14:00:00', 60)), null, 'pesanan batal tidak dihitung');
  assert.equal(crewBusy(rina, b('9', '08:00:00', 60, 'paid', '2099-01-06')), null, 'hari lain');
  assert.equal(crewBusy(rina, b('1', '08:00:00', 60)), null, 'bukan dengan dirinya sendiri');
  assert.deepEqual(upcomingJobs(rina).map((x) => x.id), ['1']);
  assert.equal(needsCrew(b('1', '08:00:00', 60)), true);
  assert.equal(needsCrew({ ...b('1', '08:00:00', 60), crew: [{ id: 'x' }] }), false);
  assert.equal(needsCrew(b('1', '08:00:00', 60, 'pending')), false);
});

test('hasil foto: penanda dan pemeriksaan link', () => {
  const b = { booking_date: '2020-01-05', start_time: '08:00:00', status: 'paid' };
  assert.equal(needsPhotos(b), true);
  assert.equal(needsPhotos({ ...b, status: 'completed' }), true);
  assert.equal(needsPhotos({ ...b, photo_url: 'https://x.test' }), false);
  assert.equal(needsPhotos({ ...b, status: 'cancelled' }), false);
  assert.equal(needsPhotos({ ...b, booking_date: '2099-01-05' }), false, 'sesi belum lewat');
  assert.equal(photoLink('  https://drive.google.com/drive/folders/abc?usp=sharing '), 'https://drive.google.com/drive/folders/abc?usp=sharing');
  for (const bad of ['', 'drive.google.com/abc', 'http://drive.google.com/a', 'javascript:alert(1)', 'https://']) assert.equal(photoLink(bad), '', bad);
});

test('ulasan: hanya setelah sesi selesai dan sekali', () => {
  const b = { booking_date: '2020-01-05', start_time: '08:00:00', status: 'paid' };
  assert.equal(canReview(b), true);
  assert.equal(canReview({ ...b, testimonial_id: 'x' }), false);
  assert.equal(canReview({ ...b, booking_date: '2099-01-05' }), false);
  assert.equal(canReview({ ...b, booking_date: '2099-01-05', status: 'completed' }), true);
  for (const status of ['pending', 'confirmed', 'cancelled', 'expired']) assert.equal(canReview({ ...b, status }), false, status);
});
