import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import SiteLayout from '../components/SiteLayout';
import TnPageHero from '../components/tn/TnPageHero';
import { Chars, Words } from '../components/tn/Chars';
import useTnReveal from '../components/tn/useTnReveal';
import { fetchSiteImages } from '../lib/api';

// Cadangan bila admin belum mengisi "Sudut studio" (Admin › Konten › Gambar Landing).
const CORNERS = [
  ['Latar putih & lampu studio', 'Bersih dan terang, cocok untuk wisuda dan potret.', '/landing/svc-03.jpg'],
  ['Backdrop kertas berwarna', 'Pilihan warna untuk foto yang lebih ceria.', '/landing/still-06.jpg'],
  ['Latar hitam & dekorasi bunga', 'Suasana lebih dramatis untuk pasangan.', '/landing/still-04.jpg'],
  ['Ruang tunggu & galeri', 'Tempat santai sebelum dan sesudah sesi.', '/landing/still-02.jpg'],
];
const REASONS = [
  ['Katalog & harga terbuka', 'Semua layanan, paket, dan fasilitas bisa dilihat tanpa perlu bertanya lewat chat.'],
  ['Jadwal ditahan otomatis', 'Slot yang kamu pilih langsung ditahan saat memesan, jadi tidak ada jadwal bentrok.'],
  ['Pembayaran terkonfirmasi', 'DP atau pelunasan terverifikasi otomatis lewat sistem pembayaran resmi.'],
  ['Kabar di setiap langkah', 'Notifikasi email dikirim setiap kali status pesananmu berubah.'],
];

export default function About() {
  const [imgs, setImgs] = useState([]);
  useEffect(() => { fetchSiteImages('studio').then(setImgs).catch(() => {}); }, []);
  const corners = imgs.length ? imgs.map((x) => [x.title || 'Sudut studio', x.description || '', x.image_url]) : CORNERS;
  return (
    <SiteLayout footerImage={corners[0][2]}>
      <AboutContent corners={corners} />
    </SiteLayout>
  );
}

function AboutContent({ corners }) {
  const ref = useRef(null);
  useTnReveal(ref, [corners.length]);
  return (
    <div ref={ref}>
      <TnPageHero
        kicker="Tentang kami"
        lines={['Cerita di Balik', 'Titik Nol']}
        desc="Studio foto di Yogyakarta sejak 2012. Kami memotret wisuda, pasangan dan prewedding, keluarga, produk, hingga dokumentasi acara."
        img={corners[0][2]}
        imgAlt={corners[0][0]}
      />

      <section className="tn-statement tn-statement-page" aria-label="Filosofi kami">
        <p className="tn-statement-text tn-serif" data-tn-words>
          <Words text="Setiap sesi berawal dari nol: tanpa kaku, tanpa pose yang dipaksakan. Hanya kamu, momenmu, dan cahaya yang tepat." />
        </p>
        <div className="tn-statement-side" data-tn-fade>
          <p>Kami mendengarkan cerita kalian lebih dulu, lalu menyusun konsep, lokasi, dan cahaya agar hasilnya terasa seperti kalian sendiri.</p>
          <Link className="tn-cta" to="/portofolio">Lihat portofolio</Link>
        </div>
        <div className="tn-statement-media" data-tn-parallax data-cursor="view"><img src={corners[1 % corners.length][2]} alt={corners[1 % corners.length][0]} loading="lazy" /></div>
      </section>

      <section className="tn-sec2 tn-split" aria-labelledby="tn-why">
        <div>
          <p className="tn-kicker" data-tn-fade>Pemesanan online</p>
          <h2 className="tn-serif tn-h2" id="tn-why" data-tn-chars><Chars lines={['Kenapa', 'Pesan Online?']} /></h2>
          <p className="tn-lead" data-tn-fade>Dulu pelanggan harus bertanya paket lewat chat, jadwal bisa bentrok, dan bukti transfer diperiksa satu per satu. Sekarang semuanya ada dalam satu sistem.</p>
        </div>
        <ol className="tn-points">
          {REASONS.map(([t, d], i) => (
            <li key={t} data-tn-fade>
              <span className="tn-points-num">{String(i + 1).padStart(2, '0')}</span>
              <div><h3 className="tn-serif">{t}</h3><p>{d}</p></div>
            </li>
          ))}
        </ol>
      </section>

      <section className="tn-sec2 tn-sec2-head" aria-labelledby="tn-corners">
        <p className="tn-kicker" data-tn-fade>Studio kami</p>
        <h2 className="tn-serif tn-h2" id="tn-corners" data-tn-chars><Chars text="Sudut Studio" /></h2>
      </section>
      <section className="tn-panels" aria-label="Sudut studio">
        {corners.map(([t, d, img], i) => (
          <article className="tn-panel" key={`${t}-${i}`}>
            <div className="tn-panel-inner">
              <div className="tn-panel-text">
                <p className="tn-panel-kicker">{String(i + 1).padStart(2, '0')} — Sudut studio</p>
                <h3 className="tn-panel-title tn-serif" data-tn-chars><Chars text={t} /></h3>
                {d && <p className="tn-panel-desc">{d}</p>}
                <Link className="tn-cta" to="/book/new">Pesan sesi di sini</Link>
              </div>
              <div className="tn-panel-media" data-cursor="view"><img src={img} alt={t} loading="lazy" /></div>
            </div>
          </article>
        ))}
      </section>
    </div>
  );
}
