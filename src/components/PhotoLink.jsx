import { useState } from 'react';
import { ExternalLink, Images, MessageCircle } from 'lucide-react';
import { savePhotoLink, photoLink, waLink, waPhone, friendlyError } from '../lib/api';

/** Admin: simpan link folder hasil foto di satu pesanan, lalu kirim ke pelanggan. */
export default function PhotoLink({ booking, onSaved }) {
  const saved = booking.photo_url || '';
  const [open, setOpen] = useState(false);
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const text = `Halo ${booking.customer_name}, hasil foto pesanan ${booking.booking_code} sudah siap. Silakan buka di sini:\n${saved}\n\nTerima kasih sudah memilih Titiknol Creative!`;

  const save = async (e, value) => {
    e.preventDefault();
    const link = value === null ? null : photoLink(url);
    if (value !== null && !link) { setError('Link belum valid. Salin link lengkapnya, diawali https://'); return; }
    if (value === null && !window.confirm('Hapus link foto? Pelanggan tidak bisa membukanya lagi dari akunnya.')) return;
    setBusy(true); setError('');
    try { await savePhotoLink(booking.id, link); await onSaved?.(); setOpen(false); }
    catch (err) { setError(friendlyError(err)); }
    finally { setBusy(false); }
  };

  if (open) {
    return (
      <form className="crew-edit photo-form" onSubmit={save}>
        <label className="bk-field">Link folder foto
          <input className="adm-input" type="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://drive.google.com/…" maxLength={1000} required autoFocus />
          <small>Di Google Drive, atur aksesnya supaya siapa saja yang punya link bisa melihat.</small>
        </label>
        {error && <p className="bk-error" role="alert">{error}</p>}
        <div className="adm-actions">
          <button className="btn-primary" disabled={busy}>{busy ? 'Menyimpan…' : 'Simpan link'}</button>
          {saved && <button type="button" className="btn-secondary danger" disabled={busy} onClick={(e) => save(e, null)}>Hapus link</button>}
          <button type="button" className="btn-secondary" disabled={busy} onClick={() => setOpen(false)}>Batal</button>
        </div>
      </form>
    );
  }
  return (
    <>
      <p className="crew-none">{saved ? 'Link foto sudah tersimpan.' : 'Link foto belum diisi.'}</p>
      <div className="adm-actions">
        {saved && <a className="btn-secondary small" href={saved} target="_blank" rel="noreferrer"><ExternalLink size={14} /> Buka foto</a>}
        {saved && booking.customer_phone && <a className="btn-secondary small" href={waLink(waPhone(booking.customer_phone), text)} target="_blank" rel="noreferrer"><MessageCircle size={14} /> Kirim link foto</a>}
        <button type="button" className="btn-secondary small" onClick={() => { setUrl(saved); setError(''); setOpen(true); }}><Images size={14} /> {saved ? 'Ubah link' : 'Isi link foto'}</button>
      </div>
    </>
  );
}
