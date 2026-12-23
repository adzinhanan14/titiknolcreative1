import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import gsap from 'gsap';
import ScrollTrigger from 'gsap/ScrollTrigger';
import { motion } from 'motion/react';
import ScrollVelocity from '../components/reactbits/ScrollVelocity';
import Magnet from '../components/reactbits/Magnet';
import Stars from '../components/Stars';
import BusinessData from '../components/BusinessData';
import TnShell from '../components/tn/TnShell';
import { Chars, Words } from '../components/tn/Chars';
import { useTn } from '../components/tn/context';
import TunnelGallery from '../components/tn/TunnelGallery';
import { isSupabaseConfigured } from '../lib/supabase';
import {
  fetchSiteImages, fetchPackages, fetchServices, fetchPortfolio, fetchTestimonials,
  subscribeToTables, rupiah, wasPrice, waLink, durationLabel,
} from '../lib/api';
import { useSettings } from '../lib/useSettings';
import { splitList } from '../lib/format';
import { landingPhoto, servicePhoto, withPackagePhotos } from '../lib/landingPhotos';

gsap.registerPlugin(ScrollTrigger);

/* ------------------------------------------------------------------
   Beranda sinematik (gelap) mengikuti video referensi.
   Semua foto bisa diganti admin; foto bawaannya ada di lib/landingPhotos.js:
   - Konten › Foto beranda: setiap posisi di halaman ini
   - Konten › Portofolio: lorong galeri dan halaman Portofolio
   - Layanan › foto layanan (panel layanan) dan foto paket (kartu paket)
   ------------------------------------------------------------------ */
const FALLBACK_POOL = [
  '/landing/work-01.jpg', '/landing/still-02.jpg', '/landing/work-04.jpg', '/landing/still-04.jpg',
  '/landing/work-03.jpg', '/landing/pkg-04.jpg', '/landing/still-07.jpg', '/landing/work-02.jpg',
  '/landing/still-06.jpg', '/landing/still-05.jpg', '/landing/still-08.jpg', '/landing/still-01.jpg',
];
const FALLBACK_SERVICES = [
  ['Prewedding', 'Indoor, outdoor, dan konsep custom yang dirancang bersama kalian.'],
  ['Wedding', 'Akad, resepsi, dan dokumentasi lengkap foto dan video.'],
  ['Studio Foto', 'Studio foto Jogja dengan latar dan cahaya yang siap pakai, buka 08:00 - 20:00.'],
  ['Wisuda', 'Sesi kelulusan di studio untuk kamu dan keluarga.'],
].map(([name, desc]) => ({ id: null, name, desc, img: servicePhoto({ name }) }));
const CHAPTERS = [
  ['Konsep', 'Setiap sesi dimulai dari mendengarkan. Kami menyusun konsep, lokasi, dan suasana yang benar-benar terasa seperti kalian.'],
  ['Cahaya', 'Cahaya dipilih dan diatur dengan sengaja, agar warna kulit, kain, dan ekspresi tampil hangat dan jujur.'],
  ['Kenangan', 'Hasil akhir dikurasi dan disunting satu per satu, siap disimpan lama setelah hari itu berlalu.'],
];
// Posisi kolase relatif terhadap tengah layar (vw/vh), lebar (vw), dan rotasi.
const COLLAGE = [
  { x: -30, y: -20, w: 13, r: -6 }, { x: 29, y: -23, w: 11, r: 5 }, { x: -23, y: 21, w: 12, r: 4 },
  { x: 31, y: 18, w: 14, r: -4 }, { x: -6, y: -33, w: 9, r: 3 }, { x: 10, y: 31, w: 10, r: -5 },
  { x: -40, y: 1, w: 9, r: 2 }, { x: 41, y: -3, w: 10, r: -3 },
];
const MARQUEE = ['prewedding', 'wedding', 'studio foto', 'fotomodel', 'wisuda', 'family'];
const STATEMENT = 'Ada momen yang hanya datang sekali. Kami menjaganya dalam foto, supaya bisa kalian datangi lagi kapan saja.';

