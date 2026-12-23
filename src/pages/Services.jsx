import { useEffect, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { motion } from 'motion/react';
import SiteLayout from '../components/SiteLayout';
import TnPageHero from '../components/tn/TnPageHero';
import { Chars } from '../components/tn/Chars';
import { useTn } from '../components/tn/context';
import useTnReveal from '../components/tn/useTnReveal';
import Magnet from '../components/reactbits/Magnet';
import { isSupabaseConfigured } from '../lib/supabase';
import { fetchServices, fetchPackagesFull, packagesForService, rupiah, wasPrice, durationLabel } from '../lib/api';
import { useSettings } from '../lib/useSettings';
import { splitList } from '../lib/format';
import { servicePhoto, withPackagePhotos } from '../lib/landingPhotos';

export default function Services() {
  return (
    <SiteLayout footerImage="/landing/still-08.jpg">
      <ServicesContent />
    </SiteLayout>
  );
}

function ServicesContent() {
  const s = useSettings();
  const { reduce, scrollTo } = useTn();
  const { id } = useParams();
  const [qs, setQs] = useSearchParams();
  const [services, setServices] = useState([]);
  const [pkgs, setPkgs] = useState([]);
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const ref = useRef(null);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    Promise.all([fetchServices(), fetchPackagesFull()]).then(([a, b]) => { setServices(a); setPkgs(b); }).catch(() => {}).finally(() => setLoading(false));
  }, []);

  const sel = services.find((x) => x.id === (qs.get('s') || id));
  const list = sel ? withPackagePhotos(packagesForService(pkgs, sel.id), sel.name) : [];
  useTnReveal(ref, [services.length, sel?.id, list.length]);

  const pick = (sid) => {
    setQs({ s: sid }, { replace: true });
    setTimeout(() => scrollTo('#paket'), 120);
  };
  const heroImg = services.find((x) => x.sample_photo_url)?.sample_photo_url || '/landing/svc-03.jpg';

  return (
    <div ref={ref}>
      <TnPageHero
        kicker="Layanan & harga"
        lines={['Pilih Layanan', 'Kalian']}
        desc="Pilih jenis sesi foto lebih dulu, lalu lihat paket, harga, dan fasilitasnya. Bayar DP 50% untuk mengunci jadwal."
        img={heroImg}
        imgAlt="Layanan titiknol creative"
      />

      <section className="tn-sec2" aria-labelledby="tn-svc-title">
        <div className="tn-gal-head">
          <h2 className="tn-serif tn-h2" id="tn-svc-title" data-tn-chars><Chars text="Layanan" /></h2>
          <p className="tn-lead" data-tn-fade>Klik salah satu layanan untuk melihat paketnya.</p>
        </div>
        {loading ? <p className="tn-muted">Memuat…</p> : !services.length ? (
          <p className="tn-muted">Belum ada layanan aktif. Silakan hubungi kami lewat halaman Kontak.</p>
        ) : (
          <ul className="tn-svc-rows">
            {services.map((x, i) => (
              <li key={x.id} data-tn-fade>
                <button type="button" className={`tn-svc-row${sel?.id === x.id ? ' is-on' : ''}`} aria-pressed={sel?.id === x.id} onClick={() => pick(x.id)}>
                  <span className="tn-svc-num">{String(i + 1).padStart(2, '0')}</span>
                  <span className="tn-svc-name tn-serif">{x.name}</span>
                  <span className="tn-svc-desc">{x.description}</span>
                  <span className="tn-svc-thumb" data-cursor="view"><img src={servicePhoto(x)} alt="" loading="lazy" /></span>
                  <span className="tn-svc-go">{sel?.id === x.id ? 'Dipilih' : 'Lihat paket'}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {sel && (
        <section className="tn-sec2 tn-pkg-sec" id="paket" aria-labelledby="tn-pkg-title">
          <p className="tn-kicker">Paket {sel.name}</p>
          <h2 className="tn-serif tn-h2" id="tn-pkg-title" data-tn-chars><Chars text={sel.name} /></h2>
          {sel.description && <p className="tn-lead" data-tn-fade>{sel.description}</p>}
          {list.length ? (
            <div className="tn-pkgs">
              {list.map((p, i) => (
                <motion.article
                  className="tn-pkg"
                  key={p.id}
                  initial={reduce ? false : { opacity: 0, y: 60 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.25 }}
                  transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1], delay: (i % 4) * 0.08 }}
                >
                  <div className="tn-pkg-img" data-cursor="view"><img src={p.img} alt={`Paket ${p.name}`} loading="lazy" /></div>
                  <div className="tn-pkg-body">
                    <h3 className="tn-serif">{p.name}</h3>
                    <p className="tn-pkg-price">{wasPrice(p) && <s className="price-was">{wasPrice(p)}</s>}{rupiah(p.price)}</p>
                    <p className="tn-pkg-dp">DP 50% = {rupiah(Number(p.price) / 2)}{p.duration_minutes ? ` · ${durationLabel(p.duration_minutes)}` : ''}</p>
                    {(splitList(p.facilities).length > 0 || p.description) && (
                      <ul className="tn-pkg-list">
                        {splitList(p.facilities).map((f) => <li key={f}>{f}</li>)}
                        {!p.facilities && p.description && <li>{p.description}</li>}
                      </ul>
                    )}
                    <Magnet padding={50} magnetStrength={3} respectReducedMotion={reduce} wrapperClassName="tn-magnet">
                      {/* Alur pembelian sama dengan komponen Plans lama */}
                      <Link className="tn-btn tn-btn-plum" to={`/book/new?package=${p.id}&service=${sel.id}`}>Pilih paket</Link>
                    </Magnet>
                  </div>
                </motion.article>
              ))}
            </div>
          ) : <p className="tn-muted">Paket untuk layanan ini belum tersedia. Hubungi kami lewat halaman Kontak.</p>}
          <div className="tn-notes" data-tn-fade>
            <p><b>Pembayaran.</b> DP 50% untuk mengunci jadwal, sisanya paling lambat {s.settlement_due_days || 1} hari sebelum sesi. Metode: virtual account, QRIS, e-wallet.</p>
            <p><b>Pembatalan.</b> Refund penuh bila diajukan minimal {s.refund_full_days || 3} hari sebelum sesi; kurang dari itu DP tidak dikembalikan.</p>
          </div>
        </section>
      )}
    </div>
  );
}
