// Antrean notifikasi email: baca tabel `notifications` (pending) → render → kirim via Gmail SMTP, Brevo atau Resend.
// Env: SMTP_USER + SMTP_PASS (Gmail App Password; port 465 karena 25/587 diblokir Edge Functions)
//      atau EMAIL_PROVIDER=brevo|resend + BREVO_API_KEY / RESEND_API_KEY.
//      EMAIL_FROM (default SMTP_USER), EMAIL_FROM_NAME, SITE_URL, ADMIN_EMAIL (opsional)
import nodemailer from 'npm:nodemailer@6';
// deno-lint-ignore-file no-explicit-any

const SITE = () => (Deno.env.get('SITE_URL') ?? 'http://localhost:5173').replace(/\/$/, '');
const rp = (n: number | string) => 'Rp' + Number(n || 0).toLocaleString('id-ID');
const tgl = (d: string) => new Date(d + 'T00:00:00+07:00').toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Jakarta' });
const jam = (t: string) => (t || '').slice(0, 5) + ' WIB';
const dt = (iso: string) => new Date(iso).toLocaleString('id-ID', { dateStyle: 'full', timeStyle: 'short', timeZone: 'Asia/Jakarta' });
const esc = (s: unknown) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

function layout(studio: string, title: string, body: string, cta?: { label: string; url: string }) {
  return `<!doctype html><html><body style="margin:0;background:#f4f1ea;font-family:Arial,Helvetica,sans-serif;color:#171613">
  <div style="max-width:560px;margin:0 auto;padding:28px 16px">
   <div style="font-size:12px;letter-spacing:.14em;font-weight:700;margin-bottom:18px">${esc(studio).toUpperCase()}</div>
   <div style="background:#fff;border-radius:12px;padding:28px;border:1px solid #e3ddd0">
    <h1 style="font-size:20px;margin:0 0 14px">${esc(title)}</h1>${body}
    ${cta ? `<p style="margin:24px 0 0"><a href="${cta.url}" style="background:#c9a36e;color:#171613;text-decoration:none;padding:12px 20px;border-radius:8px;font-weight:700;display:inline-block">${esc(cta.label)}</a></p>` : ''}
   </div>
   <p style="font-size:12px;color:#777;margin-top:16px">Email ini dikirim otomatis oleh sistem ${esc(studio)}. Butuh bantuan? Balas email ini atau hubungi kami lewat WhatsApp.</p>
  </div></body></html>`;
}
const row = (k: string, v: string) => `<tr><td style="padding:5px 12px 5px 0;color:#777">${k}</td><td style="padding:5px 0"><b>${v}</b></td></tr>`;
const table = (b: any, extra = '') => `<table style="font-size:14px;border-collapse:collapse;margin:8px 0">
  ${row('Kode pesanan', esc(b.booking_code))}${row('Paket', esc(b.package?.name))}
  ${row('Jadwal', `${tgl(b.booking_date)}, ${jam(b.start_time)}`)}${row('Total', rp(b.total_price))}${extra}</table>`;

