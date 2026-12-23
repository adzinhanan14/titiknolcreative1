import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Loader2, AlertTriangle, CalendarDays, Wallet, ArrowUpRight, Undo2, Ban, Clock, MessageCircle, MailWarning,
  CalendarClock, Receipt, BarChart3, CheckCircle2, X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  fetchRevenue, todayJakarta, fetchAdminStats, fetchAdminOverview, rupiah, fmtDate, hhmm, STATUS_LABEL, waLink, waPhone,
  subscribeToTables,
} from '../lib/api';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const compact = (n) => (n >= 1e6 ? `${(n / 1e6).toLocaleString('id-ID', { maximumFractionDigits: 1 })} jt` : n >= 1e3 ? `${Math.round(n / 1e3)} rb` : String(n));
const pesananLink = (code) => `/admin/pesanan?q=${encodeURIComponent(code || '')}`;

// Bangun deret bucket lengkap (termasuk yang pendapatannya 0) supaya grafik tidak bolong.
function buildSeries(mode, rows) {
  const map = new Map(rows.map((r) => [String(r.bucket).slice(0, 10), r]));
  const out = [];
  const today = new Date(todayJakarta() + 'T00:00:00Z');
  if (mode === 'day') {
    for (let i = 29; i >= 0; i--) {
      const d = new Date(today.getTime() - i * 864e5), key = d.toISOString().slice(0, 10), r = map.get(key);
      out.push({ key, label: d.getUTCDate() === 1 || i % 5 === 0 ? `${d.getUTCDate()}/${d.getUTCMonth() + 1}` : '', full: d.toLocaleDateString('id-ID', { weekday: 'short', day: 'numeric', month: 'long', timeZone: 'UTC' }), value: r?.net || 0, trx: r?.trx || 0, now: i === 0 });
    }
  } else {
    for (let i = 11; i >= 0; i--) {
      const d = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - i, 1)), key = d.toISOString().slice(0, 10), r = map.get(key);
      out.push({ key, label: MONTHS[d.getUTCMonth()], full: d.toLocaleDateString('id-ID', { month: 'long', year: 'numeric', timeZone: 'UTC' }), value: r?.net || 0, trx: r?.trx || 0, now: i === 0 });
    }
  }
  return out;
}

function greeting() {
  const h = Number(new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hour12: false, timeZone: 'Asia/Jakarta' }).format(new Date()));
  return h < 11 ? 'Selamat pagi' : h < 15 ? 'Selamat siang' : h < 19 ? 'Selamat sore' : 'Selamat malam';
}

