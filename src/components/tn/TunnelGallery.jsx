import { Link } from 'react-router-dom';

/**
 * Lorong galeri 3D (latar kertas terang): dua dinding foto yang mengalir ke arah
 * pengunjung, judul serif di tengah. Murni CSS (transform 3D + animasi),
 * berhenti otomatis bila pengguna memilih "kurangi gerakan".
 */
export default function TunnelGallery({ images = [], title = ['Satu studio.', 'Setiap cerita.'], text, cta = { to: '/book/new', label: 'Mulai sesi kalian' } }) {
  const pool = images.filter(Boolean);
  if (!pool.length) return null;
  const strip = (offset) => {
    const list = Array.from({ length: 8 }, (_, i) => pool[(i + offset) % pool.length]);
    return [...list, ...list]; // diduplikasi agar loop mulus
  };
  return (
    <section className="tn-tunnel" aria-labelledby="tn-tunnel-title">
      <div className="tn-tunnel-stage" aria-hidden="true">
        <div className="tn-tunnel-wall is-left"><div className="tn-tunnel-track">{strip(0).map((src, i) => <img key={`l${i}`} src={src} alt="" loading="lazy" />)}</div></div>
        <div className="tn-tunnel-wall is-right"><div className="tn-tunnel-track">{strip(3).map((src, i) => <img key={`r${i}`} src={src} alt="" loading="lazy" />)}</div></div>
      </div>
      <div className="tn-tunnel-copy">
        <h2 className="tn-serif" id="tn-tunnel-title">{title.map((t) => <span className="tn-line" key={t}>{t}</span>)}</h2>
        {text && <p>{text}</p>}
        <Link className="tn-tunnel-cta" to={cta.to}>
          <span>{cta.label}</span>
          <span className="tn-tunnel-cta-dot" aria-hidden="true">→</span>
        </Link>
      </div>
    </section>
  );
}
