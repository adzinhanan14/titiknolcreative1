// Admin memproses refund pembayaran yang berstatus refund_status='requested' lewat API Midtrans.
// Metode yang tidak mendukung refund API (umumnya VA/transfer bank) ditandai 'manual_needed'.
// deno-lint-ignore-file no-explicit-any
import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders, json } from '../_shared/http.ts';
import { refund } from '../_shared/midtrans.ts';
import { processQueue } from '../_shared/email.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  try {
    const url = Deno.env.get('SUPABASE_URL')!;
    const userClient = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } } });
    const { data: isAdmin } = await userClient.rpc('is_admin');
    if (!isAdmin) return json({ error: 'Hanya admin' }, 403);

    const { booking_id } = await req.json();
    const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
    const { data: pays } = await admin.from('payments').select('*').eq('booking_id', booking_id).eq('status', 'paid').eq('refund_status', 'requested');
    if (!pays?.length) return json({ error: 'Tidak ada refund yang menunggu' }, 404);

    const results: any[] = [];
    for (const p of pays) {
      const amt = Math.round(Number(p.refund_amount));
      const r = await refund(p.gateway_order_id, amt, `rf-${p.id}`.slice(0, 50), 'Pembatalan pesanan');
      if (String(r.status_code) === '200') {
        await admin.from('payments').update({ status: 'refunded', refund_status: 'processed', refunded_at: new Date().toISOString(), refund_note: null }).eq('id', p.id);
        await admin.from('notifications').insert({ booking_id: p.booking_id, type: 'refund_processed', recipient: 'customer', dedupe_key: p.id }).select();
        results.push({ payment_id: p.id, ok: true });
      } else {
        await admin.from('payments').update({ refund_status: 'manual_needed', refund_note: String(r.status_message ?? 'Metode tidak mendukung refund via API').slice(0, 300) }).eq('id', p.id);
        results.push({ payment_id: p.id, ok: false, manual: true, message: r.status_message });
      }
    }
    const { data: left } = await admin.from('payments').select('id').eq('booking_id', booking_id).eq('status', 'paid');
    if (!left?.length) await admin.from('bookings').update({ payment_status: 'refunded' }).eq('id', booking_id);
    await processQueue(admin).catch(() => {});
    return json({ results });
  } catch (e) {
    return json({ error: (e as Error).message }, 500);
  }
});