export default function AdminDashboard() {
  const { profile } = useAuth();
  const today = todayJakarta();
  const [mode, setMode] = useState('month');
  const [rev, setRev] = useState(null);
  const [revErr, setRevErr] = useState('');
  const [hover, setHover] = useState(null);
  const [stats, setStats] = useState(null);
  const [ov, setOv] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    setRev(null); setRevErr(''); setHover(null);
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

  useEffect(() => {
    let timer;
    const load = () => Promise.all([fetchAdminStats(), fetchAdminOverview()]).then(([s, o]) => { setStats(s); setOv(o); setError(''); }).catch((e) => setError(e.message));
    void load();
    const unsubscribe = subscribeToTables(['bookings', 'payments', 'profiles', 'schedule_slots'], () => {
      clearTimeout(timer);
      timer = setTimeout(() => { void load(); }, 180);
    }, { channelName: 'admin-dashboard-overview' });
    return () => { clearTimeout(timer); unsubscribe(); };
  }, []);

  const agenda = useMemo(() => {
    const days = {};
    for (const b of ov?.upcoming || []) (days[b.booking_date] ||= []).push(b);
    return Object.entries(days);
  }, [ov]);

  if (!stats || !ov) {
    return error
      ? <div className="auth-alert" role="alert"><span>Gagal memuat ringkasan: {error}</span></div>
      : <div className="loading-screen"><Loader2 size={32} className="spinner" /><p>Memuat ringkasan…</p></div>;
  }

  const todo = [
    ...ov.cancelReq.map((b) => ({ k: 'c' + b.id, icon: Ban, tone: 'alert', t: 'Pengajuan pembatalan', code: b.booking_code, who: b.customer_name, d: b.cancel_reason || 'Tanpa alasan' })),
    ...ov.refunds.map((p) => ({ k: 'r' + p.id, icon: Undo2, tone: 'warn', t: p.refund_status === 'manual_needed' ? 'Refund perlu transfer manual' : 'Refund menunggu diproses', code: p.booking?.booking_code, who: p.booking?.customer_name, d: rupiah(p.refund_amount) })),
    ...ov.overdue.map((b) => ({ k: 'o' + b.id, icon: Clock, tone: 'warn', t: 'Pelunasan lewat tenggat', code: b.booking_code, who: b.customer_name, d: 'Hubungi pelanggan atau batalkan' })),
    ...ov.unfinished.map((b) => ({ k: 'u' + b.id, icon: CheckCircle2, tone: 'warn', t: 'Sesi lewat, belum selesai', code: b.booking_code, who: b.customer_name, d: fmtDate(b.booking_date, { day: 'numeric', month: 'short' }) })),
  ];
  const todaySessions = ov.upcoming.filter((b) => b.booking_date === today);
  const series = rev ? buildSeries(mode, rev) : [];
  const sum = (k) => (rev || []).reduce((a, r) => a + r[k], 0);
  const max = Math.max(...series.map((d) => d.value), 1);
  const current = series[series.length - 1];
  const previous = series[series.length - 2];
  const tip = hover != null ? series[hover] : null;
  const name = (profile?.full_name || 'Admin').split(' ')[0];

  return (
    <div className="adm bko dash">
      <div className="bko-head pay-head">
        <div>
          <h2>{greeting()}, {name}</h2>
          <p className="sch-sub">{fmtDate(today)} · {todaySessions.length ? `${todaySessions.length} sesi hari ini` : 'Tidak ada sesi hari ini'}{todo.length ? ` · ${todo.length} hal perlu ditindak` : ''}</p>
        </div>
        <div className="pay-head-actions">
          <Link className="btn-secondary" to="/admin/jadwal"><CalendarDays size={16} /> Jadwal</Link>
          <Link className="btn-secondary" to="/admin/laporan"><BarChart3 size={16} /> Laporan</Link>
        </div>
      </div>

      {error && <div className="auth-alert" role="alert"><span>Data mungkin belum terbaru: {error}</span><button onClick={() => setError('')} aria-label="Tutup"><X size={16} /></button></div>}

      <div className="sch-stats">
        <Link to="/admin/pesanan?filter=aksi" className={`sch-stat dash-stat ${todo.length ? 'fill' : 'available'}`}>
          <span className="sch-stat-label"><i />Perlu tindakan</span>
          <b>{todo.length}</b>
          <small>{todo.length ? 'Pembatalan, refund, pelunasan, sesi lewat' : 'Semua beres'}</small>
        </Link>
        <Link to="/admin/pesanan" className="sch-stat dash-stat booked">
          <span className="sch-stat-label"><i />Sesi mendatang</span>
          <b>{stats.upcomingSessions}</b>
          <small>{ov.upcoming.length} dalam 7 hari ke depan</small>
        </Link>
        <Link to="/admin/pesanan" className="sch-stat dash-stat held">
          <span className="sch-stat-label"><i />Menunggu bayar</span>
          <b>{stats.pendingBookings}</b>
          <small>Pesanan belum dibayar</small>
        </Link>
        <Link to="/admin/laporan" className="sch-stat dash-stat available">
          <span className="sch-stat-label"><i />{mode === 'day' ? 'Uang masuk hari ini' : 'Pendapatan bulan ini'}</span>
          <b className="money">{rev ? rupiah(current?.value || 0) : '…'}</b>
          <small>{rev ? `Total sejak awal ${rupiah(stats.totalRevenue)}` : 'Memuat…'}</small>
        </Link>
        <Link to="/admin/pelanggan" className="sch-stat dash-stat total">
          <span className="sch-stat-label"><i />Pelanggan</span>
          <b>{stats.totalCustomers}</b>
          <small>Akun pelanggan terdaftar</small>
        </Link>
      </div>

      <div className="dash-cols">
        <section className="rep-card">
          <header>
            <h3><AlertTriangle size={15} /> Perlu tindakan {todo.length > 0 && <span className="dash-count">{todo.length}</span>}</h3>
            {todo.length > 0 && <Link to="/admin/pesanan?filter=aksi" className="dash-more">Lihat semua <ArrowUpRight size={13} /></Link>}
          </header>
          {todo.length ? (
            <ul className="dash-list">
              {todo.map((x) => (
                <li key={x.k}>
                  <Link to={pesananLink(x.code)}>
                    <span className={`dash-ico ${x.tone}`}><x.icon size={15} /></span>
                    <span className="dash-txt"><b>{x.t}</b><small>{x.code} · {x.who} · {x.d}</small></span>
                    <ArrowUpRight size={14} className="dash-go" />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <div className="dash-ok"><CheckCircle2 size={22} /><p>Tidak ada yang menunggu. Semua pesanan aman.</p></div>
          )}
          {ov.failedMail > 0 && <div className="bko-alert"><MailWarning size={16} /><span>{ov.failedMail} email notifikasi gagal terkirim dalam 7 hari terakhir. Periksa pengaturan SMTP/email pengirim.</span></div>}
        </section>

        <section className="rep-card">
          <header>
            <h3><CalendarClock size={15} /> Agenda 7 hari ke depan</h3>
            <Link to="/admin/jadwal" className="dash-more">Buka jadwal <ArrowUpRight size={13} /></Link>
          </header>
          {agenda.length ? (
            <div className="dash-agenda">
              {agenda.map(([date, list]) => (
                <div key={date} className="dash-day">
                  <div className={`dash-date ${date === today ? 'today' : ''}`}>
                    <b>{Number(date.slice(8, 10))}</b>
                    <small>{date === today ? 'Hari ini' : fmtDate(date, { weekday: 'short' })}</small><small className="dash-mon">{fmtDate(date, { month: 'short' })}</small>
                  </div>
                  <ul>
                    {list.map((b) => (
                      <li key={b.id}>
                        <Link to={pesananLink(b.booking_code)} className="dash-sess">
                          <span className="dash-time">{hhmm(b.start_time)}</span>
                          <span className="dash-txt"><b>{b.customer_name}</b><small>{b.package?.name || '-'} · <span className={`dash-st st-${b.status}`}>{STATUS_LABEL[b.status] || b.status}</span></small></span>
                        </Link>
                        {b.customer_phone && <a className="btn-icon" href={waLink(waPhone(b.customer_phone), `Halo ${b.customer_name}, kami dari Titiknol Creative mengingatkan sesi foto Anda pada ${fmtDate(b.booking_date)} pukul ${hhmm(b.start_time)} WIB.`)} target="_blank" rel="noreferrer" aria-label={`WhatsApp ${b.customer_name}`} title="Kirim pengingat WhatsApp"><MessageCircle size={15} /></a>}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          ) : (
            <div className="sch-empty"><CalendarDays size={24} /><p>Belum ada sesi dalam 7 hari ke depan.</p></div>
          )}
        </section>
      </div>

      <section className="rep-card">
        <header>
          <h3><Wallet size={15} /> Pendapatan bersih</h3>
          <div className="bko-chips" role="tablist" aria-label="Rentang grafik">
            <button role="tab" aria-selected={mode === 'day'} className={`bko-chip ${mode === 'day' ? 'on' : ''}`} onClick={() => setMode('day')}>30 hari</button>
            <button role="tab" aria-selected={mode === 'month'} className={`bko-chip ${mode === 'month' ? 'on' : ''}`} onClick={() => setMode('month')}>12 bulan</button>
          </div>
        </header>
        {revErr ? (
          <div className="auth-alert" role="alert"><span>Grafik gagal dimuat: {revErr}</span></div>
        ) : !rev ? (
          <div className="sch-empty"><Loader2 size={22} className="spinner" /><p>Memuat grafik…</p></div>
        ) : (
          <>
            <div className="dash-kpis">
              <div><small>Total {mode === 'day' ? '30 hari' : '12 bulan'}</small><b>{rupiah(sum('net'))}</b></div>
              <div><small>DP</small><b>{rupiah(sum('dp'))}</b></div>
              <div><small>Pelunasan + bayar penuh</small><b>{rupiah(sum('settlement') + sum('full_paid'))}</b></div>
              <div><small>Refund</small><b className={sum('refunded') ? 'warn' : ''}>{rupiah(sum('refunded'))}</b></div>
              <div><small>{mode === 'day' ? 'Hari ini vs kemarin' : 'Bulan ini vs lalu'}</small><b>{rupiah(current?.value || 0)} <em className="dash-vs">/ {rupiah(previous?.value || 0)}</em></b></div>
            </div>
            {sum('net') || sum('refunded') ? (
              <div className="rep-chart dash-chart" onMouseLeave={() => setHover(null)}>
                <div className="rep-axis"><span>{compact(max)}</span><span>{compact(Math.round(max / 2))}</span><span>0</span></div>
                <div className="rep-bars" style={{ gridTemplateColumns: `repeat(${series.length}, 1fr)` }}>
                  <span className="rep-grid-line" style={{ bottom: '50%' }} />
                  {series.map((d, i) => (
                    <button key={d.key} type="button" className={`rep-bar ${d.now ? 'today' : ''} ${hover === i ? 'on' : ''}`}
                      onMouseEnter={() => setHover(i)} onFocus={() => setHover(i)} aria-label={`${d.full}: ${rupiah(d.value)}, ${d.trx} transaksi`}>
                      <i style={{ height: d.value > 0 ? `${Math.max((d.value / max) * 100, 2)}%` : 0 }} />
                      {hover === i && tip && (
                        <span className={`rep-tip ${i > series.length - 4 ? 'left' : ''}`}><b>{tip.full}</b>{rupiah(tip.value)}<small>{tip.trx} transaksi</small></span>
                      )}
                    </button>
                  ))}
                </div>
                <div className="rep-xlabels" style={{ gridTemplateColumns: `repeat(${series.length}, 1fr)` }}>
                  {series.map((d) => <span key={d.key} className={d.now ? 'now' : ''}>{d.label}</span>)}
                </div>
              </div>
            ) : (
              <div className="sch-empty"><Receipt size={24} /><p>Belum ada pembayaran di rentang ini.</p></div>
            )}
          </>
        )}
      </section>
    </div>
  );
}
