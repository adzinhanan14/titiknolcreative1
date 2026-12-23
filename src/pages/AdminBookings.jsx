import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import StartTime from '../components/StartTime';
import CrewPicker from '../components/CrewPicker';
import PhotoLink from '../components/PhotoLink';
import ManualBooking from '../components/ManualBooking';
import {
  Loader2, X, MessageCircle, Search, ChevronRight, CalendarDays, Clock, Package, MapPin, Mail, Phone,
  StickyNote, AlertTriangle, CheckCircle2, CalendarClock, Ban, Receipt, Inbox, Plus, Banknote,
} from 'lucide-react';
import {
  fetchAdminBookings, fetchOpenSlots, updateBookingStatus, rescheduleBooking, adminCancelBooking, processRefund,
  markRefundManualDone, rupiah, fmtDate, hhmm, waLink, waPhone, todayJakarta, STATUS_LABEL, PAYMENT_STATUS_LABEL, REFUND_LABEL,
  subscribeToTables, startOptions, fitStart, sessionTime, durationLabel, needsCrew, needsPhotos, recordManualPayment, friendlyError,
} from '../lib/api';

const dtf = (iso) => new Date(iso).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Jakarta' });
const PAY_TYPE = { full: 'Bayar penuh', dp: 'DP 50%', settlement: 'Pelunasan' };
const PAY_METHOD = { va: 'Virtual Account', qris: 'QRIS', ewallet: 'E-wallet', gopay: 'GoPay', shopeepay: 'ShopeePay', bank_transfer: 'Transfer bank', cash: 'Tunai', transfer: 'Transfer bank' };

const paidOf = (b) => (b.payments || []).filter((p) => p.status === 'paid').reduce((s, p) => s + Number(p.amount || 0), 0);
const hasRefund = (b) => (b.payments || []).some((p) => ['requested', 'manual_needed'].includes(p.refund_status));
const isOverdue = (b) => b.status === 'confirmed' && b.settlement_due_at && new Date(b.settlement_due_at) < new Date();
const isUnfinished = (b) => b.status === 'paid' && b.booking_date < todayJakarta();
const askedCancel = (b) => b.cancel_requested_at && ['confirmed', 'paid'].includes(b.status);
const needsAction = (b) => Boolean(askedCancel(b) || hasRefund(b) || isOverdue(b) || isUnfinished(b));
const daysUntil = (date) => Math.round((new Date(date + 'T00:00:00') - new Date(todayJakarta() + 'T00:00:00')) / 864e5);
const isManual = (b) => !b.customer_id; // dicatat admin, tanpa akun pelanggan
// Pesanan manual tidak mendapat notifikasi otomatis: admin mengirim rincian ini lewat WhatsApp.
const summaryText = (b) => {
  const paid = paidOf(b), left = Number(b.total_price || 0) - paid;
  return [
    `Halo ${b.customer_name}, berikut rincian pesananmu di Titiknol Creative:`,
    `Kode: ${b.booking_code}`,
    `Paket: ${b.package?.name || '-'}`,
    `Jadwal: ${fmtDate(b.booking_date)}, ${sessionTime(b)} WIB`,
    `Lokasi: ${b.location || '-'}`,
    `Total: ${rupiah(b.total_price)}`,
    `Sudah dibayar: ${rupiah(paid)}`,
    left > 0 && `Sisa: ${rupiah(left)}`,
  ].filter(Boolean).join('\n');
};
const whenLabel = (b) => {
  const d = daysUntil(b.booking_date);
  if (['cancelled', 'expired'].includes(b.status)) return { text: d >= 0 ? 'tidak jadi' : 'lewat', cls: 'past' };
  if (d === 0) return { text: 'Hari ini', cls: 'soon' };
  if (d === 1) return { text: 'Besok', cls: 'soon' };
  if (d > 1) return { text: `${d} hari lagi`, cls: d <= 7 ? 'soon' : '' };
  return { text: `${-d} hari lalu`, cls: 'past' };
};

