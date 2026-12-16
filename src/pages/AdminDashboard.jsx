import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Loader2, AlertTriangle, Users, CalendarDays, Wallet, ClipboardList } from 'lucide-react';
import RevenueChart from '../components/RevenueChart';
import { fetchRevenue, todayJakarta, fetchAdminStats, fetchAdminOverview, rupiah, fmtDate, hhmm, STATUS_LABEL, subscribeToTables } from '../lib/api';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

// Bangun deret bucket lengkap (termasuk yang pendapatannya 0) supaya grafik tidak bolong.
function buildSeries(mode, rows) {
  const map = new Map(rows.map((r) => [String(r.bucket).slice(0, 10), r]));
  const out = [];
  const today = new Date(todayJakarta() + 'T00:00:00Z');
  if (mode === 'day') {
    for (let i = 29; i >= 0; i--) {
      const d = new Date(today.getTime() - i * 864e5), key = d.toISOString().slice(0, 10), r = map.get(key);
      out.push({ key, label: `${d.getUTCDate()}/${d.getUTCMonth() + 1}`, full: d.toLocaleDateString('id-ID', { dateStyle: 'long', timeZone: 'UTC' }), value: r?.net || 0, detail: r ? `· ${r.trx} transaksi` : '' });
    }
  } else {
    for (let i = 11; i >= 0; i--) {
      const d = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - i, 1)), key = d.toISOString().slice(0, 10), r = map.get(key);
      out.push({ key, label: MONTHS[d.getUTCMonth()], full: d.toLocaleDateString('id-ID', { month: 'long', year: 'numeric', timeZone: 'UTC' }), value: r?.net || 0, detail: r ? `· ${r.trx} transaksi` : '' });
    }
  }
  return out;
}

export default function AdminDashboard() {
  const [mode, setMode] = useState('month');
  const [rev, setRev] = useState(null);
  const [revErr, setRevErr] = useState('');
  useEffect(() => {
    setRev(null); setRevErr('');
    const from = mode === 'day' ? todayJakarta(-29) : (() => { const d = new Date(todayJakarta() + 'T00:00:00Z'); d.setUTCMonth(d.getUTCMonth() - 11, 1); return d.toISOString().slice(0, 10); })();
    let timer;
    const load = () => fetchRevenue(mode, from).then(setRev).catch((e) => setRevErr(e.message));
    void load();
    const unsubscribe = subscribeToTables(['bookings', 'payments'], () => {
      clearTimeout(timer);
      timer = setTimeout(() => { void load(); }, 180);
    }, { channelName: 'admin-dashboard-revenue' });
    return () => { clearTimeout(timer); unsubscribe(); };
  }, [mode]);
  const [stats, setStats] = useState(null);
  const [ov, setOv] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let timer;
    const load = () => Promise.all([fetchAdminStats(), fetchAdminOverview()]).then(([s, o]) => { setStats(s); setOv(o); }).catch((e) => setError(e.message));
    void load();
    const unsubscribe = subscribeToTables(['bookings', 'payments', 'profiles', 'schedule_slots'], () => {
      clearTimeout(timer);
      timer = setTimeout(() => { void load(); }, 180);
    }, { channelName: 'admin-dashboard-overview' });
    return () => { clearTimeout(timer); unsubscribe(); };
  }, []);
  if (error) return <p className="bk-error" role="alert">{error}</p>;
  if (!stats || !ov) return <div className="loading-screen"><Loader2 size={32} className="spinner" /></div>;

  const todo = [
    ...ov.cancelReq.map((b) => ({ k: 'c' + b.id, t: `Pengajuan pembatalan ${b.booking_code} — ${b.customer_name}`, d: b.cancel_reason || 'Tanpa alasan' })),
    ...ov.refunds.map((p) => ({ k: 'r' + p.id, t: `Refund ${p.refund_status === 'manual_needed' ? '(transfer manual)' : 'menunggu'} ${p.booking?.booking_code} — ${rupiah(p.refund_amount)}`, d: p.booking?.customer_name })),
    ...ov.overdue.map((b) => ({ k: 'o' + b.id, t: `Pelunasan lewat tenggat ${b.booking_code} — ${b.customer_name}`, d: 'Hubungi pelanggan atau batalkan' })),
  ];
  const cards = [
    [ClipboardList, 'Menunggu bayar', stats.pendingBookings], [CalendarDays, 'Sesi mendatang', stats.upcomingSessions],
    [Wallet, 'Pendapatan (lunas/DP)', rupiah(stats.totalRevenue)], [Users, 'Pelanggan', stats.totalCustomers],
  ];
  return (
    <div className="adm">
      <div className="adm-cards">{cards.map(([I, l, v]) => <div className="adm-card" key={l}><I size={18} /><span>{l}</span><b>{v}</b></div>)}</div>
      <section className="adm-box">
        <div className="rev-head">
          <h2><Wallet size={16} /> Grafik pendapatan</h2>
          <div className="adm-tabs"><button className={mode === 'day' ? 'on' : ''} onClick={() => setMode('day')}>30 hari</button><button className={mode === 'month' ? 'on' : ''} onClick={() => setMode('month')}>12 bulan</button></div>
        </div>
        {revErr ? <p className="bk-error">{revErr} — pastikan migrasi 010 sudah dijalankan.</p> : !rev ? <p className="bk-muted">Memuat grafik…</p> : (() => {
          const series = buildSeries(mode, rev);
          const sum = (k) => rev.reduce((a, r) => a + r[k], 0);
          return (<>
            <div className="rev-kpis">
              <div><small>Pendapatan bersih</small><b>{rupiah(sum('net'))}</b></div>
              <div><small>DP</small><b>{rupiah(sum('dp'))}</b></div>
              <div><small>Pelunasan + lunas</small><b>{rupiah(sum('settlement') + sum('full_paid'))}</b></div>
              <div><small>Refund</small><b>{rupiah(sum('refunded'))}</b></div>
            </div>
            <RevenueChart data={series} />
          </>);
        })()}
      </section>
      <div className="adm-cols">
        <section className="adm-box">
          <h2><AlertTriangle size={16} /> Perlu tindakan {todo.length > 0 && <em>{todo.length}</em>}</h2>
          {todo.length ? <ul className="adm-list">{todo.map((x) => <li key={x.k}><Link to="/admin/pesanan?filter=aksi"><b>{x.t}</b><small>{x.d}</small></Link></li>)}</ul> : <p className="bk-muted">Tidak ada yang menunggu. 🎉</p>}
          {ov.failedMail > 0 && <p className="bk-error">{ov.failedMail} email gagal terkirim. Periksa kunci API email dan pengaturan pengirim.</p>}
        </section>
        <section className="adm-box">
          <h2><CalendarDays size={16} /> Sesi 7 hari ke depan</h2>
          {ov.upcoming.length ? <ul className="adm-list">{ov.upcoming.map((b) => <li key={b.id}><Link to="/admin/pesanan"><b>{fmtDate(b.booking_date, { weekday: 'short', day: 'numeric', month: 'short' })}, {hhmm(b.start_time)} — {b.customer_name}</b><small>{b.package?.name} · {STATUS_LABEL[b.status]}</small></Link></li>)}</ul> : <p className="bk-muted">Belum ada sesi terjadwal.</p>}
        </section>
      </div>
    </div>
  );
}
