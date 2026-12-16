// Cadangan webhook: pelanggan (pemilik pesanan) meminta server menanyakan status transaksi
// langsung ke Midtrans, lalu hasilnya diterapkan lewat apply_payment_result (idempoten, sama
// seperti webhook; email ikut antre di tabel notifications). Berguna bila notifikasi Midtrans terlambat atau URL notifikasi belum diatur.
// deno-lint-ignore-file no-explicit-any
import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders, json } from '../_shared/http.ts';
import { getStatus, mapMethod, mapStatus } from '../_shared/midtrans.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  try {
    const url = Deno.env.get('SUPABASE_URL')!;
    const userClient = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } } });
    const { data: { user } } = await userClient.auth.getUser();
    if (!user) return json({ error: 'Login diperlukan' }, 401);

    const { booking_id } = await req.json();
    if (!booking_id) return json({ error: 'Permintaan tidak valid' }, 400);

    const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
    const { data: b } = await admin.from('bookings').select('id, customer_id').eq('id', booking_id).single();
    if (!b || b.customer_id !== user.id) return json({ error: 'Pesanan tidak ditemukan' }, 404);

    // Hanya tagihan yang masih menunggu yang perlu dicek ke Midtrans
    const { data: pend } = await admin.from('payments').select('gateway_order_id').eq('booking_id', b.id).eq('status', 'pending');
    const results: Record<string, string> = {};
    let changed = false;
    for (const p of pend ?? []) {
      if (!p.gateway_order_id) continue;
      const s = await getStatus(p.gateway_order_id);
      if (String(s.status_code) === '404') { results[p.gateway_order_id] = 'not_found'; continue; }
      const result = mapStatus(s);
      results[p.gateway_order_id] = result ?? String(s.transaction_status ?? 'unknown');
      if (!result) continue;
      const { error } = await admin.rpc('apply_payment_result', {
        p_order_id: p.gateway_order_id, p_status: result, p_gateway_txn: s.transaction_id ?? null, p_method: mapMethod(s.payment_type),
      });
      if (error) throw error;
      changed = true;
    }
    return json({ ok: true, changed, results });
  } catch (e) {
    return json({ error: (e as Error).message }, 500);
  }
});
