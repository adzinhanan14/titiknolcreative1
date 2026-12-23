import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, Loader2, MessageCircle, Users } from 'lucide-react';
import { fetchCrew, setBookingCrew, crewBusy, waLink, waPhone, fmtDate, sessionTime, friendlyError } from '../lib/api';

const briefing = (b, c) => [
  `Halo ${c.name}, kamu bertugas untuk sesi ini:`,
  `Kode: ${b.booking_code}`,
  `Paket: ${b.package?.name || '-'}`,
  `Jadwal: ${fmtDate(b.booking_date)}, ${sessionTime(b)} WIB`,
  `Lokasi: ${b.location || '-'}`,
  `Pelanggan: ${b.customer_name} (${b.customer_phone || '-'})`,
  b.notes && `Catatan: ${b.notes}`,
].filter(Boolean).join('\n');

/** Tim yang bertugas di satu pesanan, dan formulir untuk mengaturnya. */
export default function CrewPicker({ booking, onSaved }) {
  const crew = booking.crew || [];
  const editable = !['cancelled', 'expired'].includes(booking.status);
  const [open, setOpen] = useState(false);
  const [people, setPeople] = useState(null);
  const [picked, setPicked] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return undefined;
    let alive = true;
    fetchCrew().then((d) => { if (alive) setPeople(d); }).catch((e) => { if (alive) setError(friendlyError(e)); });
    return () => { alive = false; };
  }, [open]);

  const start = () => { setPicked(crew.map((c) => c.id)); setPeople(null); setError(''); setOpen(true); };
  const toggle = (id) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  const save = async () => {
    setBusy(true); setError('');
    try { await setBookingCrew(booking.id, picked); await onSaved?.(); setOpen(false); }
    catch (e) { setError(friendlyError(e)); }
    finally { setBusy(false); }
  };
  // Kru nonaktif hanya muncul bila sudah telanjur bertugas di pesanan ini.
  const list = (people || []).filter((c) => c.is_active || crew.some((x) => x.id === c.id));

  return (
    <div className="crew">
      {crew.length ? (
        <ul className="crew-list">
          {crew.map((c) => (
            <li key={c.id}>
              <span><b>{c.name}</b><small>{c.role}{c.is_active ? '' : ' · nonaktif'}</small></span>
              {c.phone && editable && (
                <a className="btn-secondary small" href={waLink(waPhone(c.phone), briefing(booking, c))} target="_blank" rel="noreferrer" aria-label={`Kirim detail tugas ke ${c.name} lewat WhatsApp`}>
                  <MessageCircle size={14} /> Kirim detail
                </a>
              )}
            </li>
          ))}
        </ul>
      ) : !open && <p className={`crew-none ${editable ? 'warn' : ''}`}>{editable && <AlertTriangle size={13} />} Belum ada tim</p>}

      {editable && !open && <button type="button" className="btn-secondary small" onClick={start}><Users size={14} /> {crew.length ? 'Ubah tim' : 'Pilih tim'}</button>}

      {open && (
        <div className="crew-edit">
          {!people && !error && <p className="bk-muted"><Loader2 size={14} className="spinner" /> Memuat daftar kru…</p>}
          {people && !list.length && <p className="bk-muted">Belum ada kru aktif. <Link className="adm-link" to="/admin/tim">Tambah kru</Link></p>}
          {list.map((c) => {
            const clash = crewBusy(c, booking);
            return (
              <label key={c.id} className={`crew-opt ${clash ? 'off' : ''}`}>
                <input type="checkbox" checked={picked.includes(c.id)} disabled={busy || (Boolean(clash) && !picked.includes(c.id))} onChange={() => toggle(c.id)} />
                <span><b>{c.name}</b><small>{clash ? `Bertugas di ${clash.booking_code}, ${sessionTime(clash)}` : c.role}</small></span>
              </label>
            );
          })}
          {error && <p className="bk-error" role="alert">{error}</p>}
          <div className="adm-actions">
            {list.length > 0 && <button type="button" className="btn-primary" disabled={busy} onClick={save}>{busy ? 'Menyimpan…' : 'Simpan tim'}</button>}
            <button type="button" className="btn-secondary" disabled={busy} onClick={() => setOpen(false)}>Batal</button>
          </div>
        </div>
      )}
    </div>
  );
}
