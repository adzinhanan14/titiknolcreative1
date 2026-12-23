import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Printer } from 'lucide-react';
import { fetchBooking, friendlyError, rupiah, sessionTime, fmtDate } from '../lib/api';
import { useSettings } from '../lib/useSettings';

export default function Invoice() {
  const { id } = useParams();
  const s = useSettings();
  const [b, setB] = useState(null);
  const [err, setErr] = useState('');
  useEffect(() => { fetchBooking(id).then(setB).catch((e) => setErr(friendlyError(e))); }, [id]);
  if (err) return <main className="bk"><p className="bk-error">{err}</p></main>;
  if (!b) return <main className="bk"><p className="bk-muted">Memuat invoice…</p></main>;

  const paid = (b.payments || []).filter((p) => p.status === 'paid');
  const refunded = (b.payments || []).filter((p) => p.status === 'refunded');
  const paidSum = paid.reduce((a, p) => a + Number(p.amount), 0);
  const total = Number(b.total_price);
  const label = { dp: 'DP 50%', full: 'Pembayaran lunas', settlement: 'Pelunasan' };
  const method = { cash: 'Tunai', transfer: 'Transfer bank' };
  const state = b.status === 'cancelled' ? 'DIBATALKAN' : paidSum >= total ? 'LUNAS' : paidSum > 0 ? 'DP DIBAYAR' : 'BELUM DIBAYAR';

  return (
    <main className="bk invoice">
      <div className="no-print inv-bar">
        <Link to={`/booking/${b.id}`} className="bk-back"><ArrowLeft size={16} /> Kembali</Link>
        <button className="btn-primary" onClick={() => window.print()}><Printer size={16} /> Cetak / Simpan PDF</button>
      </div>
      <div className="inv-sheet">
        <header className="inv-head">
          <div><h1>INVOICE</h1><p>{b.booking_code}</p></div>
          <div className="inv-studio"><b>{s.studio_name}</b><br />{s.studio_address}<br />{s.studio_email}</div>
        </header>
        <div className="inv-meta">
          <div><small>Ditagihkan kepada</small><b>{b.customer_name}</b><br />{b.customer_phone}</div>
          <div><small>Tanggal pesan</small><b>{new Date(b.created_at).toLocaleDateString('id-ID', { dateStyle: 'long', timeZone: 'Asia/Jakarta' })}</b></div>
          <div><small>Status</small><b className="inv-state">{state}</b></div>
        </div>
        <table className="inv-table">
          <thead><tr><th>Deskripsi</th><th className="r">Jumlah</th></tr></thead>
          <tbody>
            <tr><td>{b.package?.name || 'Sesi foto'} — {fmtDate(b.booking_date, { day: 'numeric', month: 'long', year: 'numeric' })}, {sessionTime(b)} WIB{b.location ? ` (${b.location})` : ''}</td><td className="r">{rupiah(total)}</td></tr>
          </tbody>
        </table>
        <h3>Pembayaran</h3>
        <table className="inv-table">
          <tbody>
            {paid.map((p) => <tr key={p.id}><td>{label[p.payment_type]} · {method[p.method] || p.method?.toUpperCase() || 'Midtrans'} · {p.paid_at ? new Date(p.paid_at).toLocaleDateString('id-ID', { dateStyle: 'medium', timeZone: 'Asia/Jakarta' }) : ''}<br /><small>Ref: {p.gateway_order_id}</small></td><td className="r">{rupiah(p.amount)}</td></tr>)}
            {refunded.map((p) => <tr key={p.id}><td>Refund · {label[p.payment_type]}</td><td className="r">-{rupiah(p.refund_amount)}</td></tr>)}
            {!paid.length && !refunded.length && <tr><td colSpan={2}>Belum ada pembayaran.</td></tr>}
          </tbody>
          <tfoot>
            <tr><td>Total dibayar</td><td className="r">{rupiah(paidSum)}</td></tr>
            {b.status !== 'cancelled' && <tr><td><b>Sisa tagihan</b></td><td className="r"><b>{rupiah(Math.max(0, total - paidSum))}</b></td></tr>}
          </tfoot>
        </table>
        <p className="inv-foot">Dokumen ini dibuat otomatis oleh sistem dan sah tanpa tanda tangan.</p>
      </div>
    </main>
  );
}
