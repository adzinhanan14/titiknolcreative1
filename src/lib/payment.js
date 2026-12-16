import { supabase } from './supabase';
import { fnError } from './api';

let snapLoading;
export function loadSnap() {
  if (window.snap) return Promise.resolve(window.snap);
  if (snapLoading) return snapLoading;
  const key = import.meta.env.VITE_MIDTRANS_CLIENT_KEY;
  const prod = import.meta.env.VITE_MIDTRANS_IS_PRODUCTION === 'true';
  snapLoading = new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = prod ? 'https://app.midtrans.com/snap/snap.js' : 'https://app.sandbox.midtrans.com/snap/snap.js';
    s.setAttribute('data-client-key', key);
    s.onload = () => resolve(window.snap);
    s.onerror = () => { snapLoading = null; reject(new Error('Gagal memuat halaman pembayaran Midtrans. Periksa koneksi internet.')); };
    document.head.appendChild(s);
  });
  return snapLoading;
}

/**
 * Cadangan webhook: minta server mengecek status tagihan pending langsung ke Midtrans
 * dan menerapkannya. Aman dipanggil berulang (idempoten). Mengembalikan { changed, results }.
 */
export async function syncPayment(bookingId) {
  const { data, error } = await supabase.functions.invoke('sync-payment', { body: { booking_id: bookingId } });
  if (error) throw new Error(await fnError(error));
  if (data?.error) throw new Error(data.error);
  return data;
}

/**
 * Buat tagihan di server (nominal dihitung server) lalu buka popup Midtrans Snap.
 * kind: 'initial' (DP / lunas awal) | 'settlement' (pelunasan sisa DP)
 * Status pesanan TIDAK diubah dari sini — hanya webhook Midtrans yang boleh mengubahnya.
 */
export async function startPayment(bookingId, kind, { onDone, onClose } = {}) {
  const { data, error } = await supabase.functions.invoke('create-payment', { body: { booking_id: bookingId, kind } });
  if (error) throw new Error(await fnError(error));
  if (data?.error) throw new Error(data.error);
  try {
    const snap = await loadSnap();
    snap.pay(data.token, {
      onSuccess: () => onDone?.('success'),
      onPending: () => onDone?.('pending'),
      onError: () => onDone?.('error'),
      onClose: () => onClose?.(),
    });
  } catch {
    window.location.href = data.redirect_url; // cadangan: halaman bayar Midtrans penuh
  }
  return data;
}
