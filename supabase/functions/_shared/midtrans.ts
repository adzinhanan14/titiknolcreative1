// Pembungkus tipis Midtrans (Snap + Core API). Server key HANYA ada di sisi server.
const isProd = Deno.env.get('MIDTRANS_IS_PRODUCTION') === 'true';
const serverKey = Deno.env.get('MIDTRANS_SERVER_KEY') ?? '';
// Sejak 28 Okt 2026 notifikasi ditandatangani dengan Signature Secret Key, yang bisa berbeda dari Server Key.
const signatureKey = (Deno.env.get('MIDTRANS_SIGNATURE_KEY') ?? '').trim();
const SNAP_URL = isProd ? 'https://app.midtrans.com/snap/v1/transactions' : 'https://app.sandbox.midtrans.com/snap/v1/transactions';
const API_URL = isProd ? 'https://api.midtrans.com/v2' : 'https://api.sandbox.midtrans.com/v2';
const auth = () => 'Basic ' + btoa(serverKey + ':');
const headers = () => ({ Accept: 'application/json', 'Content-Type': 'application/json', Authorization: auth() });

export async function snapCreate(body: unknown) {
  if (!serverKey) throw new Error('MIDTRANS_SERVER_KEY belum diatur');
  const r = await fetch(SNAP_URL, { method: 'POST', headers: headers(), body: JSON.stringify(body) });
  const j = await r.json();
  if (!r.ok) throw new Error(j?.error_messages?.join(', ') || `Midtrans Snap error ${r.status}`);
  return j as { token: string; redirect_url: string };
}

export async function getStatus(orderId: string) {
  const r = await fetch(`${API_URL}/${encodeURIComponent(orderId)}/status`, { headers: headers() });
  return await r.json();
}

// Refund langsung hanya didukung untuk metode tertentu (kartu, GoPay, ShopeePay). VA/transfer → manual.
export async function refund(orderId: string, amount: number, refundKey: string, reason: string) {
  if (!serverKey) throw new Error('MIDTRANS_SERVER_KEY belum diatur. Gunakan pencatatan refund manual setelah dana ditransfer.');
  const r = await fetch(`${API_URL}/${encodeURIComponent(orderId)}/refund`, {
    method: 'POST', headers: headers(), body: JSON.stringify({ refund_key: refundKey, amount, reason }),
  });
  return await r.json();
}

async function sha512(s: string) {
  const b = await crypto.subtle.digest('SHA-512', new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
}
// signature_key = SHA512(order_id + status_code + gross_amount + Signature Secret Key)
// Server Key tetap diterima: pada akun lama nilainya sama, dan notifikasi lama bisa dikirim ulang.
export async function verifySignature(n: Record<string, string>) {
  if (!n?.order_id || !n?.status_code || !n?.gross_amount || !n?.signature_key) return false;
  for (const key of [signatureKey, serverKey]) {
    if (key && (await sha512(n.order_id + n.status_code + n.gross_amount + key)) === n.signature_key) return true;
  }
  return false;
}

export function mapStatus(s: { transaction_status?: string; fraud_status?: string }) {
  const t = s.transaction_status;
  if (t === 'settlement') return 'paid';
  if (t === 'capture') return s.fraud_status === 'accept' ? 'paid' : null; // challenge → tunggu keputusan
  if (t === 'deny' || t === 'cancel' || t === 'failure') return 'failed';
  if (t === 'expire') return 'expired';
  if (t === 'refund' || t === 'partial_refund') return 'refunded';
  return null; // pending / authorize: belum ada perubahan
}

export function mapMethod(type?: string) {
  if (!type) return null;
  if (['bank_transfer', 'echannel', 'permata', 'bca_klikpay'].includes(type)) return 'va';
  if (type === 'qris') return 'qris';
  if (['gopay', 'shopeepay', 'dana', 'ovo'].includes(type)) return 'ewallet';
  if (type === 'credit_card') return 'card';
  return 'other';
}
