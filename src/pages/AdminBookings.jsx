import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Loader2, X, MessageCircle } from 'lucide-react';
import {
  fetchAdminBookings, fetchOpenSlots, updateBookingStatus, rescheduleBooking, adminCancelBooking, processRefund,
  markRefundManualDone, rupiah, fmtDate, hhmm, waLink, waPhone, STATUS_LABEL, PAYMENT_STATUS_LABEL, REFUND_LABEL,
  subscribeToTables,
} from '../lib/api';

const dtf = (iso) => new Date(iso).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Jakarta' });

export default function AdminBookings() {
  const [params] = useSearchParams();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [onlyTodo, setOnlyTodo] = useState(params.get('filter') === 'aksi');
  const [sel, setSel] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const d = await fetchAdminBookings({ status: status || undefined, search: search.trim() || undefined });
      setRows(d);
      setSel((cur) => (cur ? d.find((x) => x.id === cur.id) || null : null));
    } catch (e) { setError(e.message); } finally { setLoading(false); }
  }, [status, search]);
  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t); }, [load]);
  useEffect(() => {
    let timer;
    const unsubscribe = subscribeToTables(
      ['bookings', 'payments', 'schedule_slots'],
      () => { clearTimeout(timer); timer = setTimeout(() => { void load(); }, 150); },
      { channelName: 'admin-bookings-operations' },
    );
    return () => { clearTimeout(timer); unsubscribe(); };
  }, [load]);

  const needsAction = (b) => (b.cancel_requested_at && ['confirmed', 'paid'].includes(b.status)) || (b.payments || []).some((p) => ['requested', 'manual_needed'].includes(p.refund_status));
  const shown = onlyTodo ? rows.filter(needsAction) : rows;

  return (
    <div className="adm">
      <div className="adm-bar">
        <input className="adm-input" type="search" placeholder="Cari kode, nama, atau telepon…" value={search} onChange={(e) => setSearch(e.target.value)} />
        <select className="adm-input" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">Semua status</option>
          {Object.entries(STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <label className="adm-check"><input type="checkbox" checked={onlyTodo} onChange={(e) => setOnlyTodo(e.target.checked)} /> Perlu tindakan</label>
      </div>
      {error && <p className="bk-error" role="alert">{error}</p>}
      {loading && !rows.length ? <div className="loading-screen"><Loader2 size={28} className="spinner" /></div> : (
        <div className="adm-scroll"><table className="adm-table">
          <thead><tr><th>Kode</th><th>Pelanggan</th><th>Paket</th><th>Jadwal</th><th>Status</th><th className="r">Total</th></tr></thead>
          <tbody>
            {shown.map((b) => (
              <tr key={b.id} onClick={() => setSel(b)} className={needsAction(b) ? 'flag' : ''}>
                <td><b>{b.booking_code}</b></td><td>{b.customer_name}<small>{b.customer_phone}</small></td><td>{b.package?.name}</td>
                <td>{fmtDate(b.booking_date, { day: 'numeric', month: 'short', year: 'numeric' })}<small>{hhmm(b.start_time)} WIB</small></td>
                <td><span className={`status-badge status-${b.status}`}>{STATUS_LABEL[b.status] || b.status}</span>{b.cancel_requested_at && ['confirmed', 'paid'].includes(b.status) && <small className="warn">Minta batal</small>}</td>
                <td className="r">{rupiah(b.total_price)}</td>
              </tr>
            ))}
            {!shown.length && <tr><td colSpan={6} className="empty">Tidak ada pesanan.</td></tr>}
          </tbody>
        </table></div>
      )}
      {sel && <Detail b={sel} onClose={() => setSel(null)} reload={load} />}
    </div>
  );
}

function Detail({ b, onClose, reload }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [slots, setSlots] = useState(null);
  const [slotId, setSlotId] = useState('');
  const [reason, setReason] = useState(b.cancel_reason || '');
  const [pct, setPct] = useState('auto');
  const [showCancel, setShowCancel] = useState(false);
  const live = ['pending', 'confirmed', 'paid'].includes(b.status);
  const payments = b.payments || [];

  const run = async (fn, ok) => {
    setBusy(true); setErr(''); setMsg('');
    try { const r = await fn(); setMsg(typeof ok === 'function' ? ok(r) : ok); await reload(); } catch (e) { setErr(e.message); } finally { setBusy(false); }
  };
  const openSlots = async () => { try { setSlots(await fetchOpenSlots(90)); } catch (e) { setErr(e.message); } };
  const wa = waLink(waPhone(b.customer_phone), `Halo ${b.customer_name}, terkait pesanan ${b.booking_code} di Titiknol Creative…`);

  return (
    <div className="adm-modal" role="dialog" aria-label={`Pesanan ${b.booking_code}`} onClick={onClose}>
      <div className="adm-panel" onClick={(e) => e.stopPropagation()}>
        <button className="adm-x" onClick={onClose} aria-label="Tutup"><X size={18} /></button>
        <h2>{b.booking_code} <span className={`status-badge status-${b.status}`}>{STATUS_LABEL[b.status]}</span></h2>
        <dl className="bk-dl">
          <dt>Pelanggan</dt><dd>{b.customer_name} · {b.customer?.email}</dd>
          <dt>Telepon</dt><dd>{b.customer_phone} <a className="adm-link" href={wa} target="_blank" rel="noreferrer"><MessageCircle size={13} /> WhatsApp</a></dd>
          <dt>Paket</dt><dd>{b.package?.name} — {rupiah(b.total_price)} ({b.payment_scheme === 'dp' ? 'DP 50%' : 'lunas'})</dd>
          <dt>Jadwal</dt><dd>{fmtDate(b.booking_date)}, {hhmm(b.start_time)} WIB</dd>
          {b.location && <><dt>Lokasi</dt><dd>{b.location}</dd></>}
          {b.notes && <><dt>Catatan</dt><dd>{b.notes}</dd></>}
          {b.settlement_due_at && b.status === 'confirmed' && <><dt>Lunasi sebelum</dt><dd>{dtf(b.settlement_due_at)}</dd></>}
          {b.cancel_requested_at && <><dt>Minta batal</dt><dd>{dtf(b.cancel_requested_at)}{b.cancel_reason ? ` — ${b.cancel_reason}` : ''}</dd></>}
        </dl>

        <h3>Pembayaran</h3>
        <ul className="bk-pay">
          {payments.map((p) => (
            <li key={p.id}>
              <span>{p.payment_type} · {p.method || '-'}{p.needs_review && <small className="warn"> · perlu ditinjau (masuk setelah pesanan gugur)</small>}
                {p.refund_status !== 'none' && <small> · Refund {REFUND_LABEL[p.refund_status]} {rupiah(p.refund_amount)}{p.refund_note ? ` (${p.refund_note})` : ''}</small>}</span>
              <b>{rupiah(p.amount)}</b><em>{PAYMENT_STATUS_LABEL[p.status] || p.status}</em>
              {['requested', 'manual_needed'].includes(p.refund_status) && p.status === 'paid' && (
                <button className="btn-secondary small" disabled={busy} onClick={() => window.confirm(`Tandai refund ${rupiah(p.refund_amount)} sudah ditransfer manual?`) && run(() => markRefundManualDone(p.id), 'Refund ditandai selesai. Pelanggan dikabari lewat email.')}>Tandai sudah direfund manual</button>
              )}
            </li>
          ))}
          {!payments.length && <li className="bk-muted">Belum ada transaksi.</li>}
        </ul>
        {payments.some((p) => p.refund_status === 'requested' && p.status === 'paid') && (
          <button className="btn-primary" disabled={busy} onClick={() => run(() => processRefund(b.id), (r) => r.results?.every((x) => x.ok) ? 'Refund diproses via Midtrans.' : 'Sebagian metode tidak mendukung refund API → ditandai perlu transfer manual.')}>Proses refund via Midtrans</button>
        )}

        {msg && <p className="bk-note">{msg}</p>}
        {err && <p className="bk-error" role="alert">{err}</p>}

        {live && (
          <div className="adm-actions">
            {b.status === 'paid' && <button className="btn-primary" disabled={busy} onClick={() => run(() => updateBookingStatus(b.id, 'completed'), 'Pesanan ditandai selesai.')}>Tandai selesai</button>}
            {b.status === 'confirmed' && <span className="bk-muted">Belum bisa diselesaikan: menunggu pelunasan.</span>}
            <button className="btn-secondary" onClick={openSlots}>Ubah jadwal</button>
            <button className="btn-secondary danger" onClick={() => setShowCancel(!showCancel)}>Batalkan & refund</button>
          </div>
        )}

        {slots && (
          <div className="adm-sub">
            <select className="adm-input" value={slotId} onChange={(e) => setSlotId(e.target.value)}>
              <option value="">Pilih slot kosong…</option>
              {slots.map((s) => <option key={s.id} value={s.id}>{fmtDate(s.slot_date, { weekday: 'short', day: 'numeric', month: 'short' })} · {hhmm(s.start_time)}–{hhmm(s.end_time)}</option>)}
            </select>
            <button className="btn-primary" disabled={!slotId || busy} onClick={() => run(() => rescheduleBooking(b.id, slotId), 'Jadwal dipindah. Pelanggan dikabari lewat email.')}>Pindahkan</button>
          </div>
        )}

        {showCancel && (
          <div className="adm-sub col">
            <label className="bk-field">Alasan<textarea rows={2} value={reason} onChange={(e) => setReason(e.target.value)} /></label>
            <label className="bk-field">Refund
              <select className="adm-input" value={pct} onChange={(e) => setPct(e.target.value)}>
                <option value="auto">Ikuti kebijakan (otomatis dari jarak hari ke sesi)</option>
                <option value="100">Refund 100%</option><option value="50">Refund 50%</option><option value="0">Tanpa refund</option>
              </select>
            </label>
            <button className="btn-primary danger" disabled={busy} onClick={() => window.confirm('Batalkan pesanan ini? Jadwal akan dilepas.') && run(() => adminCancelBooking(b.id, reason, pct === 'auto' ? null : Number(pct)), (r) => `Dibatalkan. Refund ${r.refund_percent}% = ${rupiah(r.refund_total)}.${r.refund_total > 0 ? ' Lanjutkan dengan "Proses refund".' : ''}`)}>Konfirmasi pembatalan</button>
          </div>
        )}
      </div>
    </div>
  );
}
