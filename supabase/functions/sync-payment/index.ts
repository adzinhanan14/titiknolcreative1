// Cadangan webhook: server menanyakan status transaksi langsung ke Midtrans, lalu hasilnya diterapkan
// lewat apply_payment_result (idempoten, sama seperti webhook).
// Dua pemanggil: pelanggan pemilik pesanan (JWT, body { booking_id }) dan pg_cron (header x-cron-secret, semua tagihan terbaru).
// verify_jwt = false karena pg_cron tidak membawa JWT; kedua jalur diperiksa di bawah.
// deno-lint-ignore-file no-explicit-any
import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders, json } from '../_shared/http.ts';
import { getStatus, mapMethod, mapStatus } from '../_shared/midtrans.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  try {
    const url = Deno.env.get('SUPABASE_URL')!;
    const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
    // Tagihan yang sudah ditandai kedaluwarsa/gagal tetap dicek sebentar: uangnya bisa masuk di menit terakhir.
    const since = new Date(Date.now() - 2 * 3600e3).toISOString();
    let q = admin.from('payments').select('gateway_order_id,status').not('gateway_order_id', 'is', null)
      .or(`status.eq.pending,and(status.in.(expired,failed),expires_at.gt.${since})`)
      .order('created_at', { ascending: false }).limit(40);

    const cronSecret = req.headers.get('x-cron-secret');
    if (cronSecret) {
      const { data: ok } = await admin.rpc('cron_secret_ok', { p_secret: cronSecret });
      if (ok !== true) return json({ error: 'unauthorized' }, 401);
    } else {
      const userClient = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } } });
      const { data: { user } } = await userClient.auth.getUser();
      if (!user) return json({ error: 'Login diperlukan' }, 401);
      const { booking_id } = await req.json();
      if (!booking_id) return json({ error: 'Permintaan tidak valid' }, 400);
      const { data: b } = await admin.from('bookings').select('id, customer_id').eq('id', booking_id).single();
      if (!b || b.customer_id !== user.id) return json({ error: 'Pesanan tidak ditemukan' }, 404);
      q = q.eq('booking_id', b.id);
    }

    const { data: bills, error: qe } = await q;
    if (qe) throw qe;
    const results: Record<string, string> = {};
    let changed = false;
    for (const p of bills ?? []) {
      try {
        const s = await getStatus(p.gateway_order_id);
        if (String(s.status_code) === '404') { results[p.gateway_order_id] = 'not_found'; continue; }
        const result = mapStatus(s);
        results[p.gateway_order_id] = result ?? String(s.transaction_status ?? 'unknown');
        if (!result || (p.status !== 'pending' && result !== 'paid')) continue;
        const { error } = await admin.rpc('apply_payment_result', {
          p_order_id: p.gateway_order_id, p_status: result, p_gateway_txn: s.transaction_id ?? null, p_method: mapMethod(s.payment_type),
        });
        if (error) throw error;
        changed = true;
      } catch (e) {
        if (!cronSecret) throw e;                     // satu tagihan bermasalah tidak boleh menghentikan yang lain
        console.error(p.gateway_order_id, e);
        results[p.gateway_order_id] = 'error';
      }
    }
    return json(cronSecret ? { ok: true, changed, checked: Object.keys(results).length } : { ok: true, changed, results });
  } catch (e) {
    return json({ error: (e as Error).message }, 500);
  }
});