type Ctx = { b: any; paid: number; lastPay: any; studio: string; due?: string };
const T: Record<string, (c: Ctx) => { subject: string; html: string } | null> = {
  booking_created: ({ b, studio }) => ({
    subject: `Pesanan ${b.booking_code} — selesaikan pembayaran`,
    html: layout(studio, 'Pesananmu sudah dibuat', `<p>Jadwal kamu kami tahan sampai <b>${dt(b.payment_deadline)}</b>. Setelah itu pesanan kedaluwarsa otomatis dan jadwal dilepas.</p>${table(b, row('Bayar sekarang', rp(b.payment_scheme === 'dp' ? b.dp_amount : b.total_price)))}`, { label: 'Bayar sekarang', url: `${SITE()}/booking/${b.id}` }),
  }),
  status_confirmed: ({ b, studio, lastPay }) => ({
    subject: `DP diterima — pesanan ${b.booking_code} dikonfirmasi`,
    html: layout(studio, 'DP kamu sudah kami terima', `<p>Terima kasih! Jadwal sesimu sudah terkunci.</p>${table(b, row('DP dibayar', rp(lastPay?.amount ?? b.dp_amount)) + row('Sisa pelunasan', rp(Number(b.total_price) - Number(b.dp_amount))) + (b.settlement_due_at ? row('Lunasi paling lambat', dt(b.settlement_due_at)) : ''))}`, { label: 'Lihat pesanan & invoice', url: `${SITE()}/booking/${b.id}` }),
  }),
  status_paid: ({ b, studio }) => ({
    subject: `Pembayaran lunas — ${b.booking_code}`,
    html: layout(studio, 'Pembayaran lunas', `<p>Pembayaran pesananmu sudah lunas. Sampai jumpa di sesi foto!</p>${table(b)}`, { label: 'Lihat invoice', url: `${SITE()}/booking/${b.id}/invoice` }),
  }),
  status_completed: ({ b, studio }) => ({
    subject: `Terima kasih! Sesi ${b.booking_code} selesai`,
    html: layout(studio, 'Sesi foto selesai', `<p>Terima kasih sudah memilih ${esc(studio)}. Tim kami akan menghubungi kamu terkait hasil foto.</p>${table(b)}`),
  }),
  status_expired: ({ b, studio }) => ({
    subject: `Pesanan ${b.booking_code} kedaluwarsa`,
    html: layout(studio, 'Pesanan kedaluwarsa', `<p>Pembayaran tidak diterima sebelum batas waktu, sehingga jadwal dilepas. Kamu bisa memesan ulang kapan saja.</p>${table(b)}`, { label: 'Pesan lagi', url: `${SITE()}/book/new` }),
  }),
  status_cancelled: ({ b, studio, paid }) => ({
    subject: `Pesanan ${b.booking_code} dibatalkan`,
    html: layout(studio, 'Pesanan dibatalkan', `<p>Pesananmu telah dibatalkan.${b.cancel_reason ? ` Alasan: ${esc(b.cancel_reason)}.` : ''}</p>${table(b)}${paid > 0 ? '<p>Karena sudah ada pembayaran, status refund akan kami kabarkan lewat email terpisah sesuai kebijakan refund.</p>' : ''}`),
  }),
  refund_processed: ({ b, studio, lastPay }) => ({
    subject: `Refund ${b.booking_code} diproses`,
    html: layout(studio, 'Refund telah diproses', `<p>Refund sebesar <b>${rp(lastPay?.refund_amount ?? 0)}</b> sudah diproses. Dana masuk sesuai waktu proses bank/e-wallet pembayaranmu (umumnya 1–14 hari kerja).</p>${table(b)}`),
  }),
  rescheduled: ({ b, studio }) => ({
    subject: `Jadwal baru untuk pesanan ${b.booking_code}`,
    html: layout(studio, 'Jadwal sesimu diubah', `<p>Admin memindahkan jadwal sesimu. Jadwal terbaru:</p>${table(b)}`, { label: 'Lihat pesanan', url: `${SITE()}/booking/${b.id}` }),
  }),
  settlement_reminder: ({ b, studio }) => ({
    subject: `Pengingat pelunasan ${b.booking_code}`,
    html: layout(studio, 'Jangan lupa pelunasan', `<p>Sisa pembayaran <b>${rp(Number(b.total_price) - Number(b.dp_amount))}</b> perlu dilunasi paling lambat <b>${b.settlement_due_at ? dt(b.settlement_due_at) : 'sebelum hari sesi'}</b>.</p>${table(b)}`, { label: 'Lunasi sekarang', url: `${SITE()}/booking/${b.id}` }),
  }),
  session_reminder: ({ b, studio }) => ({
    subject: `Besok sesi foto kamu — ${b.booking_code}`,
    html: layout(studio, 'Sampai jumpa besok!', `<p>Pengingat sesi foto kamu besok.${b.location ? ` Lokasi: <b>${esc(b.location)}</b>.` : ''}</p>${table(b)}`),
  }),
  // ----- untuk admin -----
  admin_payment: ({ b, studio, lastPay }) => ({
    subject: `[Admin] Pembayaran masuk ${b.booking_code}`,
    html: layout(studio, 'Pembayaran masuk', `<p>${esc(b.customer_name)} (${esc(b.customer_phone)}) membayar <b>${rp(lastPay?.amount ?? 0)}</b> (${esc(lastPay?.payment_type)}). Status: <b>${esc(b.status)}</b>.</p>${table(b)}`, { label: 'Buka di Admin', url: `${SITE()}/admin/pesanan` }),
  }),
  admin_cancel_requested: ({ b, studio }) => ({
    subject: `[Admin] Pengajuan pembatalan ${b.booking_code}`,
    html: layout(studio, 'Pengajuan pembatalan', `<p>${esc(b.customer_name)} mengajukan pembatalan.${b.cancel_reason ? ` Alasan: ${esc(b.cancel_reason)}.` : ''}</p>${table(b)}`, { label: 'Proses di Admin', url: `${SITE()}/admin/pesanan` }),
  }),
  admin_needs_review: ({ b, studio }) => ({
    subject: `[Admin] Pembayaran masuk setelah pesanan gugur — ${b.booking_code}`,
    html: layout(studio, 'Perlu ditinjau', `<p>Ada pembayaran yang masuk setelah pesanan kedaluwarsa/dibatalkan. Dana perlu direfund.</p>${table(b)}`, { label: 'Tinjau di Admin', url: `${SITE()}/admin/pesanan` }),
  }),
};

