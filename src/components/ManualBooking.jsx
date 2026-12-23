import { useEffect, useMemo, useState } from 'react';
import { Loader2, X } from 'lucide-react';
import StartTime from './StartTime';
import {
  fetchPackagesFull, fetchServices, fetchOpenSlots, createManualBooking, startOptions, fitStart, durationLabel, isValidPhone,
  PHONE_HINT, friendlyError, rupiah, hhmm, fmtDate,
} from '../lib/api';

const BLANK = { name: '', phone: '', pkgId: '', date: '', time: '', location: '', notes: '', price: '', pay: 'none', method: 'cash' };

/** Formulir admin untuk mencatat pesanan dari WhatsApp atau yang datang langsung (tanpa akun pelanggan). */
export default function ManualBooking({ onClose, onCreated }) {
  const [form, setForm] = useState(BLANK);
  const [data, setData] = useState(null); // { packages, services, slots }
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    Promise.all([fetchPackagesFull(), fetchServices(), fetchOpenSlots(150, { walkIn: true })])
      .then(([packages, services, slots]) => { if (alive) setData({ packages, services, slots }); })
      .catch((e) => { if (alive) setError(friendlyError(e)); });
    return () => { alive = false; };
  }, []);

  const slots = data?.slots || [];
  const pkg = data?.packages.find((p) => p.id === form.pkgId);
  const minutes = Number(pkg?.duration_minutes) || 0;
  const dates = useMemo(() => [...new Set(startOptions(data?.slots || [], minutes).map((s) => s.slot_date))], [data, minutes]);
  const picked = fitStart(slots, form.date, form.time, minutes);
  const groups = useMemo(() => {
    if (!data) return [];
    const known = new Set(data.services.map((s) => s.id));
    return [
      ...data.services.map((s) => ({ id: s.id, name: s.name, list: data.packages.filter((p) => p.service_id === s.id) })),
      { id: 'umum', name: 'Paket lainnya', list: data.packages.filter((p) => !known.has(p.service_id)) },
    ].filter((g) => g.list.length);
  }, [data]);

  const total = form.price === '' ? Number(pkg?.price || 0) : Number(form.price);
  const now = form.pay === 'none' ? 0 : form.pay === 'dp' ? total / 2 : total;
  const phoneBad = Boolean(form.phone.trim()) && !isValidPhone(form.phone);
  const ready = pkg && picked && form.name.trim() && isValidPhone(form.phone) && form.location.trim() && total >= 1000;
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  // Ganti paket: durasi berubah, jadi tanggal dan jam dipilih ulang bila tidak muat lagi.
  const pickPackage = (e) => {
    const id = e.target.value;
    const mins = Number(data.packages.find((p) => p.id === id)?.duration_minutes) || 0;
    setForm((f) => {
      const dateOk = startOptions(slots, mins).some((s) => s.slot_date === f.date);
      return { ...f, pkgId: id, price: '', date: dateOk ? f.date : '', time: dateOk && fitStart(slots, f.date, f.time, mins) ? f.time : '' };
    });
  };

  const save = async (e) => {
    e.preventDefault();
    if (!ready || busy) return;
    setBusy(true); setError('');
    try {
      await onCreated(await createManualBooking({
        name: form.name.trim(), phone: form.phone.trim(), packageId: pkg.id, slotId: picked.id, startTime: form.time,
        location: form.location.trim(), notes: form.notes.trim(), price: total, pay: form.pay, method: form.method,
      }));
    } catch (err) {
      setError(friendlyError(err));
      // jamnya mungkin baru saja diambil pelanggan lain
      fetchOpenSlots(150, { walkIn: true }).then((s) => setData((d) => ({ ...d, slots: s }))).catch(() => {});
    } finally { setBusy(false); }
  };

  return (
    <div className="adm-modal" role="dialog" aria-label="Tambah pesanan manual">
      <form className="adm-panel bko-panel cnt-form" onSubmit={save}>
        <button type="button" className="adm-x" onClick={onClose} disabled={busy} aria-label="Tutup"><X size={18} /></button>
        <p className="sch-panel-kicker">Pesanan</p>
        <h2>Tambah pesanan manual</h2>
        <p className="sch-sub">Untuk pelanggan yang memesan lewat WhatsApp atau datang langsung.</p>
        {!data && !error && <p className="bk-muted"><Loader2 size={14} className="spinner" /> Memuat paket dan jadwal…</p>}
        {data && (
          <>
            <label className="bk-field">Nama pelanggan<input className="adm-input" value={form.name} onChange={set('name')} maxLength={80} required autoFocus /></label>
            <label className="bk-field">Nomor WhatsApp
              <input className="adm-input" value={form.phone} onChange={set('phone')} inputMode="tel" placeholder="08xxxxxxxxxx" required aria-invalid={phoneBad} />
              {phoneBad && <small>Nomor belum valid. {PHONE_HINT}</small>}
            </label>
            <label className="bk-field">Paket
              <select className="adm-input" value={form.pkgId} onChange={pickPackage} required>
                <option value="" disabled>Pilih paket…</option>
                {groups.map((g) => (
                  <optgroup key={g.id} label={g.name}>
                    {g.list.map((p) => <option key={p.id} value={p.id}>{p.name} · {rupiah(p.price)}{p.duration_minutes ? ` · ${durationLabel(p.duration_minutes)}` : ''}</option>)}
                  </optgroup>
                ))}
              </select>
            </label>
            <label className="bk-field">Tanggal
              <select className="adm-input" value={form.date} onChange={(e) => setForm((f) => ({ ...f, date: e.target.value, time: '' }))} disabled={!pkg} required>
                <option value="" disabled>{pkg ? 'Pilih tanggal…' : 'Pilih paket dulu'}</option>
                {dates.map((d) => <option key={d} value={d}>{fmtDate(d)}</option>)}
              </select>
              {pkg && !dates.length && <small>Belum ada jadwal kosong untuk paket ini. Buka jadwal di menu Jadwal.</small>}
            </label>
            {form.date && <StartTime slots={slots} date={form.date} minutes={minutes} value={form.time} onChange={(t) => setForm((f) => ({ ...f, time: t }))} disabled={busy} />}
            {picked && <p className="bk-muted">Sesi: <b>{hhmm(picked.start_time)} – {hhmm(picked.end_time)} WIB</b></p>}
            <label className="bk-field">Lokasi<input className="adm-input" value={form.location} onChange={set('location')} placeholder="Tulis &quot;Studio&quot;, atau alamat lengkapnya" required /></label>
            <label className="bk-field">Catatan (opsional)<textarea className="adm-input" rows={2} value={form.notes} onChange={set('notes')} /></label>
            <label className="bk-field">Harga disepakati (Rp)
              <input className="adm-input" type="number" min={1000} max={1000000000} step={1} inputMode="numeric" value={form.price} onChange={set('price')} placeholder={pkg ? String(Number(pkg.price)) : ''} />
              <small>{form.price !== '' && total >= 1000 ? rupiah(total) : 'Kosongkan untuk memakai harga paket.'}</small>
            </label>
            <label className="bk-field">Pembayaran yang sudah diterima
              <select className="adm-input" value={form.pay} onChange={set('pay')}>
                <option value="none">Belum bayar</option>
                <option value="dp">DP 50%</option>
                <option value="full">Lunas</option>
              </select>
            </label>
            {form.pay !== 'none' && (
              <label className="bk-field">Diterima lewat
                <select className="adm-input" value={form.method} onChange={set('method')}><option value="cash">Tunai</option><option value="transfer">Transfer bank</option></select>
              </label>
            )}
            {pkg && total >= 1000 && <p className="bk-muted">Total <b>{rupiah(total)}</b> · diterima <b>{rupiah(now)}</b> · sisa <b>{rupiah(total - now)}</b></p>}
          </>
        )}
        {error && <div className="auth-alert" role="alert"><span>{error}</span></div>}
        <div className="adm-actions">
          <button className="btn-primary" disabled={!ready || busy}>{busy ? 'Menyimpan…' : 'Simpan pesanan'}</button>
          <button type="button" className="btn-secondary" onClick={onClose} disabled={busy}>Batal</button>
        </div>
      </form>
    </div>
  );
}