const pad = (n) => String(n + 1).padStart(2, '0');

function Cta({ to, href, children, onClick }) {
  const cls = 'tn-cta';
  if (href) return <a className={cls} href={href} target="_blank" rel="noopener noreferrer">{children}</a>;
  if (onClick) return <button type="button" className={cls} onClick={onClick}>{children}</button>;
  return <Link className={cls} to={to}>{children}</Link>;
}

/** Beranda: kerangka bersama (header, menu, smooth scroll, footer) + isi beranda. */
export default function Home() {
  const [photos, setPhotos] = useState([]); // baris site_images yang terbit
  return (
    <TnShell footerImage={landingPhoto(photos, 'hero', 5)}>
      <BusinessData />
      <HomeContent photos={photos} onPhotos={setPhotos} />
    </TnShell>
  );
}

function HomeContent({ photos, onPhotos }) {
  const { reduce, scrollTo: scrollToTarget } = useTn();
  const root = useRef(null);
  const [ti, setTi] = useState(0);
  const [packages, setPackages] = useState([]);
  const [services, setServices] = useState([]);
  const [works, setWorks] = useState([]);
  const [testi, setTesti] = useState([]);
  /* ---------- Data Supabase + realtime ---------- */
  useEffect(() => {
    if (!isSupabaseConfigured) return undefined;
    let timer;
    const load = async () => {
      const r = await Promise.allSettled([
        fetchPackages(), fetchServices(), fetchPortfolio({ limit: 16 }), fetchTestimonials(), fetchSiteImages(),
      ]);
      if (r[0].status === 'fulfilled') setPackages(r[0].value);
      if (r[1].status === 'fulfilled') setServices(r[1].value);
      if (r[2].status === 'fulfilled') setWorks(r[2].value);
      if (r[3].status === 'fulfilled') setTesti(r[3].value);
      if (r[4].status === 'fulfilled') onPhotos(r[4].value);
    };
    const refresh = () => { clearTimeout(timer); timer = setTimeout(() => { void load(); }, 120); };
    void load();
    const unsubscribe = subscribeToTables(
      ['service_packages', 'services', 'portfolio_items', 'testimonials', 'site_images'],
      refresh,
      { channelName: 'public-home-catalog' },
    );
    return () => { clearTimeout(timer); unsubscribe(); };
  }, []);

  /* ---------- Data turunan ---------- */
  const photo = (section, i) => landingPhoto(photos, section, i + 1);
  const featured = [...works.filter((w) => w.is_featured), ...works.filter((w) => !w.is_featured)];
  const pool = featured.length ? featured.map((w) => w.image_url).filter(Boolean) : FALLBACK_POOL;
  const collage = COLLAGE.map((c, i) => ({ ...c, img: photo('collage', i) }));
  const chapters = CHAPTERS.map(([title, desc], i) => ({ title, desc, img: photo('chapter', i) }));
  const svcList = services.length
    ? services.slice(0, 6).map((x) => ({ id: x.id, name: x.name, desc: x.description, img: servicePhoto(x) }))
    : FALLBACK_SERVICES;
  const pkgs = withPackagePhotos(packages);

  /* ==================================================================
     A. Intro judul hero saat halaman dibuka (smooth scroll diurus TnShell).
     ================================================================== */
  useEffect(() => {
    const el = root.current;
    if (!el || reduce) return undefined;
    const ctx = gsap.context(() => {
      // Huruf judul muncul dari blur, kiri ke kanan
      gsap.from('.tn-hero-title .tn-c', { opacity: 0, filter: 'blur(14px)', yPercent: 30, duration: 1.4, ease: 'power3.out', stagger: 0.035, delay: 0.2 });
      gsap.from('.tn-hero-media img', { opacity: 0, scale: 1.12, duration: 1.8, ease: 'expo.out', delay: 0.35 });
      gsap.from('.tn-hero-sub span', { opacity: 0, y: 12, duration: 1, ease: 'power2.out', delay: 1 });
    }, el);
    return () => ctx.revert();
  }, [reduce]);

  /* ==================================================================
     B. Koreografi scroll. Dibangun ulang ketika jumlah data berubah.
     ================================================================== */
  useEffect(() => {
    const el = root.current;
    if (!el || reduce) return undefined;
    const q = (sel, scope = el) => Array.from(scope.querySelectorAll(sel));
    const pinStage = (trigger, stage) => ({ trigger, pin: stage, pinSpacing: false, start: 'top top', end: 'bottom bottom', scrub: true, invalidateOnRefresh: true });
    const charsIn = (scope) => ({ targets: q('.tn-c', scope), from: { opacity: 0, filter: 'blur(12px)' }, to: { opacity: 1, filter: 'blur(0px)', ease: 'none', stagger: 0.02 } });

    const ctx = gsap.context(() => {
      /* 1. Hero: foto membesar memenuhi layar, judul larut huruf demi huruf */
      // Target scroll (wadah) dipisah dari target intro (huruf, img, span) agar tidak saling menimpa.
      const heroMedia = () => el.querySelector('.tn-hero-media');
      gsap.timeline({ scrollTrigger: pinStage('.tn-hero', '.tn-hero-pin') })
        .fromTo('.tn-hero-title', { autoAlpha: 1, filter: 'blur(0px)', yPercent: 0 }, { autoAlpha: 0, filter: 'blur(14px)', yPercent: -25, ease: 'none', duration: 0.3, immediateRender: false }, 0)
        .fromTo('.tn-hero-sub', { autoAlpha: 1 }, { autoAlpha: 0, ease: 'none', duration: 0.15, immediateRender: false }, 0)
        .fromTo('.tn-hero-media', { scale: 1, y: 0, borderRadius: 14 }, {
          scale: () => { const m = heroMedia(); return Math.max(window.innerWidth / m.offsetWidth, window.innerHeight / m.offsetHeight) * 1.04; },
          y: () => { const m = heroMedia(); return el.querySelector('.tn-hero-pin').offsetHeight / 2 - (m.offsetTop + m.offsetHeight / 2); },
          borderRadius: 0, ease: 'power2.inOut', duration: 0.7, immediateRender: false,
        }, 0)
        .to('.tn-hero-shade', { opacity: 1, duration: 0.25, ease: 'none' }, 0.72)
        .set('.tn-hero-media', { autoAlpha: 0 }, 0.99);

      /* 2. Kalimat + kolase foto yang berdatangan lalu menyatu menjadi satu foto penuh */
      const tiles = q('.tn-tile');
      gsap.set(tiles, { xPercent: -50, yPercent: -50 });
      const ctl = gsap.timeline({ scrollTrigger: pinStage('.tn-collage', '.tn-collage-pin') });
      ctl.fromTo(q('.tn-collage-text .tn-c'), { opacity: 0, filter: 'blur(10px)' }, { opacity: 1, filter: 'blur(0px)', stagger: 0.01, duration: 0.6, ease: 'none' }, 0);
      tiles.forEach((t, i) => {
        const c = COLLAGE[i];
        ctl.fromTo(t, { x: `${c.x * 0.3}vw`, y: '70vh', rotate: c.r * 3, scale: 0.6, opacity: 0 },
          { x: `${c.x}vw`, y: `${c.y}vh`, rotate: c.r, scale: 1, opacity: 1, duration: 0.9, ease: 'power2.out' }, 0.4 + i * 0.22);
      });
      const gather = 0.4 + tiles.length * 0.22 + 0.6;
      ctl.to(tiles, { x: 0, y: 0, rotate: 0, scale: 0.4, opacity: 0, duration: 0.8, ease: 'power2.in', stagger: 0.03 }, gather)
        .to('.tn-collage-text', { opacity: 0, filter: 'blur(8px)', duration: 0.5 }, gather)
        // Foto membesar lewat clip-path + scale (bukan width/height) supaya tata letak tidak dihitung ulang tiap frame
        .fromTo('.tn-collage-focus', { opacity: 0 }, { opacity: 1, duration: 0.3 }, gather + 0.3)
        .fromTo('.tn-collage-focus', { clipPath: 'inset(36% 40% 36% 40% round 10px)' }, { clipPath: 'inset(0% 0% 0% 0% round 0px)', duration: 1, ease: 'power2.inOut' }, gather + 0.5)
        .fromTo('.tn-collage-focus img', { scale: 0.3 }, { scale: 1, duration: 1, ease: 'power2.inOut' }, gather + 0.5)
        .to('.tn-collage-focus img', { scale: 1.08, duration: 1.6, ease: 'none' }, gather + 1.5)
        .fromTo('.tn-collage-focus .tn-focus-shade', { opacity: 0 }, { opacity: 1, duration: 0.6 }, gather + 1.3)
        .fromTo(q('.tn-approach-title .tn-c'), { opacity: 0, filter: 'blur(12px)' }, { opacity: 1, filter: 'blur(0px)', stagger: 0.03, duration: 0.8, ease: 'none' }, gather + 1.5)
        .fromTo('.tn-approach-bottom', { opacity: 0, y: 30 }, { opacity: 1, y: 0, duration: 0.6 }, gather + 2.1)
        .to({}, { duration: 0.9 });

      /* 4. Chapter 01–03: latar blur berganti, kartu foto terbuka, judul berganti */
      const cards = q('.tn-ch-card'); const bgs = q('.tn-ch-bg'); const texts = q('.tn-ch-text'); const nums = q('.tn-ch-num');
      gsap.set(cards.slice(1), { clipPath: 'inset(100% 0% 0% 0%)' });
      gsap.set(bgs.slice(1), { opacity: 0 });
      texts.forEach((t, i) => { if (i) gsap.set(q('.tn-c, .tn-ch-desc, .tn-cta', t), { opacity: 0 }); });
      const chl = gsap.timeline({ scrollTrigger: pinStage('.tn-chapters', '.tn-chapters-pin') });
      chl.fromTo(q('.tn-c', texts[0]), { opacity: 0, filter: 'blur(12px)' }, { opacity: 1, filter: 'blur(0px)', stagger: 0.03, duration: 0.5, ease: 'none' }, 0);
      for (let i = 1; i < texts.length; i += 1) {
        const at = i * 1.2;
        chl.to(q('.tn-c', texts[i - 1]), { opacity: 0, filter: 'blur(12px)', stagger: 0.01, duration: 0.35, ease: 'none' }, at)
          .to(q('.tn-ch-desc, .tn-cta', texts[i - 1]), { opacity: 0, duration: 0.25 }, at)
          .to(cards[i], { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.6, ease: 'power2.inOut' }, at)
          .fromTo(cards[i].querySelector('img'), { scale: 1.25 }, { scale: 1, duration: 0.8, ease: 'power2.out' }, at)
          .to(bgs[i], { opacity: 1, duration: 0.6, ease: 'none' }, at)
          .to(nums[i - 1], { opacity: 0, duration: 0.2 }, at)
          .fromTo(nums[i], { opacity: 0 }, { opacity: 1, duration: 0.2 }, at + 0.2)
          .fromTo(q('.tn-c', texts[i]), { opacity: 0, filter: 'blur(12px)' }, { opacity: 1, filter: 'blur(0px)', stagger: 0.03, duration: 0.5, ease: 'none' }, at + 0.35)
          .to(q('.tn-ch-desc, .tn-cta', texts[i]), { opacity: 1, duration: 0.3 }, at + 0.6);
      }
      chl.to({}, { duration: 0.6 });

      /* 5. Kalimat besar: kata menyala dari rose redup ke putih */
      gsap.fromTo(q('.tn-statement .tn-wd'), { opacity: 0.16, color: '#D81F26' }, {
        opacity: 1, color: '#FFFFFF', stagger: 0.1, ease: 'none',
        scrollTrigger: { trigger: '.tn-statement-text', start: 'top 80%', end: 'bottom 40%', scrub: true },
      });
      gsap.fromTo('.tn-statement-media', { yPercent: 25 }, { yPercent: -15, ease: 'none', scrollTrigger: { trigger: '.tn-statement', start: 'top bottom', end: 'bottom top', scrub: true } });

      /* 6. Panel layanan bertumpuk: tiap panel di-pin, panel berikutnya naik menutupinya */
      const panels = q('.tn-panel');
      panels.forEach((p, i) => {
        if (i < panels.length - 1) ScrollTrigger.create({ trigger: p, start: 'top top', end: 'bottom top', pin: p.querySelector('.tn-panel-inner'), pinSpacing: false });
        const t = charsIn(p.querySelector('.tn-panel-title'));
        gsap.fromTo(t.targets, t.from, { ...t.to, stagger: 0.04, scrollTrigger: { trigger: p, start: 'top 75%', end: 'top 15%', scrub: true } });
        gsap.fromTo(p.querySelector('.tn-panel-media img'), { scale: 1.25 }, { scale: 1, ease: 'none', scrollTrigger: { trigger: p, start: 'top bottom', end: 'top top', scrub: true } });
        gsap.fromTo(q('.tn-panel-desc, .tn-panel .tn-cta, .tn-panel-kicker', p), { opacity: 0, y: 20 }, { opacity: 1, y: 0, stagger: 0.08, ease: 'none', scrollTrigger: { trigger: p, start: 'top 45%', end: 'top 10%', scrub: true } });
      });

      /* 7. Satu kata → foto selebar layar naik dari bawah, bergeser dari langit ke orangnya → judul penuh */
      gsap.timeline({ scrollTrigger: pinStage('.tn-ends', '.tn-ends-pin') })
        .fromTo('.tn-ends-word .tn-c', { opacity: 0, filter: 'blur(14px)' }, { opacity: 1, filter: 'blur(0px)', stagger: 0.05, duration: 0.4, ease: 'none' }, 0)
        .fromTo('.tn-ends-media', { yPercent: 115 }, { yPercent: 0, duration: 1.2, ease: 'none' }, 0.3)
        .fromTo('.tn-ends-media img', { objectPosition: '50% 12%' }, { objectPosition: '50% 100%', duration: 1.3, ease: 'power1.inOut' }, 1.3)
        .to('.tn-ends-word .tn-c', { opacity: 0, filter: 'blur(14px)', stagger: 0.04, duration: 0.4, ease: 'none' }, 0.7)
        .to('.tn-ends-media', { yPercent: -100, duration: 1, ease: 'power1.inOut' }, 2.7)
        .fromTo('.tn-ends-title .tn-c', { opacity: 0, filter: 'blur(14px)' }, { opacity: 1, filter: 'blur(0px)', stagger: 0.04, duration: 0.6, ease: 'none' }, 3.25)
        .fromTo('.tn-ends-sub', { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.4 }, 3.65)
        .to({}, { duration: 0.4 });

      /* 8. Karya sebelumnya & Paket: foto full-bleed mengecil ke ukuran, judul huruf demi huruf */
      q('.tn-feature').forEach((f) => {
        gsap.fromTo(f.querySelector('.tn-feature-media img'), { scale: 1.3 }, { scale: 1, ease: 'none', scrollTrigger: { trigger: f, start: 'top bottom', end: 'bottom bottom', scrub: true } });
        const t = charsIn(f.querySelector('.tn-feature-title'));
        gsap.fromTo(t.targets, t.from, { ...t.to, stagger: 0.04, scrollTrigger: { trigger: f, start: 'top 55%', end: 'top 0%', scrub: true } });
        gsap.fromTo(q('.tn-feature-sub, .tn-feature .tn-cta', f), { opacity: 0, y: 16 }, { opacity: 1, y: 0, stagger: 0.1, duration: 1, ease: 'power3.out', scrollTrigger: { trigger: f, start: 'top 25%' } });
      });

      // 9. Penutup dianimasikan oleh TnFooter di kerangka bersama (TnShell).
    }, el);

    // Jangan refresh ScrollTrigger tiap foto selesai dimuat: scroll jadi tersendat. Semua bingkai foto sudah
    // punya ukuran tetap, dan perubahan tinggi halaman sudah dipantau ScrollSmoother.
    return () => ctx.revert();
  }, [reduce, pool.length, svcList.length, pkgs.length, testi.length]);

  /* ---------- Testimoni berganti otomatis ---------- */
  useEffect(() => {
    if (reduce || testi.length < 2) return undefined;
    const id = setInterval(() => setTi((i) => (i + 1) % Math.min(testi.length, 6)), 6000);
    return () => clearInterval(id);
  }, [reduce, testi.length, ti]);

  return (
    <main id="tn-main" ref={root}>
      {/* 1. Hero */}
      <section className="tn-hero" id="home" aria-label="Pembuka">
        <div className="tn-hero-pin">
          <h1 className="tn-hero-title tn-serif"><Chars lines={['Momen Berlalu,', 'Foto Tetap Tinggal']} /></h1>
          <div className="tn-hero-media" data-cursor="view"><img src={photo('hero', 0)} alt="Karya titiknol creative" fetchPriority="high" /></div>
          <div className="tn-hero-shade" aria-hidden="true" />
          <p className="tn-hero-sub"><span>Studio foto prewedding, wedding, dan potret di Yogyakarta, sejak 2012.</span></p>
        </div>
      </section>

      {/* 2. Kalimat + kolase */}
      <section className="tn-collage" id="cerita" aria-label="Tentang kami">
        <div className="tn-collage-pin">
          <p className="tn-collage-text tn-serif"><Chars lines={['Kami Tidak Sekadar Memotret', 'Kami Menyimpan Cerita Kalian']} /></p>
          {collage.map((c, i) => (
            <div className="tn-tile" key={i} style={{ '--w': c.w }} aria-hidden="true"><img src={c.img} alt="" loading="lazy" /></div>
          ))}
          <div className="tn-collage-focus" aria-hidden="true"><img src={photo('hero', 1)} alt="" loading="lazy" /><span className="tn-focus-shade" /></div>
          {/* 3. Cara kami: foto yang membesar menjadi latarnya (transisi menyatu seperti video referensi) */}
          <div className="tn-approach" id="cara" role="group" aria-labelledby="tn-approach-title">
            <h2 className="tn-approach-title tn-serif" id="tn-approach-title"><Chars lines={['Cara Kami', 'di Setiap Sesi']} /></h2>
            <div className="tn-approach-bottom">
              <div className="tn-approach-marquee" aria-hidden="true">
                <ScrollVelocity
                  texts={[MARQUEE.join('  ·  ')]}
                  velocity={30}
                  numCopies={4}
                  separator="·"
                  className="tn-marquee-text"
                  parallaxClassName="tn-marquee-parallax"
                  scrollerClassName="tn-marquee-scroller"
                  respectReducedMotion={reduce}
                />
              </div>
              <div className="tn-approach-side">
                <p>Setiap detail dirancang dengan sengaja: konsep, lokasi, cahaya, hingga penyuntingan. Semuanya disesuaikan dengan cerita dan karakter kalian.</p>
                <Cta to="/book/new">Mulai sesi kalian</Cta>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Chapter 01–03 */}
      <section className="tn-chapters" id="proses" aria-label="Proses kami">
        <div className="tn-chapters-pin">
          {chapters.map((c, i) => <div className="tn-ch-bg" key={`bg${i}`} style={{ backgroundImage: `url("${c.img}")` }} aria-hidden="true" />)}
          <div className="tn-ch-shade" aria-hidden="true" />
          <div className="tn-ch-cards" data-cursor="view">
            {chapters.map((c, i) => <div className="tn-ch-card" key={`c${i}`}><img src={c.img} alt={c.title} loading="lazy" /></div>)}
          </div>
          {chapters.map((c, i) => (
            <div className={`tn-ch-text tn-ch-text-${i}`} key={`t${i}`}>
              <h3 className="tn-serif"><Chars text={c.title} /></h3>
              <p className="tn-ch-desc">{c.desc}</p>
              <Cta to="/book/new">Mulai sesi kalian</Cta>
            </div>
          ))}
          <div className="tn-ch-nums" aria-hidden="true">
            {chapters.map((c, i) => <span className="tn-ch-num" key={`n${i}`} style={{ opacity: i ? 0 : 1 }}>{pad(i)} / {pad(chapters.length - 1)}</span>)}
          </div>
        </div>
      </section>

      {/* 5. Kalimat besar */}
      <section className="tn-statement" aria-label="Prinsip kami">
        <p className="tn-statement-text tn-serif"><Words text={STATEMENT} /></p>
        <div className="tn-statement-side">
          <p>Foto yang baik bukan hanya indah dilihat. Ia membawa kembali suasana, suara, dan rasa saat momen itu terjadi.</p>
          <Cta to="/tentang">Tentang kami</Cta>
        </div>
        <div className="tn-statement-media" data-cursor="view"><img src={photo('statement', 0)} alt="Detail karya titiknol creative" loading="lazy" /></div>
      </section>

      {/* 6. Panel layanan bertumpuk */}
      <section className="tn-panels" id="layanan" aria-label="Layanan">
        {svcList.map((x, i) => (
          <article className="tn-panel" key={x.id || x.name}>
            {/* Yang di-pin adalah .tn-panel-inner, bukan <article>, agar React tetap bisa mengganti panel saat data berubah */}
            <div className="tn-panel-inner">
            <div className="tn-panel-text">
              <p className="tn-panel-kicker">{pad(i)} — Layanan</p>
              <h2 className="tn-panel-title tn-serif"><Chars text={x.name} /></h2>
              {x.desc && <p className="tn-panel-desc">{x.desc}</p>}
              <Cta to={x.id ? `/layanan/${x.id}` : '/layanan'}>Lihat detail layanan</Cta>
            </div>
            <div className="tn-panel-media" data-cursor="view"><img src={x.img} alt={x.name} loading="lazy" /></div>
            </div>
          </article>
        ))}
      </section>

      {/* 7. Momen → Momen yang Tetap Hidup */}
      <section className="tn-ends" aria-label="Momen yang tetap hidup">
        <div className="tn-ends-pin">
          <p className="tn-ends-word tn-serif" aria-hidden="true"><Chars text="Momen" /></p>
          <div className="tn-ends-media" aria-hidden="true"><img src={photo('hero', 2)} alt="" loading="lazy" /></div>
          <div className="tn-ends-copy">
            <h2 className="tn-ends-title tn-serif"><Chars text="Momen yang Tetap Hidup" /></h2>
            <p className="tn-ends-sub">Tawa, tatapan, dan pelukan di hari itu kami simpan dalam satu foto, siap kalian ceritakan lagi bertahun-tahun kemudian.</p>
          </div>
        </div>
      </section>

      {/* 7b. Lorong galeri 3D (latar terang) */}
      <TunnelGallery
        images={pool}
        text="Konsep, cahaya, dan penyuntingan kami rancang bersama kalian, dari sesi pertama sampai album terakhir."
      />

      {/* 8a. Karya sebelumnya */}
      <section className="tn-feature" id="karya" aria-labelledby="tn-karya-title">
        <div className="tn-feature-media" data-cursor="view"><img src={photo('works', 0)} alt="Karya sebelumnya titiknol creative" loading="lazy" /></div>
        <div className="tn-feature-copy">
          <h2 className="tn-feature-title tn-serif" id="tn-karya-title"><Chars text="Karya Sebelumnya" /></h2>
          <p className="tn-feature-sub">Kumpulan sesi prewedding, wedding, dan potret yang lahir dari cerita setiap klien.</p>
          <Cta to="/portofolio">Jelajahi portofolio</Cta>
        </div>
      </section>

      {/* 8b. Paket (alur pembelian tetap: Pilih paket → /book/new?package=) */}
      <section className="tn-feature tn-feature-pkg" id="paket" aria-labelledby="tn-paket-title">
        <div className="tn-feature-media"><img src={photo('hero', 3)} alt="Studio titiknol creative" loading="lazy" /></div>
        <div className="tn-feature-copy">
          <h2 className="tn-feature-title tn-serif" id="tn-paket-title"><Chars text="Paket Tersedia" /></h2>
          <p className="tn-feature-sub">Harga transparan. Bayar DP 50% untuk mengunci jadwal, sisanya dilunasi sebelum hari sesi.</p>
          <Cta to="/layanan">Lihat semua layanan &amp; harga</Cta>
        </div>
      </section>
      <section className="tn-pkgs-wrap" aria-label="Daftar paket">
        {pkgs.length ? (
          <div className="tn-pkgs">
            {pkgs.map((p, i) => (
              <motion.article
                className="tn-pkg"
                key={p.id}
                initial={reduce ? false : { opacity: 0, y: 70 }}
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
                      {splitList(p.facilities).slice(0, 4).map((f) => <li key={f}>{f}</li>)}
                      {!p.facilities && p.description && <li>{p.description}</li>}
                    </ul>
                  )}
                  <Magnet padding={50} magnetStrength={3} respectReducedMotion={reduce} wrapperClassName="tn-magnet">
                    <Link className="tn-btn tn-btn-plum" to={`/book/new?package=${p.id}`}>Pilih paket</Link>
                  </Magnet>
                </div>
              </motion.article>
            ))}
          </div>
        ) : <p className="tn-muted">Paket akan tampil di sini setelah database terhubung.</p>}
        <ContactCta />
      </section>

      {/* Testimoni (hanya bila ada data asli dari admin) */}
      {testi.length > 0 && (
        <section className="tn-testi" aria-labelledby="tn-testi-label">
          <p className="tn-kicker" id="tn-testi-label">Kata mereka</p>
          <div className="tn-testi-stage" aria-live="polite">
            {testi.slice(0, 6).map((t, i) => (
              <figure key={t.id} className={`tn-testi-item${i === ti ? ' is-active' : ''}`}>
                {t.rating && <Stars value={t.rating} size={18} />}
                <blockquote className="tn-testi-quote tn-serif">“{t.quote}”</blockquote>
                <figcaption className="tn-testi-cite">{t.customer_name}{t.role_label ? ` · ${t.role_label}` : ''}</figcaption>
              </figure>
            ))}
          </div>
          {testi.length > 1 && (
            <div className="tn-testi-dots" role="group" aria-label="Pilih testimoni">
              {testi.slice(0, 6).map((t, i) => (
                <button key={t.id} type="button" className="tn-testi-dot" aria-label={`Testimoni ${i + 1}`} aria-current={i === ti} onClick={() => setTi(i)} />
              ))}
            </div>
          )}
        </section>
      )}
    </main>
  );
}

