// Menerima notifikasi HTTP dari Midtrans. Langkah: catat log → verifikasi signature → cek ulang status ke Midtrans
// → terapkan hasil lewat apply_payment_result (idempoten) → kirim email yang antre.
// Daftarkan URL ini di Midtrans Dashboard → Settings → Payment → Notification URL.
// deno-lint-ignore-file no-explicit-any
import { createClient } from 'npm:@supabase/supabase-js@2';
import { json } from '../_shared/http.ts';
import { getStatus, mapMethod, mapStatus, verifySignature } from '../_shared/midtrans.ts';
import { processQueue } from '../_shared/email.ts';

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ ok: true });
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  let n: any;
  try { n = await req.json(); } catch { return json({ error: 'bad json' }, 400); }

  const valid = await verifySignature(n);
  const { data: p } = await admin.from('payments').select('id').eq('gateway_order_id', n?.order_id ?? '').maybeSingle();
  await admin.from('callback_logs').insert({ payment_id: p?.id ?? null, payload: n, signature_valid: valid });
  if (!valid) return json({ error: 'invalid signature' }, 401);
  if (!p) return json({ ok: true, note: 'order tidak dikenal' }); // mis. tombol "Test notification" dari dashboard

  try {
    const s = await getStatus(n.order_id);               // jangan percaya payload mentah: tanya langsung ke Midtrans
    if (String(s.status_code) === '404') return json({ ok: true, note: 'transaksi belum ada di Midtrans' });
    const result = mapStatus(s);
    if (result) {
      const { error } = await admin.rpc('apply_payment_result', {
        p_order_id: n.order_id, p_status: result, p_gateway_txn: s.transaction_id ?? null, p_method: mapMethod(s.payment_type),
      });
      if (error) throw error;
      await processQueue(admin).catch((e) => console.error('queue', e));
    }
    return json({ ok: true, status: result ?? 'ignored' });
  } catch (e) {
    console.error(e);
    return json({ error: (e as Error).message }, 500);    // 5xx → Midtrans akan mencoba kirim ulang
  }
});
