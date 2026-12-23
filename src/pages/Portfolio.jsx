import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { createPortal } from 'react-dom';
import SiteLayout from '../components/SiteLayout';
import TnPageHero from '../components/tn/TnPageHero';
import { Chars } from '../components/tn/Chars';
import useTnReveal from '../components/tn/useTnReveal';
import { isSupabaseConfigured } from '../lib/supabase';
import { fetchPortfolio } from '../lib/api';

// Contoh tampilan bila portofolio belum diunggah admin (Admin › Konten › Foto Beranda & Portofolio).
const FALLBACK = [
  ['Akad Nikah', 'Wedding', '/landing/work-01.jpg'], ['Keluarga', 'Family', '/landing/still-02.jpg'],
  ['Pasangan Busana Jawa', 'Prewedding', '/landing/work-04.jpg'], ['Prewedding Prambanan', 'Prewedding', '/landing/still-04.jpg'],
  ['Prewedding Studio', 'Prewedding', '/landing/work-03.jpg'], ['Prewedding di Danau', 'Prewedding', '/landing/still-07.jpg'],
  ['Wisuda', 'Wisuda', '/landing/still-06.jpg'], ['Foto Rombongan', 'Studio', '/landing/still-05.jpg'],
  ['Wisuda Keluarga', 'Wisuda', '/landing/still-08.jpg'],
].map(([title, category, image_url], i) => ({ id: `contoh-${i}`, title, category, image_url, sample: true }));

export default function Portfolio() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(isSupabaseConfigured);
  useEffect(() => {
    if (!isSupabaseConfigured) return;
    fetchPortfolio().then(setItems).catch(() => {}).finally(() => setLoading(false));
  }, []);
  const list = items.length ? items : (loading ? [] : FALLBACK);
  return (
    <SiteLayout footerImage={list[1]?.image_url}>
      <PortfolioContent list={list} loading={loading} isSample={!items.length && !loading} />
    </SiteLayout>
  );
}

function PortfolioContent({ list, loading, isSample }) {
  const ref = useRef(null);
  const [cat, setCat] = useState('Semua');
  const [zoom, setZoom] = useState(-1);
  const cats = useMemo(() => ['Semua', ...new Set(list.map((i) => i.category).filter(Boolean))], [list]);
  const shown = cat === 'Semua' ? list : list.filter((i) => i.category === cat);
  useTnReveal(ref, [shown.length, cat]);

  // Lightbox: Escape menutup, panah kiri/kanan berpindah foto, fokus ke tombol tutup.
  const closeRef = useRef(null);
  const lastFocus = useRef(null);
  useEffect(() => {
    if (zoom < 0) return undefined;
    closeRef.current?.focus();
    const k = (e) => {
      if (e.key === 'Escape') setZoom(-1);
      if (e.key === 'ArrowRight') setZoom((z) => (z + 1) % shown.length);
      if (e.key === 'ArrowLeft') setZoom((z) => (z - 1 + shown.length) % shown.length);
    };
    window.addEventListener('keydown', k);
    return () => { window.removeEventListener('keydown', k); lastFocus.current?.focus?.(); };
  }, [zoom, shown.length]);
  const open = (i, e) => { lastFocus.current = e.currentTarget; setZoom(i); };
  const current = zoom >= 0 ? shown[zoom] : null;

  return (
    <div ref={ref}>
      <TnPageHero
        kicker="Portofolio"
        lines={['Karya', 'Sebelumnya']}
        desc="Kumpulan sesi prewedding, wedding, wisuda, dan potret studio. Klik foto untuk memperbesar."
        img={list[0]?.image_url || '/landing/work-01.jpg'}
        imgAlt={list[0]?.title || 'Karya titiknol creative'}
      />

      <section className="tn-sec2" aria-labelledby="tn-gal-title">
        <div className="tn-gal-head">
          <h2 className="tn-serif tn-h2" id="tn-gal-title" data-tn-chars><Chars text="Galeri" /></h2>
          {cats.length > 2 && (
            <div className="tn-chips" role="group" aria-label="Filter kategori" data-tn-fade>
              {cats.map((c) => <button key={c} type="button" className={`tn-chip${cat === c ? ' is-on' : ''}`} aria-pressed={cat === c} onClick={() => setCat(c)}>{c}</button>)}
            </div>
          )}
        </div>
        {isSample && <p className="tn-note-line" data-tn-fade>Foto ilustrasi untuk gambaran konsep sesi.</p>}
        {loading ? <p className="tn-muted">Memuat…</p> : (
          <div className="tn-gallery">
            {shown.map((it, i) => (
              <figure className="tn-gal-item" key={it.id}>
                <button type="button" className="tn-gal-btn" onClick={(e) => open(i, e)} aria-label={`Perbesar foto ${it.title}`} data-cursor="view">
                  <span className="tn-gal-frame" data-tn-img><img src={it.image_url} alt={it.title} loading="lazy" /></span>
                </button>
                <figcaption><span className="tn-serif">{it.title}</span>{it.category && <small>{it.category}</small>}</figcaption>
              </figure>
            ))}
          </div>
        )}
        <p className="tn-center" data-tn-fade><Link className="tn-cta" to="/layanan">Lihat layanan &amp; harga</Link></p>
      </section>

      {/* Lightbox dirender ke <body> lewat portal: konten halaman di-transform ScrollSmoother, jadi position: fixed di dalamnya akan salah posisi */}
      {current && createPortal(
        <div className="tn-lightbox" role="dialog" aria-modal="true" aria-label={current.title} onClick={() => setZoom(-1)}>
          <button ref={closeRef} type="button" className="tn-lightbox-close tn-cta" onClick={() => setZoom(-1)}>Tutup</button>
          {shown.length > 1 && <button type="button" className="tn-lightbox-nav is-prev tn-cta" onClick={(e) => { e.stopPropagation(); setZoom((z) => (z - 1 + shown.length) % shown.length); }}>Sebelumnya</button>}
          <figure onClick={(e) => e.stopPropagation()}>
            <img src={current.image_url} alt={current.title} />
            <figcaption><span className="tn-serif">{current.title}</span>{current.category && <small>{current.category}</small>}<small>{zoom + 1} / {shown.length}</small></figcaption>
          </figure>
          {shown.length > 1 && <button type="button" className="tn-lightbox-nav is-next tn-cta" onClick={(e) => { e.stopPropagation(); setZoom((z) => (z + 1) % shown.length); }}>Berikutnya</button>}
        </div>,
        document.body,
      )}
    </div>
  );
}