/* Ajakan konsultasi setelah daftar paket: langsung ke WhatsApp studio. */
function ContactCta() {
  const s = useSettings();
  const studio = s.studio_name || 'titiknol creative';
  const href = s.wa_number
    ? waLink(s.wa_number, `Halo ${studio}, saya ingin konsultasi paket foto. Boleh dibantu info jadwal dan detail paketnya?`)
    : null;
  return (
    <div className="tn-cta-wa">
      <div>
        <p className="tn-kicker">Masih bingung pilih paket?</p>
        <h3 className="tn-serif">Konsultasi gratis dengan tim kami</h3>
        <p className="tn-muted">Ceritakan konsep, tanggal, dan lokasi impianmu. Kami bantu pilihkan paket yang paling pas.</p>
      </div>
      {href ? (
        <a className="tn-btn tn-btn-wa" href={href} target="_blank" rel="noopener noreferrer">
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8s-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.3-.4.8-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a.9.9 0 0 0-.7.3 2.8 2.8 0 0 0-.9 2.1 4.9 4.9 0 0 0 1 2.6 11.2 11.2 0 0 0 4.3 3.8c1.6.7 2.2.7 3 .6a2.6 2.6 0 0 0 1.7-1.2 2.1 2.1 0 0 0 .2-1.2c-.1-.1-.3-.2-.5-.3Z"/></svg>
          Hubungi kami via WhatsApp
        </a>
      ) : (
        <Link className="tn-btn tn-btn-wa" to="/kontak">Hubungi kami</Link>
      )}
    </div>
  );
}
