import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { fetchPackages, fetchOpenSlots, createBooking, savePhone, rupiah, hhmm, fmtDate } from '../lib/api';

export default function NewBooking() {
  const { user, profile } = useAuth();
  const nav = useNavigate();
  const [params] = useSearchParams();
  const [packages, setPackages] = useState([]);
  const [slots, setSlots] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [pkgId, setPkgId] = useState(params.get('package') || '');
  const [date, setDate] = useState('');
  const [slotId, setSlotId] = useState('');
  const [scheme, setScheme] = useState('dp');
  const [location, setLocation] = useState('');
  const [notes, setNotes] = useState('');
  const [phone, setPhone] = useState(profile?.phone || '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([fetchPackages(), fetchOpenSlots()])
      .then(([p, s]) => { setPackages(p); setSlots(s); })
      .catch((e) => setLoadError(e.message))
      .finally(() => setLoading(false));
  }, []);

  const days = useMemo(() => {
    const m = new Map();
    slots.forEach((s) => m.set(s.slot_date, [...(m.get(s.slot_date) || []), s]));
    return m;
  }, [slots]);

  const pkg = packages.find((p) => p.id === pkgId);
  const total = pkg ? Number(pkg.price) : 0;
  const pay = scheme === 'dp' ? total / 2 : total;
  const needPhone = !profile?.phone;
  const ready = pkg && slotId && (!needPhone || phone.trim().length >= 8);

  const submit = async (e) => {
    e.preventDefault();
    if (!ready || busy) return;
    setBusy(true);
    setError('');
    try {
      if (needPhone) await savePhone(user.id, phone.trim());
      const b = await createBooking({ packageId: pkgId, slotId, location, notes, scheme });
      nav(`/booking/${b.id}`, { replace: true });
    } catch (err) {
      setError(err.message);
      // slot mungkin baru saja diambil orang lain: muat ulang kalender
      fetchOpenSlots().then(setSlots).catch(() => {});
      setSlotId('');
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <div className="loading-screen"><Loader2 size={32} className="spinner" /><p>Memuat paket dan jadwal...</p></div>;

  return (
    <main className="bk">
      <Link to="/dashboard" className="bk-back"><ArrowLeft size={16} /> Kembali ke dashboard</Link>
      <h1>Pesan sesi foto</h1>
      {loadError && <p className="bk-error" role="alert">{loadError}</p>}

      <form onSubmit={submit}>
        <section className="bk-block">
          <h2>1. Pilih paket</h2>
          <div className="bk-grid">
            {packages.map((p) => (
              <label key={p.id} className={`bk-card ${pkgId === p.id ? 'on' : ''}`}>
                <input type="radio" name="pkg" value={p.id} checked={pkgId === p.id} onChange={() => setPkgId(p.id)} />
                <b>{p.name}</b>
                <span>{rupiah(p.price)}</span>
                {p.duration_minutes && <small>{p.duration_minutes} menit</small>}
                {p.facilities && <small>{p.facilities}</small>}
              </label>
            ))}
          </div>
        </section>

        <section className="bk-block">
          <h2>2. Pilih tanggal dan jam</h2>
          {days.size === 0 ? (
            <p className="bk-muted">Belum ada jadwal kosong. Hubungi admin studio untuk membuka jadwal.</p>
          ) : (
            <>
              <div className="bk-chips" role="group" aria-label="Tanggal">
                {[...days.keys()].map((d) => (
                  <button type="button" key={d} className={`bk-chip ${date === d ? 'on' : ''}`} onClick={() => { setDate(d); setSlotId(''); }}>
                    {fmtDate(d, { weekday: 'short', day: 'numeric', month: 'short' })}
                  </button>
                ))}
              </div>
              {date && (
                <div className="bk-chips" role="group" aria-label="Jam">
                  {days.get(date).map((s) => (
                    <button type="button" key={s.id} className={`bk-chip ${slotId === s.id ? 'on' : ''}`} onClick={() => setSlotId(s.id)}>
                      {hhmm(s.start_time)} – {hhmm(s.end_time)}
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
        </section>

        <section className="bk-block">
          <h2>3. Detail dan pembayaran</h2>
          {needPhone && (
            <label className="bk-field">Nomor telepon / WhatsApp
              <input value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" placeholder="08xxxxxxxxxx" required />
            </label>
          )}
          <label className="bk-field">Lokasi pemotretan
            <input value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Studio, atau alamat lokasi lain" />
          </label>
          <label className="bk-field">Catatan
            <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} placeholder="Konsep, jumlah orang, permintaan khusus" />
          </label>
          <div className="bk-chips" role="radiogroup" aria-label="Skema pembayaran">
            <button type="button" role="radio" aria-checked={scheme === 'dp'} className={`bk-chip ${scheme === 'dp' ? 'on' : ''}`} onClick={() => setScheme('dp')}>DP 50%</button>
            <button type="button" role="radio" aria-checked={scheme === 'full'} className={`bk-chip ${scheme === 'full' ? 'on' : ''}`} onClick={() => setScheme('full')}>Bayar lunas</button>
          </div>
        </section>

        <aside className="bk-sum" aria-live="polite">
          <div><span>Paket</span><b>{pkg ? pkg.name : '-'}</b></div>
          <div><span>Jadwal</span><b>{slotId ? `${fmtDate(date, { day: 'numeric', month: 'short' })}, ${hhmm(slots.find((s) => s.id === slotId)?.start_time)}` : '-'}</b></div>
          <div><span>Total</span><b>{pkg ? rupiah(total) : '-'}</b></div>
          <div><span>{scheme === 'dp' ? 'Bayar sekarang (DP)' : 'Bayar sekarang'}</span><b>{pkg ? rupiah(pay) : '-'}</b></div>
          {scheme === 'dp' && pkg && <div><span>Sisa sebelum hari sesi</span><b>{rupiah(total - pay)}</b></div>}
          <p className="bk-muted">Jadwal ditahan 30 menit setelah kamu memesan.</p>
          {error && <p className="bk-error" role="alert">{error}</p>}
          <button className="btn-primary" disabled={!ready || busy}>{busy ? 'Memproses...' : 'Pesan sekarang'}</button>
        </aside>
      </form>
    </main>
  );
}
