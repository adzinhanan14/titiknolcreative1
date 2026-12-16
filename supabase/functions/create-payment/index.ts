// Membuat transaksi Midtrans Snap untuk DP / lunas / pelunasan. Nominal SELALU dihitung di server.
// deno-lint-ignore-file no-explicit-any
import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders, json } from '../_shared/http.ts';
import { snapCreate } from '../_shared/midtrans.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  try {
    const url = Deno.env.get('SUPABASE_URL')!;
    const userClient = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } } });
    const { data: { user } } = await userClient.auth.getUser();
    if (!user) return json({ error: 'Login diperlukan' }, 401);

    const { booking_id, kind } = await req.json();
    if (!booking_id || !['initial', 'settlement'].includes(kind)) return json({ error: 'Permintaan tidak valid' }, 400);

    const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
    await admin.rpc('release_expired_bookings');
    const { data: b } = await admin.from('bookings')
      .select('*, package:service_packages(name), customer:profiles(email,full_name,phone)').eq('id', booking_id).single();
    if (!b || b.customer_id !== user.id) return json({ error: 'Pesanan tidak ditemukan' }, 404);

    const now = Date.now();
    let type: 'dp' | 'full' | 'settlement', amount: number, minutes: number, label: string;
    if (kind === 'initial') {
      if (b.status !== 'pending') return json({ error: 'Pesanan ini tidak menunggu pembayaran' }, 409);
      const left = (new Date(b.payment_deadline).getTime() - now) / 60000;
      if (left < 2) return json({ error: 'Waktu pembayaran hampir habis. Silakan pesan ulang.' }, 409);
      type = b.payment_scheme === 'dp' ? 'dp' : 'full';
      amount = Math.round(Number(type === 'dp' ? b.dp_amount : b.total_price));
      minutes = Math.floor(left);
      label = type === 'dp' ? 'DP 50%' : 'Lunas';
    } else {
      if (b.status !== 'confirmed' || b.payment_scheme !== 'dp') return json({ error: 'Tidak ada sisa pembayaran' }, 409);
      if (b.cancel_requested_at) return json({ error: 'Pesanan sedang diajukan pembatalan' }, 409);
      type = 'settlement';
      amount = Math.round(Number(b.total_price) - Number(b.dp_amount));
      const toSession = (new Date(`${b.booking_date}T${b.start_time}+07:00`).getTime() - now) / 60000;
      if (toSession < 30) return json({ error: 'Sesi sudah terlalu dekat, hubungi admin untuk pelunasan' }, 409);
      minutes = Math.floor(Math.min(1440, toSession - 5));
      label = 'Pelunasan';
    }
    if (amount < 1000) return json({ error: 'Nominal tidak valid' }, 400);

    // pakai ulang tagihan pending yang masih berlaku (klik ganda / buka ulang halaman)
    const { data: pend } = await admin.from('payments').select('*').eq('booking_id', b.id).eq('payment_type', type).eq('status', 'pending').maybeSingle();
    if (pend) {
      if (pend.snap_token && pend.expires_at && new Date(pend.expires_at).getTime() - now > 60000) {
        return json({ token: pend.snap_token, redirect_url: pend.payment_url, order_id: pend.gateway_order_id, amount: Number(pend.amount), payment_id: pend.id, reused: true });
      }
      await admin.from('payments').update({ status: 'expired' }).eq('id', pend.id);
    }

    const orderId = `${b.booking_code}-${type.toUpperCase()}-${Date.now().toString(36)}`.slice(0, 50);
    const site = (Deno.env.get('SITE_URL') ?? 'http://localhost:5173').replace(/\/$/, '');
    const snap = await snapCreate({
      transaction_details: { order_id: orderId, gross_amount: amount },
      item_details: [{ id: type, price: amount, quantity: 1, name: `${b.package?.name ?? 'Sesi foto'} - ${label}`.slice(0, 50) }],
      customer_details: { first_name: (b.customer?.full_name || b.customer_name || 'Pelanggan').slice(0, 50), email: b.customer?.email, phone: b.customer_phone },
      expiry: { unit: 'minutes', duration: Math.max(1, minutes) },
      callbacks: { finish: `${site}/booking/${b.id}?payment=finish` },
    });

    const expiresAt = new Date(now + Math.max(1, minutes) * 60000).toISOString();
    const { data: pay, error } = await admin.from('payments').insert({
      booking_id: b.id, amount, payment_type: type, provider: 'midtrans', gateway_order_id: orderId,
      payment_url: snap.redirect_url, snap_token: snap.token, expires_at: expiresAt, status: 'pending',
    }).select('id').single();
    if (error) throw error;
    return json({ token: snap.token, redirect_url: snap.redirect_url, order_id: orderId, amount, payment_id: pay.id });
  } catch (e) {
    return json({ error: (e as Error).message }, 500);
  }
});
