import { useEffect, useRef, useState } from 'react';
import {
  motion,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from 'framer-motion';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { isSupabaseConfigured } from '../lib/supabase';
import { fetchPackages, rupiah } from '../lib/api';
import ScrollExpandMedia from '../components/motion/ScrollExpandMedia';
import WordReveal from '../components/motion/WordReveal';
import StickyStage from '../components/motion/StickyStage';
import ScatterGallery from '../components/motion/ScatterGallery';
import CountUp from '../components/motion/CountUp';
import GiantWordmark from '../components/motion/GiantWordmark';
import Marquee from '../components/motion/Marquee';
import CursorFollower from '../components/motion/CursorFollower';
import '../home.css';

const ANIMATION_CONFIG = {
  spring: { stiffness: 120, damping: 28, mass: 0.4 },
  ease: [0.2, 0.8, 0.2, 1],
  fadeEase: [0.25, 0.1, 0.25, 1],
  hero: { height: '300svh', startWidth: '26vw', startHeight: '34vh' },
  statement: { height: '250svh', parallax: [-40, -160] },
  services: { count: 5, wipeDuration: 0.6 },
  studio: { height: '300svh', maxImageShift: '8%' },
  marquee: { baseDuration: 18 },
  preloader: { maxDuration: 1200 },
};

const FALLBACK_PACKAGES = [
  { id: null, name: 'Basic', price: 350000 },
  { id: null, name: 'Standar', price: 550000 },
  { id: null, name: 'Keluarga', price: 650000 },
  { id: null, name: 'Premium', price: 850000 },
];
const TONES = ['t1', 't2', 't3', 't4'];

const SERVICES = [
  ['t4', 'Foto wisuda', 'Foto wisuda untuk wisudawan dan mahasiswa, dengan pilihan latar studio.'],
  ['t1', 'Pasangan & prewedding', 'Sesi untuk pasangan dan prewedding. Santai, natural, tanpa kaku.'],
  ['t2', 'Foto keluarga', 'Potret keluarga dalam satu frame, dari yang kecil sampai yang paling senior.'],
  ['t3', 'Foto produk', 'Foto produk untuk pelaku UMKM agar tampilan jualanmu lebih meyakinkan.'],
  ['t4', 'Dokumentasi acara', 'Dokumentasi untuk penyelenggara acara, dari acara kecil sampai besar.'],
];
const CORNERS = [
  ['t4', 'Latar putih & lampu studio', 'Bersih, terang, cocok untuk wisuda dan potret'],
  ['t1', 'Backdrop warna', 'Latar kertas berwarna untuk foto yang lebih ceria'],
  ['t2', 'Latar hitam & bunga', 'Suasana lebih dramatis untuk pasangan'],
  ['t3', 'Ruang tunggu & galeri', 'Tempat santai sebelum dan sesudah sesi'],
];
const STEPS = [
  ['Pilih paket', 'Lihat layanan, harga, dan fasilitas tanpa perlu login.'],
  ['Pilih jadwal kosong', 'Masuk ke akunmu, lalu pilih tanggal dan jam yang masih tersedia.'],
  ['Bayar DP atau lunas', 'Lewat VA, QRIS, atau e-wallet. Jadwal ditahan selama 30 menit.'],
  ['Pantau pesananmu', 'Status berubah otomatis. Unduh invoice dan lunasi sisanya sebelum hari sesi.'],
];

const MEDIA = [
  { tone: 't1', alt: 'Placeholder foto studio pertama' },
  { tone: 't2', alt: 'Placeholder foto studio kedua' },
  { tone: 't3', alt: 'Placeholder foto studio ketiga' },
];

export default function Home() {
  const prefersReducedMotion = useReducedMotion();
  const { user } = useAuth();
  const [packages, setPackages] = useState(FALLBACK_PACKAGES);
  const [svc, setSvc] = useState(0);
  const [peek, setPeek] = useState(null);
  const [preloaderVisible, setPreloaderVisible] = useState(false);
  const heroRef = useRef(null);
  const statementRef = useRef(null);
  const servicesRef = useRef(null);
  const packageRef = useRef(null);
  const studioRef = useRef(null);
  const studioRailRef = useRef(null);
  const peekX = useMotionValue(-300);
  const peekY = useMotionValue(-300);
  const peekRotate = useMotionValue(0);
  const peekSpringX = useSpring(peekX, ANIMATION_CONFIG.spring);
  const peekSpringY = useSpring(peekY, ANIMATION_CONFIG.spring);
  const peekSpringRotate = useSpring(peekRotate, ANIMATION_CONFIG.spring);
  const { scrollYProgress: heroProgress } = useScroll({
    target: heroRef,
    offset: ['start start', 'end end'],
  });
  const heroWordmarkOpacity = useTransform(heroProgress, [0.82, 0.9], [0, 1]);
  const heroMetaOpacity = useTransform(heroProgress, [0.84, 0.92], [0, 1]);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    fetchPackages().then((p) => p.length && setPackages(p)).catch(() => {});
  }, []);

  useEffect(() => {
    if (prefersReducedMotion || sessionStorage.getItem('tn-preloader-seen')) return undefined;
    setPreloaderVisible(true);
    const timer = window.setTimeout(() => {
      sessionStorage.setItem('tn-preloader-seen', '1');
      setPreloaderVisible(false);
    }, ANIMATION_CONFIG.preloader.maxDuration);
    return () => window.clearTimeout(timer);
  }, [prefersReducedMotion]);

  const { scrollYProgress } = useScroll();
  const progress = useSpring(scrollYProgress, ANIMATION_CONFIG.spring);
  const progressScale = useTransform(progress, [0, 1], ['0%', '100%']);

  const { scrollYProgress: servicesProgress } = useScroll({
    target: servicesRef,
    offset: ['start start', 'end end'],
  });
  const smoothServices = useSpring(servicesProgress, ANIMATION_CONFIG.spring);
  useMotionValueEvent(smoothServices, 'change', (latest) => {
    if (prefersReducedMotion) return;
    const next = Math.max(0, Math.min(4, Math.floor(latest * 5)));
    setSvc((current) => (current === next ? current : next));
  });

  const { scrollYProgress: packageProgress } = useScroll({
    target: packageRef,
    offset: ['start end', 'end start'],
  });
  const packageSpring = useSpring(packageProgress, ANIMATION_CONFIG.spring);
  const packageRadius = useTransform(packageSpring, [0, 0.45], [48, 0]);
  const packageY = useTransform(packageSpring, [0, 0.45], [64, 0]);

  const { scrollYProgress: studioProgress } = useScroll({
    target: studioRef,
    offset: ['start start', 'end end'],
  });
  const studioSpring = useSpring(studioProgress, ANIMATION_CONFIG.spring);
  const studioTravel = useMotionValue(0);
  const studioX = useTransform([studioProgress, studioTravel], ([progress, distance]) => (
    -Math.min(Math.max(progress, 0), 1) * distance
  ));

  useEffect(() => {
    const rail = studioRailRef.current;
    const viewport = rail?.closest('.tn-sticky-inner');
    if (!rail || !viewport) return undefined;

    const updateTravel = () => {
      studioTravel.set(Math.max(0, rail.scrollWidth - viewport.clientWidth));
    };
    updateTravel();

    const observer = new ResizeObserver(updateTravel);
    observer.observe(rail);
    observer.observe(viewport);
    return () => observer.disconnect();
  }, [studioTravel]);

  const movePeek = (event) => {
    peekX.set(event.clientX);
    peekY.set(event.clientY);
    const bounds = event.currentTarget.getBoundingClientRect();
    const ratio = (event.clientX - bounds.left) / bounds.width - 0.5;
    peekRotate.set(Math.max(-4, Math.min(4, ratio * 8)));
  };

  const bookHref = (p) => (p?.id ? `/book/new?package=${p.id}` : '/book/new');

  return (
    <div className="tn">
      {preloaderVisible && (
        <motion.div className="tn-preloader" initial={{ opacity: 1 }} animate={{ opacity: 0 }} transition={{ delay: 0.85, duration: 0.35 }}>
          <span>0</span>
        </motion.div>
      )}
      <motion.div className="tn-progress" style={{ scaleX: progressScale }} aria-hidden="true" />
      <CursorFollower />

      <section className="tn-hero-stage" id="home" ref={heroRef}>
        <StickyStage height={ANIMATION_CONFIG.hero.height} className="tn-hero-sticky">
          <header className="tn-top tn-wrap">
            <a className="tn-brand" href="#home" data-cursor="Pesan"><span className="tn-mark">0</span>Titiknol Creative</a>
            <nav className="tn-nav" aria-label="Utama">
              <Link to="/layanan">Layanan</Link>
              <a href="#paket">Paket</a>
              <a href="#studio">Studio</a>
              <Link to={user ? '/dashboard' : '/login'}>{user ? 'Dashboard' : 'Masuk'}</Link>
              <Link to="/book/new" className="tn-solid" data-cursor="Pesan">Pesan sesi</Link>
            </nav>
          </header>
          <div className="tn-hero-media-wrap">
            <ScrollExpandMedia
              media={{ tone: 't3', alt: 'Placeholder foto hero Titiknol Creative' }}
              className="tn-hero-media"
              startHeight={ANIMATION_CONFIG.hero.startHeight}
              startWidth={ANIMATION_CONFIG.hero.startWidth}
              progress={heroProgress}
            />
          </div>
          <motion.div className="tn-hero-meta tn-wrap" style={prefersReducedMotion ? undefined : { opacity: heroMetaOpacity }}>
            <p>Studio foto di Yogyakarta untuk wisuda, prewedding, keluarga, produk, dan acara. Pesan jadwal dan bayar DP langsung dari website.</p>
            <a className="tn-cta" href="#paket" data-cursor="Pesan">Lihat paket</a>
          </motion.div>
          <motion.h1 className="tn-wrap tn-hero-wordmark" aria-label="Titiknol" style={prefersReducedMotion ? undefined : { opacity: heroWordmarkOpacity }}>
            {'Titiknol'.split('').map((letter, index) => (
              <motion.span
                key={`${letter}-${index}`}
                aria-hidden="true"
                initial={prefersReducedMotion ? false : { y: '105%' }}
                animate={{ y: 0 }}
                transition={{ duration: 1.1, delay: 0.2 + index * 0.07, ease: ANIMATION_CONFIG.ease }}
              >
                {letter}
              </motion.span>
            ))}
          </motion.h1>
        </StickyStage>
      </section>

      <section className="tn-statement tn-wrap" id="statement" ref={statementRef}>
        <StickyStage height={ANIMATION_CONFIG.statement.height} className="tn-statement-sticky">
          {MEDIA.map((item, index) => {
            return (
              <motion.div
                key={item.alt}
                className={`tn-statement-float tn-statement-float-${index + 1}`}
                initial={prefersReducedMotion ? false : { y: 24 + index * 18, rotate: -6 + index * 6 }}
                whileInView={prefersReducedMotion ? undefined : { y: 0, rotate: 0 }}
                transition={{ duration: 1, delay: index * 0.08, ease: ANIMATION_CONFIG.ease }}
                aria-hidden="true"
              >
                <div className={`tn-ph tn-${item.tone}`} />
              </motion.div>
            );
          })}
          <div className="tn-statement-copy">
            <WordReveal
              text="Kami tidak sekadar memotret. Kami membingkai momen yang ingin kamu ingat."
              as="p"
              className="tn-statement-words"
            />
            <small>Cukup pilih paket, tanggal, dan jam yang masih kosong. Sisanya kami urus di studio.</small>
          </div>
        </StickyStage>
      </section>

      <section className="tn-services tn-wrap" id="layanan" ref={servicesRef}>
        <StickyStage height="250svh" className="tn-services-sticky">
          <p className="tn-intro">Lima kebutuhan foto yang paling sering datang ke studio kami. Pilih yang paling dekat dengan ceritamu.</p>
          <div className="tn-svc">
            <motion.div
              key={SERVICES[svc][0]}
              className={`tn-thumb tn-ph tn-${SERVICES[svc][0]}`}
              initial={prefersReducedMotion ? false : { clipPath: 'inset(100% 0 0 0)', scale: 1.08 }}
              animate={{ clipPath: 'inset(0 0 0 0)', scale: 1 }}
              transition={{ duration: prefersReducedMotion ? 0 : ANIMATION_CONFIG.services.wipeDuration, ease: ANIMATION_CONFIG.ease }}
              aria-hidden="true"
            />
            <div>
              <ul>
                {SERVICES.map((service, index) => (
                  <motion.li
                    key={service[1]}
                    initial={prefersReducedMotion ? false : 'hidden'}
                    whileInView={prefersReducedMotion ? undefined : 'visible'}
                    viewport={{ once: true, amount: 0.2 }}
                    variants={{ hidden: {}, visible: { transition: { delayChildren: index * 0.08 } } }}
                  >
                    <button
                      aria-pressed={svc === index}
                      onMouseEnter={() => setSvc(index)}
                      onFocus={() => setSvc(index)}
                      onClick={() => setSvc(index)}
                      className={svc === index ? 'tn-active' : ''}
                    >
                      <motion.span variants={{ hidden: { y: '105%' }, visible: { y: 0, transition: { duration: 0.8, ease: ANIMATION_CONFIG.ease } } }}>
                        {service[1]}
                      </motion.span>
                    </button>
              </motion.li>
                ))}
              </ul>
              <p className="tn-desc" aria-live="polite">{SERVICES[svc][2]}</p>
            </div>
          </div>
        </StickyStage>
      </section>

      <motion.section
        className="tn-works tn-pkg tn-wrap"
        id="paket"
        ref={packageRef}
        style={prefersReducedMotion ? undefined : { borderTopLeftRadius: packageRadius, borderTopRightRadius: packageRadius, y: packageY }}
      >
        <div className="tn-head"><span>Paket foto</span><span>DP 50% saat pesan</span></div>
        <ol>
          {packages.map((p, index) => (
            <li key={p.id || p.name}>
              <Link
                to={bookHref(p)}
                data-cursor="Pesan"
                onMouseEnter={() => setPeek(TONES[index % 4])}
                onMouseLeave={() => setPeek(null)}
                onMouseMove={movePeek}
              >
                <small>DP {rupiah(Number(p.price) / 2)}</small>
                <b>{p.name}</b>
                <span className="tn-pr">{rupiah(p.price)}</span>
              </Link>
            </li>
          ))}
        </ol>
        <p className="tn-pkg-note">Durasi dan fasilitas berbeda di setiap paket. Detail lengkap tampil saat kamu memilih paket.</p>
        <motion.div
          className={`tn-peek tn-ph tn-${peek || 't1'} ${peek ? 'tn-on' : ''}`}
          style={{ x: peekSpringX, y: peekSpringY, rotate: peekSpringRotate }}
          aria-hidden="true"
        />
      </motion.section>

      <section className="tn-studio tn-wrap" id="studio" ref={studioRef}>
        <StickyStage height={ANIMATION_CONFIG.studio.height} className="tn-studio-sticky">
          <p className="tn-intro">Studio kami punya beberapa sudut dengan suasana berbeda. Geser untuk melihat.</p>
          <motion.div ref={studioRailRef} className="tn-rail" style={prefersReducedMotion ? undefined : { x: studioX }} tabIndex={0} aria-label="Sudut studio">
            {CORNERS.map((corner, index) => (
              <figure key={corner[1]}>
                <div className={`tn-ph tn-${corner[0]}`} data-cursor="Lihat" />
                <figcaption>
                  {corner[1]}
                  <span>{corner[2]}</span>
                </figcaption>
              </figure>
            ))}
          </motion.div>
          <div className="tn-studio-progress" aria-hidden="true">
            <span>01</span>
            <i><motion.b style={{ scaleX: studioProgress }} /></i>
            <span>04</span>
          </div>
        </StickyStage>
      </section>

      <section className="tn-flow" id="alur">
        <Marquee items={['Wisuda', 'Prewedding', 'Keluarga', 'Produk', 'Acara']} baseDuration={ANIMATION_CONFIG.marquee.baseDuration} />
        <div className="tn-wrap">
          <WordReveal
            text="Pesan jadwal tanpa chat bolak-balik."
            as="h2"
            className="tn-flow-title"
            split="word"
          />
          <ol className="tn-steps">
            {STEPS.map((step, index) => (
              <motion.li
                key={step[0]}
                initial={prefersReducedMotion ? false : { opacity: 0, y: 24 }}
                whileInView={prefersReducedMotion ? undefined : { opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.5 }}
                transition={{ duration: 0.8, delay: index * 0.1, ease: ANIMATION_CONFIG.ease }}
              >
                <i>{String(index + 1).padStart(2, '0')}</i>
                <b>{step[0]}</b>
                <p>{step[1]}</p>
              </motion.li>
            ))}
          </ol>
        </div>
      </section>

      <section className="tn-about tn-wrap" id="tentang">
        <WordReveal
          text="Studio untuk momen yang ingin kamu ingat."
          as="p"
          className="tn-about-statement"
          split="word"
        />
        <ScatterGallery media={MEDIA} className="tn-about-scatter" />
        <div className="tn-row">
          <div><CountUp value={packages.length} /> paket tersedia</div>
          <div>[REAL DATA] jumlah sesi</div>
          <div>[REAL DATA] tahun berdiri</div>
        </div>
      </section>

      <section className="tn-contact" id="kontak">
        <div className="tn-wrap">
          <div className="tn-lead">
            <WordReveal text="Siap memilih jadwal sesi fotomu?" as="h2" className="tn-contact-title" />
            <motion.div
              className="tn-mail-wrap"
              whileHover={prefersReducedMotion ? undefined : { x: 8, y: -4 }}
              transition={{ type: 'spring', ...ANIMATION_CONFIG.spring }}
            >
              <Link className="tn-mail" to="/book/new" data-cursor="Pesan">Pesan sekarang</Link>
            </motion.div>
          </div>
          <motion.div
            className="tn-cols"
            initial={prefersReducedMotion ? false : 'hidden'}
            whileInView={prefersReducedMotion ? undefined : 'visible'}
            variants={{ hidden: {}, visible: { transition: { staggerChildren: 0.08 } } }}
          >
            {[
              ['Email', 'hello@titiknolcreative.com', 'mailto:hello@titiknolcreative.com'],
              ['Media sosial', 'Instagram', 'https://instagram.com'],
            ].map(([label, text, href]) => (
              <motion.div key={label} variants={{ hidden: { opacity: 0, y: 16 }, visible: { opacity: 1, y: 0 } }}>
                {label}<a href={href}>{text}</a>
              </motion.div>
            ))}
            <motion.div variants={{ hidden: { opacity: 0, y: 16 }, visible: { opacity: 1, y: 0 } }}>
              Akun
              {user ? <Link to="/dashboard">Dashboard</Link> : (
                <>
                  <Link to="/login">Masuk</Link>
                  <Link to="/register">Daftar</Link>
                </>
              )}
            </motion.div>
            <motion.div variants={{ hidden: { opacity: 0, y: 16 }, visible: { opacity: 1, y: 0 } }}>
              Website<a href="https://titiknolcreative.id">titiknolcreative.id</a>
            </motion.div>
          </motion.div>
        </div>
        <GiantWordmark text="Titiknol" className="tn-wrap" />
        <div className="tn-foot tn-wrap">
          <span>© {new Date().getFullYear()} Titiknol Creative</span>
          <a href="#home">Kembali ke atas</a>
        </div>
      </section>
    </div>
  );
}
