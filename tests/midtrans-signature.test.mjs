import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';

const env = { MIDTRANS_SERVER_KEY: 'server-uji', MIDTRANS_SIGNATURE_KEY: 'tanda-uji' };
globalThis.Deno = { env: { get: (k) => env[k] } };
const load = (tag) => import(`../supabase/functions/_shared/midtrans.ts?${tag}`);
const notif = (key, over = {}) => {
  const n = { order_id: 'TNK-1', status_code: '200', gross_amount: '5300000.00' };
  return { ...n, signature_key: createHash('sha512').update(n.order_id + n.status_code + n.gross_amount + key).digest('hex'), ...over };
};

test('notifikasi Midtrans: menerima Signature Secret Key dan Server Key, menolak selain itu', async () => {
  const { verifySignature } = await load('dua');
  assert.equal(await verifySignature(notif('tanda-uji')), true);
  assert.equal(await verifySignature(notif('server-uji')), true);
  assert.equal(await verifySignature(notif('palsu')), false);
  assert.equal(await verifySignature(notif('tanda-uji', { gross_amount: '1.00' })), false);
  assert.equal(await verifySignature(notif('')), false);
  assert.equal(await verifySignature({}), false);
});
test('notifikasi Midtrans: kunci kosong tidak pernah dianggap sah', async () => {
  env.MIDTRANS_SERVER_KEY = env.MIDTRANS_SIGNATURE_KEY = undefined;
  const { verifySignature } = await load('kosong');
  assert.equal(await verifySignature(notif('')), false);
});
