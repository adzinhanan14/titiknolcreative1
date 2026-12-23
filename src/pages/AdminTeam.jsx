import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Loader2, MessageCircle, Pencil, Plus, Trash2, Users, X } from 'lucide-react';
import {
  fetchCrew, saveCrew, deleteCrew, subscribeToTables, upcomingJobs, waLink, waPhone, fmtDate, sessionTime, isValidPhone, PHONE_HINT, friendlyError,
} from '../lib/api';

const EMPTY = { name: '', role: 'Fotografer', phone: '', is_active: true };
const ROLES = ['Fotografer', 'Videografer', 'Asisten', 'Editor', 'MUA'];

export default function AdminTeam() {
  const [crew, setCrew] = useState(null);
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(() => fetchCrew().then(setCrew).catch((e) => { setCrew((c) => c || []); setError(friendlyError(e)); }), []);
  useEffect(() => {
    void load();
    return subscribeToTables(['crew_members', 'booking_crew', 'bookings'], () => { void load(); }, { channelName: 'admin-team' });
  }, [load]);

  const openForm = (c) => { setError(''); setNotice(''); setForm(c ? { id: c.id, name: c.name, role: c.role, phone: c.phone || '', is_active: c.is_active } : EMPTY); };
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));

  const save = async (e) => {
    e.preventDefault();
    if (form.phone.trim() && !isValidPhone(form.phone)) { setError(`Nomor belum valid. ${PHONE_HINT}`); return; }
    setBusy(true); setError('');
    try {
      await saveCrew(form);
      await load();
      setNotice(form.id ? 'Data kru disimpan.' : `${form.name.trim()} ditambahkan ke tim.`);
      setForm(null);
    } catch (err) { setError(friendlyError(err)); }
    finally { setBusy(false); }
  };
  const remove = async (c) => {
    if (!window.confirm(`Hapus ${c.name} dari daftar kru?`)) return;
    setError(''); setNotice('');
    try { await deleteCrew(c.id); await load(); } catch (err) { setError(friendlyError(err)); }
  };

  if (!crew) return <div className="loading-screen"><Loader2 size={28} className="spinner" /></div>;
  const active = crew.filter((c) => c.is_active).length;

  return (
    <div className="adm bko">
      <div className="bko-head crew-head">
        <div>
          <h2>Tim</h2>
          <p className="sch-sub">{crew.length ? `${active} kru aktif. ` : ''}Tugaskan kru lewat detail pesanan atau jadwal.</p>
        </div>
        <button className="btn-primary" onClick={() => openForm()}><Plus size={16} /> Tambah kru</button>
      </div>

      {notice && <div className="auth-alert success" role="status"><span>{notice}</span><button onClick={() => setNotice('')} aria-label="Tutup"><X size={16} /></button></div>}
      {error && !form && <div className="auth-alert" role="alert"><span>{error}</span><button onClick={() => setError('')} aria-label="Tutup"><X size={16} /></button></div>}

      {!crew.length ? (
        <div className="sch-empty"><Users size={28} /><p>Belum ada kru. Tambahkan fotografer atau asisten yang bisa ditugaskan.</p></div>
      ) : (
        <ul className="crew-cards">
          {crew.map((c) => {
            const jobs = upcomingJobs(c);
            return (
              <li key={c.id} className={c.is_active ? '' : 'draft'}>
                <div className="crew-card-top">
                  <span><b>{c.name}</b><small>{c.role}{c.phone ? ` · ${c.phone}` : ''}</small></span>
                  <span className={`status-badge ${c.is_active ? 'status-confirmed' : 'status-cancelled'}`}>{c.is_active ? 'Aktif' : 'Nonaktif'}</span>
                </div>
                {jobs.length ? (
                  <ul className="crew-jobs">
                    {jobs.slice(0, 3).map((b) => (
                      <li key={b.id}>
                        <Link to={`/admin/pesanan?q=${b.booking_code}`}>{fmtDate(b.booking_date, { weekday: 'short', day: 'numeric', month: 'short' })}, {sessionTime(b)}</Link>
                        <small>{b.customer_name}{b.location ? ` · ${b.location}` : ''}</small>
                      </li>
                    ))}
                    {jobs.length > 3 && <li><small>dan {jobs.length - 3} tugas lain</small></li>}
                  </ul>
                ) : <p className="bk-muted">Belum ada tugas mendatang.</p>}
                <div className="adm-actions">
                  <button className="btn-secondary small" onClick={() => openForm(c)}><Pencil size={14} /> Ubah</button>
                  {c.phone && <a className="btn-secondary small" href={waLink(waPhone(c.phone))} target="_blank" rel="noreferrer"><MessageCircle size={14} /> WhatsApp</a>}
                  {!c.bookings.length && <button className="btn-secondary small danger" onClick={() => remove(c)}><Trash2 size={14} /> Hapus</button>}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {form && (
        <div className="adm-modal" role="dialog" aria-label={form.id ? 'Ubah kru' : 'Tambah kru'} onClick={() => !busy && setForm(null)}>
          <form className="adm-panel bko-panel cnt-form" onClick={(e) => e.stopPropagation()} onSubmit={save}>
            <button type="button" className="adm-x" onClick={() => setForm(null)} disabled={busy} aria-label="Tutup"><X size={18} /></button>
            <p className="sch-panel-kicker">Tim</p>
            <h2>{form.id ? 'Ubah kru' : 'Tambah kru'}</h2>
            {error && <div className="auth-alert" role="alert"><span>{error}</span></div>}
            <label className="bk-field">Nama<input className="adm-input" value={form.name} onChange={set('name')} maxLength={80} required pattern=".*\S.*" title="Nama wajib diisi" autoFocus /></label>
            <label className="bk-field">Tugas<input className="adm-input" value={form.role} onChange={set('role')} maxLength={60} list="crew-roles" required /></label>
            <datalist id="crew-roles">{ROLES.map((r) => <option key={r} value={r} />)}</datalist>
            <label className="bk-field">Nomor WhatsApp (opsional)<input className="adm-input" value={form.phone} onChange={set('phone')} inputMode="tel" placeholder="08xxxxxxxxxx" /></label>
            <label className="adm-check"><input type="checkbox" checked={form.is_active} onChange={set('is_active')} /> Aktif, bisa ditugaskan ke pesanan baru</label>
            <div className="adm-actions">
              <button className="btn-primary" disabled={busy}>{busy ? 'Menyimpan…' : 'Simpan'}</button>
              <button type="button" className="btn-secondary" onClick={() => setForm(null)} disabled={busy}>Batal</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
