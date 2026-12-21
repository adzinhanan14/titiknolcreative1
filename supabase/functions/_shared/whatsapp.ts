// Notifikasi WhatsApp lewat Fonnte (https://docs.fonnte.com/api-send-message/).
// Env: FONNTE_TOKEN (wajib, simpan sebagai Supabase secret). Tanpa token, antrean WA dilewati.
// deno-lint-ignore-file no-explicit-any

const SITE = () => (Deno.env.get('SITE_URL') ?? 'http://localhost:5173').replace(/\/$/, '');
const rp = (n: number | string) => 'Rp' + Number(n || 0).toLocaleString('id-ID');
const tgl = (d: string) => new Date(d + 'T00:00:00+07:00').toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Jakarta' });
const jam = (t: string) => (t || '').slice(0, 5) + ' WIB';
const dt = (iso: string) => new Date(iso).toLocaleString('id-ID', { dateStyle: 'full', timeStyle: 'short', timeZone: 'Asia/Jakarta' });
const MAX_AGE_HOURS = 48; // pesan yang tertunda lebih lama dari ini tidak dikirim lagi

/** 08xx / +62xx / 62xx → 62xx. Kosong bila tidak valid. */
export function waNumber(raw: unknown) {
  let d = String(raw ?? '').replace(/\D/g, '');
  if (d.startsWith('0')) d = '62' + d.slice(1);
  else if (d.startsWith('8')) d = '62' + d;
  return /^62\d{8,13}$/.test(d) ? d : '';
}

type Ctx = { b: any; studio: string; lastPay: any; paid: number };
const info = (b: any) => `Kode: *${b.booking_code}*\nPaket: ${b.package?.name ?? '-'}\nJadwal: ${tgl(b.booking_date)}, ${jam(b.start_time)}\nTotal: ${rp(b.total_price)}`;
const hi = (b: any) => `Halo ${b.customer_name || 'kak'},`;

const T: Record<string, (c: Ctx) => string | null> = {
  booking_created: ({ b, studio }) => `${hi(b)}\n\nPesananmu di *${studio}* sudah dibuat.\n\n${info(b)}\nBayar sekarang: ${rp(b.payment_scheme === 'dp' ? b.dp_amount : b.total_price)}\n\nJadwal kami tahan sampai ${dt(b.payment_deadline)}. Selesaikan pembayaran di:\n${SITE()}/booking/${b.id}`,
  status_confirmed: ({ b, studio, lastPay }) => `${hi(b)}\n\nDP sebesar ${rp(lastPay?.amount ?? b.dp_amount)} sudah kami terima. Jadwal sesimu di *${studio}* sudah terkunci. 🎉\n\n${info(b)}\nSisa pelunasan: ${rp(Number(b.total_price) - Number(b.dp_amount))}${b.settlement_due_at ? `\nLunasi paling lambat: ${dt(b.settlement_due_at)}` : ''}\n\nDetail pesanan: ${SITE()}/booking/${b.id}`,
  status_paid: ({ b, studio }) => `${hi(b)}\n\nPembayaran pesananmu di *${studio}* sudah *lunas*. Sampai jumpa di sesi foto!\n\n${info(b)}\n\nInvoice: ${SITE()}/booking/${b.id}/invoice`,
  status_completed: ({ b, studio }) => `${hi(b)}\n\nTerima kasih sudah memilih *${studio}*. Tim kami akan segera menghubungimu terkait hasil foto. 🙏\n\nKode: *${b.booking_code}*`,
  status_expired: ({ b }) => `${hi(b)}\n\nPesanan *${b.booking_code}* kedaluwarsa karena pembayaran belum diterima sampai batas waktu, jadi jadwalnya kami lepas.\n\nKamu bisa memesan ulang kapan saja: ${SITE()}/book/new`,
  status_cancelled: ({ b, paid }) => `${hi(b)}\n\nPesanan *${b.booking_code}* telah dibatalkan.${b.cancel_reason ? `\nAlasan: ${b.cancel_reason}` : ''}${paid > 0 ? '\n\nKarena sudah ada pembayaran, status refund akan kami kabarkan terpisah.' : ''}`,
  refund_processed: ({ b, lastPay }) => `${hi(b)}\n\nRefund sebesar *${rp(lastPay?.refund_amount ?? 0)}* untuk pesanan *${b.booking_code}* sudah diproses. Dana masuk sesuai waktu proses bank/e-wallet (umumnya 1–14 hari kerja).`,
  rescheduled: ({ b }) => `${hi(b)}\n\nJadwal sesimu dipindahkan. Jadwal terbaru:\n\n${info(b)}\n\nDetail: ${SITE()}/booking/${b.id}`,
  settlement_reminder: ({ b }) => `${hi(b)}\n\nPengingat: sisa pembayaran *${rp(Number(b.total_price) - Number(b.dp_amount))}* untuk pesanan *${b.booking_code}* perlu dilunasi paling lambat ${b.settlement_due_at ? dt(b.settlement_due_at) : 'sebelum hari sesi'}.\n\nLunasi di: ${SITE()}/booking/${b.id}`,
  session_reminder: ({ b }) => `${hi(b)}\n\nPengingat: besok sesi fotomu! 📸\n\n${info(b)}${b.location ? `\nLokasi: ${b.location}` : ''}\n\nSampai jumpa!`,
  admin_payment: ({ b, lastPay }) => `[Admin] Pembayaran masuk\n\n${b.customer_name} (${b.customer_phone}) membayar *${rp(lastPay?.amount ?? 0)}* (${lastPay?.payment_type ?? '-'}). Status: *${b.status}*.\n\n${info(b)}\n\n${SITE()}/admin/pesanan`,
  admin_cancel_requested: ({ b }) => `[Admin] Pengajuan pembatalan\n\n${b.customer_name} mengajukan pembatalan.${b.cancel_reason ? `\nAlasan: ${b.cancel_reason}` : ''}\n\n${info(b)}\n\n${SITE()}/admin/pesanan`,
  admin_needs_review: ({ b }) => `[Admin] Perlu ditinjau\n\nAda pembayaran masuk setelah pesanan *${b.booking_code}* gugur. Dana perlu direfund.\n\n${SITE()}/admin/pesanan`,
};