let smtp: any = null;
async function send(to: string, subject: string, html: string) {
  const smtpUser = Deno.env.get('SMTP_USER') ?? '';
  const smtpPass = (Deno.env.get('SMTP_PASS') ?? '').replace(/\s+/g, '');
  const provider = Deno.env.get('EMAIL_PROVIDER') ?? (smtpUser && smtpPass ? 'smtp' : 'brevo');
  const fromEmail = Deno.env.get('EMAIL_FROM') || smtpUser;
  const fromName = Deno.env.get('EMAIL_FROM_NAME') ?? 'Titiknol Creative';
  if (!fromEmail) throw new Error('Pengirim email belum diatur (SMTP_USER/SMTP_PASS atau EMAIL_FROM)');
  if (provider === 'smtp') {
    if (!smtpUser || !smtpPass) throw new Error('SMTP_USER / SMTP_PASS belum diatur');
    smtp ??= nodemailer.createTransport({
      host: Deno.env.get('SMTP_HOST') ?? 'smtp.gmail.com', port: Number(Deno.env.get('SMTP_PORT') ?? 465), secure: true,
      auth: { user: smtpUser, pass: smtpPass },
    });
    await smtp.sendMail({ from: `"${fromName}" <${fromEmail}>`, to, subject, html });
  } else if (provider === 'resend') {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST', headers: { Authorization: `Bearer ${Deno.env.get('RESEND_API_KEY')}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: `${fromName} <${fromEmail}>`, to: [to], subject, html }),
    });
    if (!r.ok) throw new Error(`Resend ${r.status}: ${await r.text()}`);
  } else {
    const r = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST', headers: { 'api-key': Deno.env.get('BREVO_API_KEY') ?? '', 'Content-Type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({ sender: { name: fromName, email: fromEmail }, to: [{ email: to }], subject, htmlContent: html }),
    });
    if (!r.ok) throw new Error(`Brevo ${r.status}: ${await r.text()}`);
  }
}

export async function processQueue(admin: any, limit = 20) {
  const { data: settings } = await admin.from('site_settings').select('key,value').in('key', ['studio_name', 'admin_notify_email']);
  const S = Object.fromEntries((settings ?? []).map((s: any) => [s.key, s.value]));
  const studio = S.studio_name || 'Titiknol Creative';
  const adminEmail = S.admin_notify_email || Deno.env.get('ADMIN_EMAIL') || '';

  const { data: rows } = await admin.from('notifications')
    .select('id,type,recipient,attempts,booking_id').eq('send_status', 'pending').lt('attempts', 5)
    .order('created_at').limit(limit);
  let sent = 0, failed = 0;
  for (const n of rows ?? []) {
    try {
      const { data: b } = await admin.from('bookings')
        .select('*, package:service_packages(name), customer:profiles(email,full_name)').eq('id', n.booking_id).single();
      const { data: pays } = await admin.from('payments').select('*').eq('booking_id', n.booking_id).order('created_at', { ascending: false });
      const paidList = (pays ?? []).filter((p: any) => ['paid', 'refunded'].includes(p.status));
      const ctx: Ctx = { b, studio, paid: paidList.reduce((a: number, p: any) => a + Number(p.amount), 0), lastPay: n.type === 'refund_processed' ? (pays ?? []).find((p: any) => p.refund_status === 'processed') : paidList[0] };
      const tpl = T[n.type]?.(ctx);
      if (!tpl) { await admin.from('notifications').update({ send_status: 'failed', last_error: 'template tidak ada: ' + n.type, attempts: n.attempts + 1 }).eq('id', n.id); failed++; continue; }
      const to = n.recipient === 'admin' ? adminEmail : b.customer?.email;
      if (!to) throw new Error(n.recipient === 'admin' ? 'admin_notify_email belum diatur' : 'email pelanggan kosong');
      await send(to, tpl.subject, tpl.html);
      await admin.from('notifications').update({ send_status: 'sent', sent_at: new Date().toISOString(), attempts: n.attempts + 1, last_error: null }).eq('id', n.id);
      sent++;
    } catch (e) {
      const attempts = n.attempts + 1;
      await admin.from('notifications').update({ send_status: attempts >= 5 ? 'failed' : 'pending', attempts, last_error: String((e as Error).message).slice(0, 400) }).eq('id', n.id);
      failed++;
    }
  }
  return { sent, failed };
}
