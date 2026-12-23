import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { splitList } from '../lib/format';
import { fetchPackagesFull, fetchServices, packagesForService, fetchOpenSlots, createBooking, savePhone, rupiah, wasPrice, hhmm, fmtDate, startOptions, fitStart, durationLabel, slotCapacity, teamsLeft, isValidPhone, PHONE_HINT, friendlyError } from '../lib/api';
import { useSettings } from '../lib/useSettings';
import StartTime from '../components/StartTime';

export default function NewBooking() {
  const { user, profile } = useAuth();
  const capacity = slotCapacity(useSettings());
  const nav = useNavigate();
  const [params] = useSearchParams();
  const [packages, setPackages] = useState([]);
  const [services, setServices] = useState([]);
  const [svcId, setSvcId] = useState(params.get('service') || '');
  const [slots, setSlots] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [pkgId, setPkgId] = useState(params.get('package') || '');
  const [date, setDate] = useState('');
  const [time, setTime] = useState(''); // jam mulai "HH:MM", bebas selama muat
  const [scheme, setScheme] = useState('dp');
  const [location, setLocation] = useState('');
  const [notes, setNotes] = useState('');
  const [phone, setPhone] = useState(profile?.phone || '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([fetchPackagesFull(), fetchOpenSlots(), fetchServices()])
      .then(([p, s, sv]) => {
        setPackages(p); setSlots(s); setServices(sv);
        // buka dari ?package= tanpa ?service= → pilih layanan pertama yang cocok
        const want = p.find((x) => x.id === params.get('package'));
        if (want?.service_id) setSvcId((cur) => cur || want.service_id);
      })
      .catch((e) => setLoadError(friendlyError(e)))
      .finally(() => setLoading(false));
  }, []);

  const pkg = packages.find((p) => p.id === pkgId);
  const needMinutes = Number(pkg?.duration_minutes) || 0;

  // Jam mulai yang cukup untuk durasi paket; paket panjang memakai beberapa slot berurutan (dicek lagi di server).
  const options = useMemo(() => startOptions(slots, needMinutes), [slots, needMinutes]);
  const days = useMemo(() => {
    const m = new Map();
    options.forEach((s) => m.set(s.slot_date, [...(m.get(s.slot_date) || []), s]));
    return m;
  }, [options]);

  const picked = useMemo(() => fitStart(slots, date, time, needMinutes), [slots, date, time, needMinutes]);

  // Paket diganti → jam yang dipilih bisa jadi tidak muat lagi
  useEffect(() => {
    if (date && !days.has(date)) { setDate(''); setTime(''); }
    else if (time && !picked) setTime('');
  }, [days]); // eslint-disable-line react-hooks/exhaustive-deps

  const shownPkgs = svcId ? packagesForService(packages, svcId) : packages;
  const total = pkg ? Number(pkg.price) : 0;
  const pay = scheme === 'dp' ? total / 2 : total;
  const needPhone = !isValidPhone(profile?.phone);
  const ready = pkg && (!services.length || svcId) && picked && location.trim() && (!needPhone || isValidPhone(phone));

  const submit = async (e) => {
    e.preventDefault();
    if (!ready || busy) return;
    setBusy(true);
    setError('');
    try {
      if (needPhone) await savePhone(user.id, phone.trim());
      const b = await createBooking({ packageId: pkgId, slotId: picked.id, startTime: time, location: location.trim(), notes, scheme });
      nav(`/booking/${b.id}?pay=1`, { replace: true }); // langsung buka pembayaran
    } catch (err) {
      setError(friendlyError(err));
      // slot mungkin baru saja diambil orang lain: muat ulang kalender
      fetchOpenSlots().then(setSlots).catch(() => {});
      setTime('');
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
          <h2>1. Pilih layanan dan paket</h2>
          {services.length > 0 && (
            <div className="bk-chips" role="group" aria-label="Layanan">
              {services.map((sv) => (
                <button type="button" key={sv.id} className={`bk-chip ${svcId === sv.id ? 'on' : ''}`} onClick={() => { setSvcId(sv.id); if (pkg && pkg.service_id && pkg.service_id !== sv.id) setPkgId(''); }}>{sv.name}</button>
              ))}
            </div>
          )}
          {services.length > 0 && !svcId && <p className="bk-muted">Pilih layanan dulu untuk melihat paketnya.</p>}
          <div className="bk-grid">
            {(svcId || !services.length ? shownPkgs : []).map((p) => (
              <label key={p.id} className={`bk-card ${pkgId === p.id ? 'on' : ''}`}>
                <input type="radio" name="pkg" value={p.id} checked={pkgId === p.id} onChange={() => setPkgId(p.id)} />
                <b>{p.name}</b>
                <span>{wasPrice(p) && <s className="price-was">{wasPrice(p)}</s>}{rupiah(p.price)}</span>
                {p.duration_minutes && <small>{durationLabel(p.duration_minutes)}</small>}
                {p.facilities && <small>{splitList(p.facilities).join(' · ')}</small>}
              </label>
            ))}
          </div>
        </section>

        <section className="bk-block">
          <h2>2. Pilih tanggal dan jam</h2>
          {days.size === 0 ? (
            <p className="bk-muted">{needMinutes && slots.length ? `Belum ada jadwal kosong selama ${durationLabel(needMinutes)} berturut-turut untuk paket ini. Hubungi admin studio.` : 'Belum ada jadwal kosong. Hubungi admin studio untuk membuka jadwal.'}</p>
          ) : (
            <>
              <div className="bk-chips" role="group" aria-label="Tanggal">
                {[...days.keys()].map((d) => (
                  <button type="button" key={d} className={`bk-chip ${date === d ? 'on' : ''}`} onClick={() => { setDate(d); setTime(''); }}>
                    {fmtDate(d, { weekday: 'short', day: 'numeric', month: 'short' })}
                  </button>
                ))}
              </div>
              {date && (
                <>
                  <h3 className="bk-sub">Pilihan jam cepat</h3>
                  <div className="bk-chips" role="group" aria-label="Pilihan jam cepat">
                    {days.get(date)?.map((s) => {
                      const left = teamsLeft(slots, s, capacity);
                      return (
                        <button type="button" key={s.id} className={`bk-chip ${time === hhmm(s.start_time) ? 'on' : ''}`} onClick={() => setTime(hhmm(s.start_time))}>
                          {hhmm(s.start_time)} – {hhmm(s.end_time)}{left != null && <small className="bk-left">sisa {left} tim</small>}
                        </button>
                      );
                    })}
                  </div>
                  {capacity > 1 && <p className="bk-muted">Kami punya beberapa tim, jadi satu jam bisa dipakai lebih dari satu pelanggan di lokasi berbeda.</p>}
                  <h3 className="bk-sub">Atau tentukan jam mulai sendiri</h3>
                  <StartTime slots={slots} date={date} minutes={needMinutes} value={time} onChange={setTime} />
                  {picked && <p className="bk-muted">Sesi kamu: <b>{hhmm(picked.start_time)} – {hhmm(picked.end_time)} WIB</b>{needMinutes ? ` (${durationLabel(needMinutes)})` : ''}</p>}
                </>
              )}
            </>
          )}
        </section>

        <section className="bk-block">
          <h2>3. Detail acara dan lokasi</h2>
          {needPhone && (
            <label className="bk-field">Nomor telepon / WhatsApp
              <input value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" placeholder="08xxxxxxxxxx" required aria-invalid={Boolean(phone.trim()) && !isValidPhone(phone)} />
              {phone.trim() && !isValidPhone(phone) && <small>Nomor belum valid. {PHONE_HINT}</small>}
            </label>
          )}
          <label className="bk-field">Lokasi acara / pemotretan
            <input value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Tulis &quot;Studio&quot;, atau alamat lengkap lokasinya" required />
            <small>Wajib diisi supaya tim kami datang ke tempat yang benar.</small>
          </label>
          <label className="bk-field">Catatan
            <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} placeholder="Konsep, jumlah orang, permintaan khusus" />
          </label>
        </section>

        <section className="bk-block">
          <h2>4. Pembayaran</h2>
          <div className="bk-chips" role="radiogroup" aria-label="Skema pembayaran">
            <button type="button" role="radio" aria-checked={scheme === 'dp'} className={`bk-chip ${scheme === 'dp' ? 'on' : ''}`} onClick={() => setScheme('dp')}>DP 50%</button>
            <button type="button" role="radio" aria-checked={scheme === 'full'} className={`bk-chip ${scheme === 'full' ? 'on' : ''}`} onClick={() => setScheme('full')}>Bayar lunas</button>
          </div>
        </section>

        <aside className="bk-sum" aria-live="polite">
          <div><span>Paket</span><b>{pkg ? pkg.name : '-'}</b></div>
          <div><span>Jadwal</span><b>{picked ? `${fmtDate(date, { day: 'numeric', month: 'short' })}, ${hhmm(picked.start_time)}–${hhmm(picked.end_time)}` : '-'}</b></div>
          <div><span>Total</span><b>{pkg ? rupiah(total) : '-'}</b></div>
          <div><span>{scheme === 'dp' ? 'Bayar sekarang (DP)' : 'Bayar sekarang'}</span><b>{pkg ? rupiah(pay) : '-'}</b></div>
          {scheme === 'dp' && pkg && <div><span>Sisa sebelum hari sesi</span><b>{rupiah(total - pay)}</b></div>}
          <p className="bk-muted">Jadwal ditahan 30 menit setelah kamu menekan tombol. Pembayaran lewat virtual account, QRIS, atau e-wallet (Midtrans) dan terkonfirmasi otomatis.</p>
          <p className="bk-muted bk-legal">Dengan melanjutkan, kamu menyetujui <Link to="/ketentuan" target="_blank">Syarat &amp; Ketentuan</Link> dan <Link to="/privasi" target="_blank">Kebijakan Privasi</Link>, termasuk aturan pembatalan.</p>
          {error && <p className="bk-error" role="alert">{error}</p>}
          <button className="btn-primary" disabled={!ready || busy}>{busy ? 'Memproses...' : 'Lanjut ke pembayaran'}</button>
        </aside>
      </form>
    </main>
  );
}
