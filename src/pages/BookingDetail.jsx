import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Loader2 } from 'lucide-react';
import { fetchBooking, cancelBooking, rupiah, hhmm, fmtDate, STATUS_LABEL, PAYMENT_ENABLED } from '../lib/api';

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

export default function BookingDetail() {
  const { id } = useParams();
  const [b, setB] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => fetchBooking(id).then(setB).catch((e) => setError(e.message)), [id]);
  useEffect(() => { load(); }, [load]);

  const pending = b?.status === 'pending';
  const left = useCountdown(b?.payment_deadline, pending, load);
  const paid = (b?.payments || []).some((p) => p.status === 'paid');
  const canCancel = b && ['pending', 'confirmed', 'paid'].includes(b.status) && !paid;

  const onCancel = async () => {
    if (!window.confirm('Batalkan pesanan ini? Jadwal akan dilepas.')) return;
    setBusy(true); setError('');
    try { await cancelBooking(b.id); await load(); } catch (e) { setError(e.message); } finally { setBusy(false); }
  };

  if (!b && !error) return <div className="loading-screen"><Loader2 size={32} className="spinner" /><p>Memuat pesanan...</p></div>;
  if (!b) return <main className="bk"><Link to="/dashboard" className="bk-back"><ArrowLeft size={16} /> Dashboard</Link><p className="bk-error" role="alert">{error}</p></main>;

  const dp = Number(b.dp_amount);
  return (
    <main className="bk">
      <Link to="/dashboard" className="bk-back"><ArrowLeft size={16} /> Kembali ke dashboard</Link>
      <h1>Pesanan {b.booking_code}</h1>
      <p><span className={`status-badge status-${b.status}`}>{STATUS_LABEL[b.status] || b.status}</span></p>

      {pending && (
        <p className="bk-timer">Selesaikan pembayaran dalam <b>{left}</b>. Setelah itu pesanan kedaluwarsa dan jadwal dilepas.</p>
      )}

      <dl className="bk-dl">
        <dt>Paket</dt><dd>{b.package?.name}</dd>
        <dt>Jadwal</dt><dd>{fmtDate(b.booking_date)}, {hhmm(b.start_time)}</dd>
        {b.location && (<><dt>Lokasi</dt><dd>{b.location}</dd></>)}
        {b.notes && (<><dt>Catatan</dt><dd>{b.notes}</dd></>)}
        <dt>Total</dt><dd>{rupiah(b.total_price)}</dd>
        <dt>Skema</dt><dd>{b.payment_scheme === 'dp' ? `DP 50% (${rupiah(dp)}), sisa ${rupiah(b.total_price - dp)} sebelum hari sesi` : 'Bayar lunas'}</dd>
      </dl>

      {(b.payments || []).length > 0 && (
        <>
          <h2>Riwayat pembayaran</h2>
          <ul className="bk-pay">
            {b.payments.map((p) => (
              <li key={p.id}><span>{p.payment_type === 'dp' ? 'DP' : p.payment_type === 'full' ? 'Lunas' : 'Pelunasan'}{p.method ? ` · ${p.method.toUpperCase()}` : ''}</span><b>{rupiah(p.amount)}</b><em>{p.status}</em></li>
            ))}
          </ul>
        </>
      )}

      {pending && !PAYMENT_ENABLED && (
        <p className="bk-muted">Pembayaran online belum diaktifkan. Hubungi admin studio untuk menyelesaikan pembayaran sebelum waktu habis.</p>
      )}
      {error && <p className="bk-error" role="alert">{error}</p>}
      <div className="bk-actions">
        {canCancel && <button className="btn-secondary" onClick={onCancel} disabled={busy}>{busy ? 'Memproses...' : 'Batalkan pesanan'}</button>}
        {paid && !['completed', 'cancelled', 'expired'].includes(b.status) && <p className="bk-muted">Pesanan sudah dibayar. Untuk pembatalan dan refund, hubungi admin.</p>}
      </div>
    </main>
  );
}
