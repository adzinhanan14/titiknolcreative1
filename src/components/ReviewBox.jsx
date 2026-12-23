import { useState } from 'react';
import { Star } from 'lucide-react';
import Stars from './Stars';
import { submitReview, canReview, friendlyError } from '../lib/api';

/** Pelanggan: isi ulasan setelah sesi selesai, atau lihat ulasan yang sudah dikirim. */
export default function ReviewBox({ booking, onSaved }) {
  const [rating, setRating] = useState(0);
  const [quote, setQuote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const r = booking.review;

  if (r) {
    return (
      <section className="bk-pay-card">
        <p><b>Ulasanmu</b></p>
        <Stars value={r.rating} size={18} />
        <p className="rev-quote">{r.quote}</p>
        <p className="bk-muted">{r.is_published ? 'Terima kasih! Ulasanmu tampil di beranda.' : 'Terima kasih! Ulasanmu sudah kami terima.'}</p>
      </section>
    );
  }
  if (!canReview(booking)) return null;

  const send = async (e) => {
    e.preventDefault();
    if (!rating) { setError('Pilih jumlah bintang dulu.'); return; }
    if (quote.trim().length < 10) { setError('Tulis ulasan minimal 10 huruf.'); return; }
    setBusy(true); setError('');
    try { await submitReview(booking.id, rating, quote); await onSaved?.(); }
    catch (err) { setError(friendlyError(err)); }
    finally { setBusy(false); }
  };

  return (
    <form className="bk-pay-card" onSubmit={send}>
      <p><b>Bagaimana sesi fotomu?</b> Ceritakan pengalamanmu bersama kami.</p>
      <fieldset className="rev-stars" disabled={busy}>
        <legend>Jumlah bintang</legend>
        {[1, 2, 3, 4, 5].map((n) => (
          <label key={n} className={n <= rating ? 'on' : ''}>
            <input type="radio" name="rating" value={n} checked={rating === n} onChange={() => setRating(n)} aria-label={`${n} bintang`} />
            <Star size={28} fill={n <= rating ? 'currentColor' : 'none'} aria-hidden="true" />
          </label>
        ))}
      </fieldset>
      <label className="bk-field">Ulasan
        <textarea rows={4} value={quote} onChange={(e) => setQuote(e.target.value)} maxLength={300} required />
        <small className="bk-muted">{quote.length}/300</small>
      </label>
      <p className="bk-muted">Ulasan tidak bisa diubah setelah dikirim, dan bisa kami tampilkan di beranda dengan nama <b>{booking.customer_name}</b>.</p>
      {error && <p className="bk-error" role="alert">{error}</p>}
      <button className="btn-primary" disabled={busy}>{busy ? 'Mengirim…' : 'Kirim ulasan'}</button>
    </form>
  );
}