async function sendWa(token: string, target: string, message: string) {
  const body = new FormData();
  body.set('target', target);
  body.set('message', message);
  body.set('countryCode', '62');
  const r = await fetch('https://api.fonnte.com/send', { method: 'POST', headers: { Authorization: token }, body });
  const text = await r.text();
  let res: any = null;
  try { res = JSON.parse(text); } catch { /* bukan JSON */ }
  if (!r.ok || !res?.status) throw new Error(`Fonnte ${r.status}: ${(res?.reason ?? text).toString().slice(0, 300)}`);
}

export async function processWaQueue(admin: any, limit = 30) {
  const token = Deno.env.get('FONNTE_TOKEN') ?? '';
  if (!token) return { sent: 0, failed: 0, skipped: 'FONNTE_TOKEN belum diatur' };

  const { data: settings } = await admin.from('site_settings').select('key,value').in('key', ['studio_name', 'admin_notify_wa', 'wa_number']);
  const S = Object.fromEntries((settings ?? []).map((s: any) => [s.key, s.value]));
  const studio = S.studio_name || 'Titiknol Creative';
  const adminWa = waNumber(S.admin_notify_wa) || waNumber(S.wa_number);
  const since = new Date(Date.now() - MAX_AGE_HOURS * 3600_000).toISOString();

  const { data: rows } = await admin.from('notifications')
    .select('id,type,recipient,wa_attempts,booking_id').eq('wa_status', 'pending').lt('wa_attempts', 5)
    .gte('created_at', since).order('created_at').limit(limit);

  let sent = 0, failed = 0;
  for (const n of rows ?? []) {
    const attempts = n.wa_attempts + 1;
    try {
      const { data: b } = await admin.from('bookings').select('*, package:service_packages(name)').eq('id', n.booking_id).single();
      const { data: pays } = await admin.from('payments').select('*').eq('booking_id', n.booking_id).order('created_at', { ascending: false });
      const paidList = (pays ?? []).filter((p: any) => ['paid', 'refunded'].includes(p.status));
      const ctx: Ctx = { b, studio, paid: paidList.reduce((a: number, p: any) => a + Number(p.amount), 0), lastPay: n.type === 'refund_processed' ? (pays ?? []).find((p: any) => p.refund_status === 'processed') : paidList[0] };
      const msg = T[n.type]?.(ctx);
      const to = n.recipient === 'admin' ? adminWa : waNumber(b?.customer_phone);
      if (!msg || !to) {
        await admin.from('notifications').update({ wa_status: 'skipped', wa_attempts: attempts, wa_error: !msg ? 'template WA tidak ada: ' + n.type : 'nomor WA penerima kosong/tidak valid' }).eq('id', n.id);
        continue;
      }
      await sendWa(token, to, msg);
      await admin.from('notifications').update({ wa_status: 'sent', wa_sent_at: new Date().toISOString(), wa_attempts: attempts, wa_error: null }).eq('id', n.id);
      sent++;
    } catch (e) {
      await admin.from('notifications').update({ wa_status: attempts >= 5 ? 'failed' : 'pending', wa_attempts: attempts, wa_error: String((e as Error).message).slice(0, 400) }).eq('id', n.id);
      failed++;
    }
  }
  return { sent, failed };
}
