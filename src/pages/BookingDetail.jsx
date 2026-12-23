import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Check, Loader2, FileText, MessageCircle, AlertTriangle, Images } from 'lucide-react';
import { fetchBooking, cancelBooking, requestCancellation, rupiah, fmtDate, todayJakarta, waLink, STATUS_LABEL, PAYMENT_STATUS_LABEL, REFUND_LABEL, PAYMENT_ENABLED, durationLabel, friendlyError, isPastSession, sessionTime } from '../lib/api';
import { startPayment, syncPayment } from '../lib/payment';
import ReviewBox from '../components/ReviewBox';
import { useSettings } from '../lib/useSettings';

function useCountdown(deadline, active, onEnd) {
  const [left, setLeft] = useState(0);
  useEffect(() => {
    if (!deadline || !active) return;
    const tick = () => {
      const s = Math.max(0, Math.floor((new Date(deadline).getTime() - Date.now()) / 1000));
      setLeft(s);
      if (s === 0) onEnd();
    };
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [deadline, active]); // eslint-disable-line react-hooks/exhaustive-deps
  return `${String(Math.floor(left / 60)).padStart(2, '0')}:${String(left % 60).padStart(2, '0')}`;
}

// Bayar penuh tidak punya tahap DP.
const stepsOf = (b) => (b.payment_scheme === 'dp'
  ? [['pending', 'Dipesan'], ['confirmed', 'DP dibayar'], ['paid', 'Lunas'], ['completed', 'Selesai']]
  : [['pending', 'Dipesan'], ['paid', 'Lunas'], ['completed', 'Selesai']]);
const METHOD = { va: 'Virtual account', qris: 'QRIS', ewallet: 'E-wallet', card: 'Kartu', cash: 'Tunai', transfer: 'Transfer bank', other: 'Lainnya' };
const dtf = (iso) => new Date(iso).toLocaleString('id-ID', { dateStyle: 'long', timeStyle: 'short', timeZone: 'Asia/Jakarta' });

export default function BookingDetail() {
  const { id } = useParams();
  const [params, setParams] = useSearchParams();
  const s = useSettings();
  const [b, setB] = useState(null);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [busy, setBusy] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [reason, setReason] = useState('');
  const [showCancel, setShowCancel] = useState(false);
  const autoPay = useRef(false);

  const load = useCallback(() => fetchBooking(id).then((d) => { setB(d); return d; }).catch((e) => setError(friendlyError(e))), [id]);
  useEffect(() => { load(); }, [load]);

  // Status diubah oleh webhook Midtrans; sebagai cadangan, server juga diminta mengecek
  // status langsung ke Midtrans (sync-payment) setiap beberapa detik sampai berubah.
  const waitForChange = useCallback(async (prev) => {
    setSyncing(true);
    for (let i = 0; i < 20; i++) {
      await new Promise((r) => setTimeout(r, 3000));
      if (i % 2 === 0) await syncPayment(id).catch(() => {});
      const d = await load();
      if (d && (d.status !== prev.status || d.payment_status !== prev.payment_status)) break;
    }
    setSyncing(false);
  }, [load]);

  // Tombol "Cek status pembayaran": tanya langsung ke Midtrans lewat server.
  const checkStatus = useCallback(async () => {
    if (!b) return;
    setSyncing(true); setError(''); setInfo('');
    try {
      const r = await syncPayment(b.id);
      const d = await load();
      if (r?.changed) setInfo('Pembayaran terkonfirmasi.');
      else if (d?.status === 'pending') setInfo('Belum ada pembayaran yang diterima Midtrans untuk tagihan ini.');
    } catch (e) { setError(friendlyError(e)); }
    finally { setSyncing(false); }
  }, [b, load]);

  // Saat halaman dibuka dan ada tagihan menunggu, cek sekali ke Midtrans (mis. kembali setelah transfer VA).
  const autoSync = useRef(false);
  useEffect(() => {
    if (!b || autoSync.current) return;
    const hasPendingBill = (b.payments || []).some((p) => p.status === 'pending');
    if (!hasPendingBill || !['pending', 'confirmed'].includes(b.status)) return;
    autoSync.current = true;
    syncPayment(b.id).then((r) => { if (r?.changed) load(); }).catch(() => {});
  }, [b, load]);

  const pending = b?.status === 'pending';
  const left = useCountdown(b?.payment_deadline, pending, load);
  const payments = b?.payments || [];
  const hasPaid = payments.some((p) => p.status === 'paid');
  const total = Number(b?.total_price || 0);
  const dp = Number(b?.dp_amount || 0);
  const remaining = b?.payment_scheme === 'dp' && b?.status === 'confirmed' ? total - dp : 0;
  const overdue = remaining > 0 && b?.settlement_due_at && new Date(b.settlement_due_at) < new Date();
  const daysLeft = b ? Math.round((new Date(b.booking_date) - new Date(todayJakarta())) / 864e5) : 0;
  const fullDays = Number(s.refund_full_days || 3);

  const pay = useCallback(async (kind) => {
    if (!b) return;
    setBusy(true); setError(''); setInfo('');
    const prev = { status: b.status, payment_status: b.payment_status };
    try {
      await startPayment(b.id, kind, {
        onDone: (r) => { setInfo(r === 'success' ? 'Pembayaran diterima. Menunggu konfirmasi dari Midtrans…' : r === 'pending' ? 'Menunggu pembayaranmu. Selesaikan sesuai instruksi (mis. transfer ke virtual account).' : ''); if (r === 'error') setError('Pembayaran gagal. Silakan coba lagi.'); if (r !== 'error') waitForChange(prev); },
        onClose: () => { setBusy(false); load(); },
      });
    } catch (e) { setError(friendlyError(e)); }
    finally { setBusy(false); }
  }, [b, waitForChange, load]);

  // Setelah memesan, langsung buka pembayaran (?pay=1) sekali saja
  useEffect(() => {
    if (b && pending && params.get('pay') === '1' && PAYMENT_ENABLED && !autoPay.current) {
      autoPay.current = true;
      setParams({}, { replace: true });
      pay('initial');
    }
  }, [b, pending, params, pay, setParams]);
  // Kembali dari halaman bayar Midtrans (redirect) → sinkronkan status
  useEffect(() => {
    if (b && params.get('payment') === 'finish') { setParams({}, { replace: true }); waitForChange({ status: b.status, payment_status: b.payment_status }); }
  }, [b, params, setParams, waitForChange]);

  const onCancelDirect = async () => {
    if (!window.confirm('Batalkan pesanan ini? Jadwal akan dilepas.')) return;
    setBusy(true); setError('');
    try { await cancelBooking(b.id); await load(); } catch (e) { setError(friendlyError(e)); } finally { setBusy(false); }
  };
  const onRequestCancel = async () => {
    setBusy(true); setError('');
    try { await requestCancellation(b.id, reason); setShowCancel(false); await load(); setInfo('Pengajuan pembatalan terkirim. Admin akan memprosesnya dan mengabari lewat email dan WhatsApp.'); }
    catch (e) { setError(friendlyError(e)); } finally { setBusy(false); }
  };

  if (!b && !error) return <div className="loading-screen"><Loader2 size={32} className="spinner" /><p>Memuat pesanan...</p></div>;
  if (!b) return <main className="bk"><Link to="/dashboard" className="bk-back"><ArrowLeft size={16} /> Dashboard</Link><p className="bk-error" role="alert">{error}</p></main>;

  const steps = stepsOf(b);
  const si = steps.findIndex(([k]) => k === b.status);
  const active = ['pending', 'confirmed', 'paid'].includes(b.status);
  const wa = s.wa_number ? waLink(s.wa_number, `Halo, saya mau tanya pesanan ${b.booking_code}.`) : null;

  return (
    <main className="bk">
      <Link to="/dashboard" className="bk-back"><ArrowLeft size={16} /> Kembali ke dashboard</Link>
      <h1>Pesanan {b.booking_code}</h1>
      <p><span className={`status-badge status-${b.status}`}>{STATUS_LABEL[b.status] || b.status}</span></p>

      {si >= 0 ? (
        <ol className="stepper" aria-label="Progres pesanan">
          {steps.map(([, t], i) => <li key={t} className={i < si ? 'done' : i === si ? 'now' : ''}><span>{i < si ? <Check size={14} /> : i + 1}</span>{t}</li>)}
        </ol>
      ) : <p className="bk-muted">{b.status === 'expired' ? 'Pembayaran tidak diterima tepat waktu, jadwal sudah dilepas.' : 'Pesanan ini dibatalkan.'}{b.cancel_reason ? ` Alasan: ${b.cancel_reason}` : ''}</p>}

      {syncing && <p className="bk-note"><Loader2 size={14} className="spinner" /> Mengonfirmasi pembayaran…</p>}
      {info && <p className="bk-note">{info}</p>}

      {b.photo_url && ['paid', 'completed'].includes(b.status) && (
        <section className="bk-pay-card">
          <p><b>Hasil fotomu sudah siap.</b> Unduh dan simpan filenya di perangkatmu.</p>
          <a className="btn-primary bk-photo" href={b.photo_url} target="_blank" rel="noreferrer"><Images size={16} /> Lihat hasil foto</a>
        </section>
      )}

      <ReviewBox booking={b} onSaved={load} />

      {pending && (
        <section className="bk-pay-card">
          <p className="bk-timer">Selesaikan pembayaran dalam <b>{left}</b>. Setelah itu pesanan kedaluwarsa dan jadwal dilepas.</p>
          {PAYMENT_ENABLED
            ? <button className="btn-primary" onClick={() => pay('initial')} disabled={busy}>{busy ? 'Membuka pembayaran…' : `Bayar ${b.payment_scheme === 'dp' ? 'DP' : 'lunas'} ${rupiah(b.payment_scheme === 'dp' ? dp : total)}`}</button>
            : <p className="bk-muted">Pembayaran online belum diaktifkan di server ini. Hubungi admin studio sebelum waktu habis.</p>}
          {PAYMENT_ENABLED && payments.some((p) => p.status === 'pending') && (
            <button type="button" className="btn-secondary bk-check" onClick={checkStatus} disabled={syncing}>
              {syncing ? 'Mengecek…' : 'Sudah bayar? Cek status pembayaran'}
            </button>
          )}
        </section>
      )}

      {remaining > 0 && !b.cancel_requested_at && (
        <section className="bk-pay-card">
          <p><b>Sisa pelunasan {rupiah(remaining)}</b>{b.settlement_due_at && <> — bayar paling lambat <b>{dtf(b.settlement_due_at)}</b></>}.</p>
          {overdue && <p className="bk-error"><AlertTriangle size={14} /> Batas pelunasan terlewat. Hubungi admin agar pesananmu tidak dibatalkan.</p>}
          {PAYMENT_ENABLED && <button className="btn-primary" onClick={() => pay('settlement')} disabled={busy}>{busy ? 'Membuka pembayaran…' : `Lunasi sekarang ${rupiah(remaining)}`}</button>}
        </section>
      )}

      {b.cancel_requested_at && active && <p className="bk-note"><AlertTriangle size={14} /> Pembatalan diajukan pada {dtf(b.cancel_requested_at)}. Menunggu diproses admin.</p>}

      <dl className="bk-dl">
        <dt>Paket</dt><dd>{b.package?.name || 'Sesi foto'}{b.package?.duration_minutes ? ` · ${durationLabel(b.package.duration_minutes)}` : ''}</dd>
        <dt>Jadwal</dt><dd>{fmtDate(b.booking_date)}, {sessionTime(b)} WIB</dd>
        {b.location && (<><dt>Lokasi</dt><dd>{b.location}</dd></>)}
        {b.notes && (<><dt>Catatan</dt><dd>{b.notes}</dd></>)}
        <dt>Total</dt><dd>{rupiah(total)}</dd>
        <dt>Skema</dt><dd>{b.payment_scheme === 'dp' ? `DP 50% (${rupiah(dp)}), sisa ${rupiah(total - dp)} sebelum hari sesi` : 'Bayar lunas'}</dd>
      </dl>

      {payments.length > 0 && (
        <>
          <h2>Riwayat pembayaran</h2>
          <ul className="bk-pay">
            {payments.map((p) => (
              <li key={p.id}>
                <span>{p.payment_type === 'dp' ? 'DP' : p.payment_type === 'full' ? 'Lunas' : 'Pelunasan'}{p.method ? ` · ${METHOD[p.method] || p.method}` : ''}
                  {p.status === 'pending' && p.expires_at && <small> · bayar sebelum {dtf(p.expires_at)}</small>}
                  {p.refund_status !== 'none' && <small> · Refund: {REFUND_LABEL[p.refund_status]}{p.refund_amount > 0 ? ` ${rupiah(p.refund_amount)}` : ''}</small>}
                </span>
                <b>{rupiah(p.amount)}</b><em className={`is-${p.status}`}>{PAYMENT_STATUS_LABEL[p.status] || p.status}</em>
              </li>
            ))}
          </ul>
        </>
      )}

      {error && <p className="bk-error" role="alert">{error}</p>}
      <div className="bk-actions">
        {hasPaid && <Link className="btn-secondary" to={`/booking/${b.id}/invoice`}><FileText size={16} /> Invoice</Link>}
        {wa && <a className="btn-secondary" href={wa} target="_blank" rel="noreferrer"><MessageCircle size={16} /> Hubungi admin</a>}
        {pending && !hasPaid && <button className="btn-secondary" onClick={onCancelDirect} disabled={busy}>Batalkan pesanan</button>}
        {['confirmed', 'paid'].includes(b.status) && !b.cancel_requested_at && !isPastSession(b) && <button className="btn-secondary" onClick={() => setShowCancel(!showCancel)}>Ajukan pembatalan</button>}
      </div>

      {showCancel && (
        <section className="bk-pay-card">
          <p className="bk-muted">{daysLeft >= fullDays
            ? `Sesi masih ${daysLeft} hari lagi: sesuai kebijakan, pembayaranmu dapat direfund penuh.`
            : `Sesi kurang dari ${fullDays} hari lagi: sesuai kebijakan, DP/pembayaran tidak dikembalikan. Admin dapat meninjau kasus tertentu.`}</p>
          <label className="bk-field">Alasan pembatalan<textarea rows={3} value={reason} onChange={(e) => setReason(e.target.value)} /></label>
          <button className="btn-primary" onClick={onRequestCancel} disabled={busy}>Kirim pengajuan</button>
        </section>
      )}
    </main>
  );
}