const FILTERS = [
  ['', 'Semua'],
  ['todo', 'Perlu tindakan'],
  ['nocrew', 'Belum ada tim'],
  ['nophoto', 'Foto belum dikirim'],
  ['pending', 'Menunggu bayar'],
  ['confirmed', 'DP'],
  ['paid', 'Lunas'],
  ['completed', 'Selesai'],
  ['cancelled', 'Dibatalkan'],
  ['expired', 'Kedaluwarsa'],
];

export default function AdminBookings() {
  const [params] = useSearchParams();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState(params.get('q') || '');
  const [filter, setFilter] = useState(params.get('filter') === 'aksi' ? 'todo' : '');
  const [sort, setSort] = useState('upcoming');
  const [sel, setSel] = useState(null);
  const [adding, setAdding] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const d = await fetchAdminBookings({ search: search.trim() || undefined });
      setRows(d);
      setSel((cur) => (cur ? d.find((x) => x.id === cur.id) || null : null));
    } catch (e) { setError(e.message); } finally { setLoading(false); }
  }, [search]);
  // Pesanan baru langsung dibuka supaya tim dan rinciannya bisa dilanjutkan.
  const created = async (b) => {
    setAdding(false); setSearch(''); setFilter('');
    try {
      const d = await fetchAdminBookings();
      setRows(d);
      setSel(d.find((x) => x.id === b.id) || null);
    } catch (e) { setError(friendlyError(e)); }
  };
  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t); }, [load]);
  useEffect(() => {
    let timer;
    const unsubscribe = subscribeToTables(
      ['bookings', 'payments', 'schedule_slots', 'booking_crew'],
      () => { clearTimeout(timer); timer = setTimeout(() => { void load(); }, 150); },
      { channelName: 'admin-bookings-operations' },
    );
    return () => { clearTimeout(timer); unsubscribe(); };
  }, [load]);

  const counts = useMemo(() => {
    const c = { '': rows.length, todo: 0, nocrew: 0, nophoto: 0 };
    for (const b of rows) {
      c[b.status] = (c[b.status] || 0) + 1;
      if (needsAction(b)) c.todo += 1;
      if (needsCrew(b)) c.nocrew += 1;
      if (needsPhotos(b)) c.nophoto += 1;
    }
    return c;
  }, [rows]);

  const summary = useMemo(() => {
    const active = rows.filter((b) => ['confirmed', 'paid', 'completed'].includes(b.status));
    const value = active.reduce((s, b) => s + Number(b.total_price || 0), 0);
    const received = rows.reduce((s, b) => s + paidOf(b), 0);
    const upcoming = rows.filter((b) => ['pending', 'confirmed', 'paid'].includes(b.status) && daysUntil(b.booking_date) >= 0);
    const next = [...upcoming].sort((a, b) => (a.booking_date + a.start_time).localeCompare(b.booking_date + b.start_time))[0];
    const week = upcoming.filter((b) => daysUntil(b.booking_date) <= 7).length;
    return { value, received, upcoming: upcoming.length, week, next };
  }, [rows]);

  const shown = useMemo(() => {
    const list = rows.filter((b) => (filter === 'todo' ? needsAction(b) : filter === 'nocrew' ? needsCrew(b) : filter === 'nophoto' ? needsPhotos(b) : !filter || b.status === filter));
    const key = (b) => b.booking_date + (b.start_time || '');
    if (sort === 'upcoming') {
      const today = todayJakarta();
      return list.sort((a, b) => {
        const fa = a.booking_date >= today, fb = b.booking_date >= today;
        if (fa !== fb) return fa ? -1 : 1;
        return fa ? key(a).localeCompare(key(b)) : key(b).localeCompare(key(a));
      });
    }
    return list.sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
  }, [rows, filter, sort]);

  return (
    <div className="adm bko">
      <div className="bko-head crew-head">
        <div>
          <h2>Pesanan</h2>
          <p className="sch-sub">Klik pesanan untuk melihat detail, pembayaran, dan aksi.</p>
        </div>
        <button className="btn-primary" onClick={() => setAdding(true)}><Plus size={16} /> Tambah pesanan</button>
      </div>

      {/* Ringkasan */}
      <div className="sch-stats">
        <div className="sch-stat total">
          <span className="sch-stat-label"><i />Total pesanan</span>
          <b>{rows.length}</b>
          <small>{counts.cancelled || 0} dibatalkan · {counts.expired || 0} kedaluwarsa</small>
        </div>
        <div className="sch-stat held">
          <span className="sch-stat-label"><i />Akan datang</span>
          <b>{summary.upcoming}</b>
          <small>{summary.week} sesi dalam 7 hari</small>
        </div>
        <div className="sch-stat available">
          <span className="sch-stat-label"><i />Nilai pesanan</span>
          <b className="money">{rupiah(summary.value)}</b>
          <small>DP, lunas & selesai</small>
        </div>
        <div className="sch-stat booked">
          <span className="sch-stat-label"><i />Uang masuk</span>
          <b className="money">{rupiah(summary.received)}</b>
          <small>Transaksi berhasil</small>
        </div>
        <div className={`sch-stat ${counts.todo ? 'fill' : 'closed'}`}>
          <span className="sch-stat-label"><i />Perlu tindakan</span>
          <b>{counts.todo}</b>
          <small>{counts.todo ? 'Batal, refund, pelunasan, sesi lewat' : 'Tidak ada yang tertunda'}</small>
        </div>
      </div>

      {summary.next && (
        <button type="button" className="bko-next" onClick={() => setSel(summary.next)}>
          <CalendarClock size={18} />
          <span>
            <small>Sesi berikutnya · {whenLabel(summary.next).text}</small>
            <b>{summary.next.customer_name} — {summary.next.package?.name}</b>
          </span>
          <span className="bko-next-when">{fmtDate(summary.next.booking_date, { weekday: 'short', day: 'numeric', month: 'short' })}, {hhmm(summary.next.start_time)} WIB</span>
          <ChevronRight size={16} />
        </button>
      )}

      {/* Filter */}
      <div className="bko-toolbar">
        <div className="bko-chips" role="tablist" aria-label="Filter status">
          {FILTERS.filter(([k]) => k === '' || k === 'todo' || k === filter || counts[k]).map(([k, label]) => (
            <button
              key={k || 'all'}
              role="tab"
              aria-selected={filter === k}
              className={`bko-chip ${filter === k ? 'on' : ''} ${k === 'todo' && counts.todo ? 'alert' : ''}`}
              onClick={() => setFilter(k)}
            >
              {label}<span>{counts[k] || 0}</span>
            </button>
          ))}
        </div>
        <div className="bko-tools">
          <label className="bko-search">
            <Search size={15} />
            <input type="search" placeholder="Cari kode, nama, atau telepon…" value={search} onChange={(e) => setSearch(e.target.value)} />
          </label>
          <select className="adm-input" value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Urutkan">
            <option value="upcoming">Jadwal terdekat</option>
            <option value="newest">Dipesan terbaru</option>
          </select>
        </div>
      </div>

      {error && <p className="bk-error" role="alert">{error}</p>}

      {loading && !rows.length ? <div className="loading-screen"><Loader2 size={28} className="spinner" /></div> : !shown.length ? (
        <div className="sch-empty">
          <Inbox size={28} />
          <p>{search ? `Tidak ada pesanan yang cocok dengan "${search}".` : 'Tidak ada pesanan di filter ini.'}</p>
        </div>
      ) : (
        <>
          {/* Tabel (desktop) */}
          <div className="adm-scroll bko-table-wrap"><table className="adm-table bko-table">
            <thead><tr><th>Pesanan</th><th>Pelanggan</th><th>Jadwal sesi</th><th>Pembayaran</th><th>Status</th><th aria-label="Buka" /></tr></thead>
            <tbody>
              {shown.map((b) => {
                const paid = paidOf(b);
                const total = Number(b.total_price || 0);
                const pct = total ? Math.min(100, Math.round((paid / total) * 100)) : 0;
                const when = whenLabel(b);
                return (
                  <tr key={b.id} onClick={() => setSel(b)} className={needsAction(b) ? 'flag' : ''}>
                    <td>
                      <b className="bko-code">{b.booking_code}</b>
                      <small>{b.package?.name || '-'} · {b.payment_scheme === 'dp' ? 'DP 50%' : 'Bayar penuh'}{isManual(b) ? ' · Manual' : ''}</small>
                    </td>
                    <td>{b.customer_name}<small>{b.customer_phone}</small></td>
                    <td>
                      {fmtDate(b.booking_date, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}
                      <small>{sessionTime(b)} WIB · <span className={`bko-when ${when.cls}`}>{when.text}</span></small>
                      {b.crew?.length ? <small>Tim: {b.crew.map((c) => c.name).join(', ')}</small> : needsCrew(b) && <small className="warn">Belum ada tim</small>}
                    </td>
                    <td className="bko-pay-cell">
                      <span className="bko-money">{rupiah(paid)} <em>/ {rupiah(total)}</em></span>
                      <span className={`bko-meter ${pct >= 100 ? 'full' : ''}`}><span style={{ width: `${pct}%` }} /></span>
                    </td>
                    <td>
                      <span className={`status-badge status-${b.status}`}>{STATUS_LABEL[b.status] || b.status}</span>
                      {needsAction(b) && <small className="warn"><AlertTriangle size={11} /> Perlu tindakan</small>}
                      {needsPhotos(b) && <small className="warn">Foto belum dikirim</small>}
                    </td>
                    <td className="bko-go"><ChevronRight size={16} /></td>
                  </tr>
                );
              })}
            </tbody>
          </table></div>

          {/* Kartu (HP) */}
          <ul className="bko-cards">
            {shown.map((b) => {
              const when = whenLabel(b);
              return (
                <li key={b.id}>
                  <button type="button" className={needsAction(b) ? 'flag' : ''} onClick={() => setSel(b)}>
                    <div className="bko-card-top">
                      <b className="bko-code">{b.booking_code}</b>
                      <span className={`status-badge status-${b.status}`}>{STATUS_LABEL[b.status] || b.status}</span>
                    </div>
                    <div className="bko-card-name">{b.customer_name} <small>· {b.package?.name || '-'}</small></div>
                    <div className="bko-card-meta">
                      <span><CalendarDays size={13} />{fmtDate(b.booking_date, { day: 'numeric', month: 'short' })}, {hhmm(b.start_time)}</span>
                      <span className={`bko-when ${when.cls}`}>{when.text}</span>
                      <b>{rupiah(b.total_price)}</b>
                    </div>
                    {b.crew?.length ? <div className="bko-card-crew">Tim: {b.crew.map((c) => c.name).join(', ')}</div> : needsCrew(b) && <div className="bko-card-crew warn">Belum ada tim</div>}
                    {needsPhotos(b) && <div className="bko-card-crew warn">Foto belum dikirim</div>}
                  </button>
                </li>
              );
            })}
          </ul>
          <p className="bko-count">Menampilkan {shown.length} dari {rows.length} pesanan</p>
        </>
      )}
      {adding && <ManualBooking onClose={() => setAdding(false)} onCreated={created} />}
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
  const [time, setTime] = useState('');
  const [reason, setReason] = useState(b.cancel_reason || '');
  const [pct, setPct] = useState('auto');
  const [showCancel, setShowCancel] = useState(false);
  const [payKind, setPayKind] = useState('dp');
  const [payMethod, setPayMethod] = useState('cash');
  const live = ['pending', 'confirmed', 'paid'].includes(b.status);
  const payments = b.payments || [];
  const paid = paidOf(b);
  const total = Number(b.total_price || 0);
  const remaining = Math.max(0, total - paid);
  const when = whenLabel(b);

  const run = async (fn, ok) => {
    setBusy(true); setErr(''); setMsg('');
    try { const r = await fn(); setMsg(typeof ok === 'function' ? ok(r) : ok); await reload(); } catch (e) { setErr(e.message); } finally { setBusy(false); }
  };
  const openSlots = async () => {
    if (slots) { setSlots(null); return; }
    try { setSlots(await fetchOpenSlots(90)); } catch (e) { setErr(e.message); }
  };
  const newDate = slots?.find((s) => s.id === slotId)?.slot_date;
  const fit = slots && fitStart(slots, newDate, time, b.package?.duration_minutes);
  const manual = isManual(b);
  const told = manual ? 'Kabari pelanggan lewat tombol "Kirim rincian".' : 'Pelanggan dikabari lewat email.';
  const wa = waLink(waPhone(b.customer_phone), manual ? summaryText(b) : `Halo ${b.customer_name}, terkait pesanan ${b.booking_code} di Titiknol Creative…`);
  const kind = b.status === 'confirmed' ? 'settlement' : payKind;
  const due = kind === 'dp' ? Number(b.dp_amount) : remaining;

  return (
    <div className="adm-modal" role="dialog" aria-label={`Pesanan ${b.booking_code}`} onClick={onClose}>
      <div className="adm-panel bko-panel" onClick={(e) => e.stopPropagation()}>
        <button className="adm-x" onClick={onClose} aria-label="Tutup"><X size={18} /></button>
        <p className="sch-panel-kicker">Detail pesanan</p>
        <h2>{b.booking_code} <span className={`status-badge status-${b.status}`}>{STATUS_LABEL[b.status]}</span></h2>
        <p className="sch-sub">{manual ? 'Dicatat admin' : 'Dipesan'} {dtf(b.created_at)}</p>

        {needsAction(b) && (
          <div className="bko-alert"><AlertTriangle size={16} />
            <span>{askedCancel(b) ? `Pelanggan minta batal pada ${dtf(b.cancel_requested_at)}${b.cancel_reason ? ` — "${b.cancel_reason}"` : ''}.` : hasRefund(b) ? 'Ada refund yang perlu diproses.' : isOverdue(b) ? 'Batas pelunasan sudah lewat. Hubungi pelanggan atau batalkan.' : 'Sesi sudah lewat. Tandai selesai bila sudah berlangsung.'}</span>
          </div>
        )}

        {/* Ringkasan cepat */}
        <div className="bko-facts">
          <div><span><CalendarDays size={13} /> Jadwal</span><b>{fmtDate(b.booking_date, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}</b><small>{sessionTime(b)} WIB · <span className={`bko-when ${when.cls}`}>{when.text}</span></small></div>
          <div><span><Package size={13} /> Paket</span><b>{b.package?.name || '-'}</b><small>{b.package?.duration_minutes ? `${durationLabel(b.package.duration_minutes)} · ` : ''}{b.payment_scheme === 'dp' ? 'Skema DP 50%' : 'Bayar penuh'}</small></div>
          <div><span><Receipt size={13} /> Total</span><b>{rupiah(total)}</b><small>Dibayar {rupiah(paid)}</small></div>
          <div><span><Clock size={13} /> Sisa tagihan</span><b className={remaining ? 'warn' : 'ok'}>{remaining ? rupiah(remaining) : 'Lunas'}</b>
            <small>{b.settlement_due_at && b.status === 'confirmed' ? `Lunasi sebelum ${dtf(b.settlement_due_at)}` : b.payment_deadline && b.status === 'pending' ? `Bayar sebelum ${dtf(b.payment_deadline)}` : '\u00a0'}</small></div>
        </div>

        <h3>Pelanggan</h3>
        <div className="bko-box">
          <b className="bko-box-title">{b.customer_name}</b>
          <ul className="bko-contact">
            {b.customer?.email && <li><Mail size={13} />{b.customer.email}</li>}
            {b.customer_phone && <li><Phone size={13} />{b.customer_phone}</li>}
            {b.location && <li><MapPin size={13} />{b.location}</li>}
            {b.notes && <li><StickyNote size={13} />{b.notes}</li>}
          </ul>
          {b.customer_phone && (
            <a className="btn-secondary small" href={wa} target="_blank" rel="noreferrer"><MessageCircle size={14} /> {manual ? 'Kirim rincian' : 'Chat WhatsApp'}</a>
          )}
        </div>

        <h3>Tim yang bertugas</h3>
        <div className="bko-box"><CrewPicker key={b.id} booking={b} onSaved={reload} /></div>

        {['paid', 'completed'].includes(b.status) && (
          <>
            <h3>Hasil foto</h3>
            <div className="bko-box"><PhotoLink key={b.id} booking={b} onSaved={reload} /></div>
          </>
        )}

        <h3>Pembayaran</h3>
        <ul className="bko-payments">
          {payments.map((p) => (
            <li key={p.id}>
              <div className="bko-pay-top">
                <span><b>{PAY_TYPE[p.payment_type] || p.payment_type}</b> · {PAY_METHOD[p.method] || p.method || '-'}</span>
                <b>{rupiah(p.amount)}</b>
              </div>
              <div className="bko-pay-meta">
                <span className={`status-badge status-${p.status === 'paid' ? 'paid' : p.status === 'pending' ? 'pending' : 'cancelled'}`}>{PAYMENT_STATUS_LABEL[p.status] || p.status}</span>
                {p.paid_at && <small>{dtf(p.paid_at)}</small>}
              </div>
              {p.needs_review && <small className="warn">Perlu ditinjau (masuk setelah pesanan gugur)</small>}
              {p.refund_status && p.refund_status !== 'none' && (
                <small className="bko-refund">Refund {REFUND_LABEL[p.refund_status]} · {rupiah(p.refund_amount)}{p.refund_note ? ` (${p.refund_note})` : ''}</small>
              )}
              {['requested', 'manual_needed'].includes(p.refund_status) && p.status === 'paid' && (
                <button className="btn-secondary small" disabled={busy} onClick={() => window.confirm(`Tandai refund ${rupiah(p.refund_amount)} sudah ditransfer manual?`) && run(() => markRefundManualDone(p.id), `Refund ditandai selesai. ${told}`)}>Tandai sudah direfund manual</button>
              )}
            </li>
          ))}
          {!payments.length && <li className="bk-muted">Belum ada transaksi.</li>}
        </ul>
        {payments.some((p) => p.refund_status === 'requested' && p.status === 'paid') && (
          <button className="btn-primary" disabled={busy} onClick={() => run(() => processRefund(b.id), (r) => r.results?.every((x) => x.ok) ? 'Refund diproses via Midtrans.' : 'Sebagian metode tidak mendukung refund API → ditandai perlu transfer manual.')}>Proses refund via Midtrans</button>
        )}

        {['pending', 'confirmed'].includes(b.status) && (
          <div className="adm-sub">
            {b.status === 'pending' && (
              <select className="adm-input" aria-label="Jenis pembayaran" value={payKind} onChange={(e) => setPayKind(e.target.value)}>
                <option value="dp">DP 50%</option><option value="full">Lunas</option>
              </select>
            )}
            <select className="adm-input" aria-label="Diterima lewat" value={payMethod} onChange={(e) => setPayMethod(e.target.value)}>
              <option value="cash">Tunai</option><option value="transfer">Transfer bank</option>
            </select>
            <button className="btn-secondary" disabled={busy} onClick={() => window.confirm(`Catat ${PAY_TYPE[kind].toLowerCase().replace('dp', 'DP')} ${rupiah(due)} (${PAY_METHOD[payMethod].toLowerCase()}) sudah diterima untuk ${b.booking_code}?`) && run(() => recordManualPayment(b.id, kind, payMethod), `Pembayaran ${rupiah(due)} dicatat. ${told}`)}><Banknote size={16} /> Catat {kind === 'settlement' ? 'pelunasan' : 'pembayaran'} {rupiah(due)}</button>
          </div>
        )}

        {msg && <p className="bk-note">{msg}</p>}
        {err && <p className="bk-error" role="alert">{err}</p>}

        {live && (
          <>
            <h3>Aksi</h3>
            <div className="adm-actions">
              {b.status === 'paid' && <button className="btn-primary" disabled={busy} onClick={() => run(() => updateBookingStatus(b.id, 'completed'), 'Pesanan ditandai selesai.')}><CheckCircle2 size={16} /> Tandai selesai</button>}
              <button className={`btn-secondary ${slots ? 'on' : ''}`} onClick={openSlots}><CalendarClock size={16} /> Ubah jadwal</button>
              <button className="btn-secondary danger" onClick={() => setShowCancel(!showCancel)}><Ban size={16} /> Batalkan & refund</button>
            </div>
            {b.status === 'confirmed' && <p className="bk-muted">Belum bisa ditandai selesai: menunggu pelunasan.</p>}
          </>
        )}

        {slots && (
          <div className="adm-sub">
            <select className="adm-input" aria-label="Jadwal baru" value={slotId} onChange={(e) => { setSlotId(e.target.value); setTime(hhmm(slots.find((s) => s.id === e.target.value)?.start_time)); }}>
              <option value="">Pilih slot kosong…</option>
              {startOptions(slots, b.package?.duration_minutes).map((s) => <option key={s.id} value={s.id}>{fmtDate(s.slot_date, { weekday: 'short', day: 'numeric', month: 'short' })} · {hhmm(s.start_time)}–{hhmm(s.end_time)}</option>)}
            </select>
            {slotId && <StartTime slots={slots} date={newDate} minutes={b.package?.duration_minutes} value={time} onChange={setTime} disabled={busy} />}
            <button className="btn-primary" disabled={!fit || busy} onClick={() => run(() => rescheduleBooking(b.id, fit.id, time), `Jadwal dipindah. ${told}${b.crew?.length ? ' Cek lagi timnya: kru yang bentrok di jam baru otomatis dilepas.' : ''}`)}>Pindahkan</button>
          </div>
        )}

        {showCancel && (
          <div className="adm-sub col bko-cancel">
            <label className="bk-field">Alasan<textarea rows={2} value={reason} onChange={(e) => setReason(e.target.value)} /></label>
            <label className="bk-field">Refund
              <select className="adm-input" value={pct} onChange={(e) => setPct(e.target.value)}>
                <option value="auto">Ikuti kebijakan (otomatis dari jarak hari ke sesi)</option>
                <option value="100">Refund 100%</option><option value="50">Refund 50%</option><option value="0">Tanpa refund</option>
              </select>
            </label>
            <button className="btn-primary danger" disabled={busy} onClick={() => window.confirm('Batalkan pesanan ini? Jadwal akan dilepas.') && run(() => adminCancelBooking(b.id, reason, pct === 'auto' ? null : Number(pct)), (r) => `Dibatalkan. Refund ${r.refund_percent}% = ${rupiah(r.refund_total)}.${r.refund_total > 0 ? ' Lanjutkan refund di bagian Pembayaran.' : ''}`)}>Konfirmasi pembatalan</button>
          </div>
        )}
      </div>
    </div>
  );
}
