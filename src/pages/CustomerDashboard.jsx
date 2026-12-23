import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { ArrowUpRight, CalendarDays, Loader2, Plus } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import {
  STATUS_LABEL, PAYMENT_STATUS_LABEL, rupiah, hhmm, fmtDate, subscribeToTables, isPastSession, canReview, isValidPhone, PHONE_HINT, friendlyError,
} from '../lib/api';

const TABS = [['bookings', 'Pesanan'], ['payments', 'Pembayaran'], ['account', 'Akun']];
const PAY_TYPE = { dp: 'DP 50%', full: 'Lunas', settlement: 'Pelunasan' };
const ACTIVE = ['pending', 'confirmed', 'paid'];

export default function CustomerDashboard() {
  const { user, profile, isAdmin, setProfile } = useAuth();
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tab, setTab] = useState('bookings');

  const load = useCallback(async () => {
    if (!isSupabaseConfigured || !user) return;
    const { data, error: e } = await supabase
      .from('bookings')
      .select('id,booking_code,status,payment_status,payment_scheme,booking_date,start_time,total_price,dp_amount,payment_deadline,photo_url,testimonial_id,created_at,package:service_packages(name,image_url,duration_minutes),payments(id,amount,payment_type,status,method,paid_at,created_at)')
      .eq('customer_id', user.id)
      .order('created_at', { ascending: false });
    if (e) setError(friendlyError(e)); else setBookings(data || []);
    setLoading(false);
  }, [user]);

  useEffect(() => {
    void load();
    if (!user) return undefined;
    return subscribeToTables([{ table: 'bookings', filter: `customer_id=eq.${user.id}` }, 'payments'], () => void load(), { channelName: 'customer-dashboard' });
  }, [load, user]);

  const upcoming = useMemo(() => bookings.filter((b) => ACTIVE.includes(b.status) && !isPastSession(b))
    .sort((a, b) => (a.booking_date + a.start_time).localeCompare(b.booking_date + b.start_time))[0], [bookings]);
  const payments = useMemo(() => bookings.flatMap((b) => (b.payments || []).map((p) => ({ ...p, booking: b })))
    .sort((a, b) => (b.paid_at || b.created_at).localeCompare(a.paid_at || a.created_at)), [bookings]);

  if (isAdmin) return <Navigate to="/admin" replace />;
  const first = (profile?.full_name || '').split(' ')[0];

  return (
    <main className="ui-page">
      <section className="ui-hero">
        <div>
          <p className="ui-kicker">Akun pelanggan</p>
          <h1 className="ui-title">Halo{first ? `, ${first}` : ''}.</h1>
          <p className="ui-lead">Pantau jadwal sesi, selesaikan pembayaran, dan unduh invoice di satu tempat.</p>
        </div>
        <Link to="/book/new" className="ui-btn ui-btn-accent"><Plus size={16} /> Pesan sesi baru</Link>
      </section>

      {upcoming && (
        <Link to={`/booking/${upcoming.id}`} className="ui-next">
          <div className="ui-next-media">{upcoming.package?.image_url ? <img src={upcoming.package.image_url} alt="" /> : <CalendarDays size={28} />}</div>
          <div className="ui-next-body">
            <p className="ui-kicker">Sesi berikutnya</p>
            <h2 className="ui-next-title">{upcoming.package?.name || 'Sesi foto'}</h2>
            <p>{fmtDate(upcoming.booking_date)} · {hhmm(upcoming.start_time)} WIB</p>
          </div>
          <div className="ui-next-side">
            <span className={`ui-badge is-${upcoming.status}`}>{STATUS_LABEL[upcoming.status]}</span>
            <span className="ui-next-go">{upcoming.status === 'pending' ? 'Bayar sekarang' : 'Lihat detail'} <ArrowUpRight size={16} /></span>
          </div>
        </Link>
      )}

      <div className="ui-tabs" role="tablist" aria-label="Bagian dashboard">
        {TABS.map(([k, label]) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{label}</button>
        ))}
      </div>

      {error && <p className="ui-alert" role="alert">{error}</p>}
      {loading ? (
        <div className="ui-empty"><Loader2 size={22} className="spinner" /><p>Memuat data…</p></div>
      ) : tab === 'bookings' ? (
        bookings.length === 0 ? (
          <div className="ui-empty">
            <h3 className="ui-title-sm">Belum ada pesanan</h3>
            <p>Pilih paket dan jadwal, lalu bayar DP untuk mengunci sesi kalian.</p>
            <Link to="/book/new" className="ui-btn ui-btn-accent">Pesan sesi pertama</Link>
          </div>
        ) : (
          <ul className="ui-list" role="tabpanel">
            {bookings.map((b) => (
              <li key={b.id}>
                <Link to={`/booking/${b.id}`} className="ui-row">
                  <span className="ui-row-code">{b.booking_code}</span>
                  <span className="ui-row-main"><b>{b.package?.name || 'Sesi foto'}</b><small>{fmtDate(b.booking_date, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })} · {hhmm(b.start_time)}{b.photo_url && ['paid', 'completed'].includes(b.status) ? ' · Foto siap' : ''}{canReview(b) ? ' · Beri ulasan' : ''}</small></span>
                  <span className="ui-row-amount">{rupiah(b.total_price)}<small>{b.payment_scheme === 'dp' ? `DP ${rupiah(b.dp_amount)}` : 'Bayar lunas'}</small></span>
                  <span className={`ui-badge is-${b.status}`}>{STATUS_LABEL[b.status] || b.status}</span>
                  <ArrowUpRight size={16} className="ui-row-go" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        )
      ) : tab === 'payments' ? (
        payments.length === 0 ? (
          <div className="ui-empty"><h3 className="ui-title-sm">Belum ada pembayaran</h3><p>Riwayat pembayaran Midtrans akan muncul di sini.</p></div>
        ) : (
          <div className="ui-table-wrap" role="tabpanel">
            <table className="ui-table">
              <thead><tr><th>Pesanan</th><th>Tanggal</th><th>Jenis</th><th>Metode</th><th className="num">Nominal</th><th>Status</th></tr></thead>
              <tbody>
                {payments.map((p) => (
                  <tr key={p.id}>
                    <td><Link className="ui-link" to={`/booking/${p.booking.id}`}>{p.booking.booking_code}</Link></td>
                    <td>{new Date(p.paid_at || p.created_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}</td>
                    <td>{PAY_TYPE[p.payment_type] || p.payment_type}</td>
                    <td>{p.method ? p.method.replace(/_/g, ' ') : '—'}</td>
                    <td className="num">{rupiah(p.amount)}</td>
                    <td><span className={`ui-badge is-pay-${p.status}`}>{PAYMENT_STATUS_LABEL[p.status] || p.status}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      ) : (
        <AccountForm user={user} profile={profile} onSaved={setProfile} />
      )}
    </main>
  );
}

function AccountForm({ user, profile, onSaved }) {
  const [name, setName] = useState(profile?.full_name || '');
  const [phone, setPhone] = useState(profile?.phone || '');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);

  const save = async (e) => {
    e.preventDefault();
    if (phone.trim() && !isValidPhone(phone)) { setMsg({ err: true, text: `Nomor WhatsApp tidak valid. ${PHONE_HINT}` }); return; }
    setBusy(true); setMsg(null);
    const { data, error } = await supabase.from('profiles').update({ full_name: name.trim(), phone: phone.trim() || null }).eq('id', user.id).select().single();
    setBusy(false);
    if (error) setMsg({ err: true, text: friendlyError(error) });
    else { onSaved?.(data); setMsg({ text: 'Profil tersimpan.' }); }
  };
  const resetPw = async () => {
    setBusy(true); setMsg(null);
    const { error } = await supabase.auth.resetPasswordForEmail(user.email, { redirectTo: `${window.location.origin}/auth/reset-password` });
    setBusy(false);
    setMsg(error ? { err: true, text: error.message } : { text: `Tautan ubah kata sandi dikirim ke ${user.email}.` });
  };

  return (
    <div className="ui-account" role="tabpanel">
      <form className="ui-card ui-form" onSubmit={save}>
        <h3 className="ui-title-sm">Profil</h3>
        <label className="ui-field"><span>Nama lengkap</span><input value={name} onChange={(e) => setName(e.target.value)} required minLength={2} autoComplete="name" /></label>
        <label className="ui-field"><span>Email</span><input value={user?.email || ''} disabled /><small>Email tidak dapat diubah.</small></label>
        <label className="ui-field"><span>Nomor WhatsApp</span><input value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" placeholder="08xxxxxxxxxx" autoComplete="tel" /></label>
        <button className="ui-btn ui-btn-accent" disabled={busy}>{busy ? 'Menyimpan…' : 'Simpan perubahan'}</button>
      </form>
      <div className="ui-card">
        <h3 className="ui-title-sm">Keamanan</h3>
        <p className="ui-muted">Kami akan mengirim tautan untuk membuat kata sandi baru ke email akunmu.</p>
        <button type="button" className="ui-btn ui-btn-ghost" onClick={resetPw} disabled={busy}>Kirim tautan ubah kata sandi</button>
      </div>
      {msg && <p className={msg.err ? 'ui-alert' : 'ui-note'} role="status">{msg.text}</p>}
    </div>
  );
}
