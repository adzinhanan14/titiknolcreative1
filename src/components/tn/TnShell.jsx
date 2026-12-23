import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import gsap from 'gsap';
import ScrollTrigger from 'gsap/ScrollTrigger';
import ScrollSmoother from 'gsap/ScrollSmoother';
import { MotionConfig } from 'motion/react';
import Magnet from '../reactbits/Magnet';
import { Chars } from './Chars';
import { TnContext } from './context';
import { motionOff, motionSoft } from '../../lib/motionConfig';
import { useAuth } from '../../context/AuthContext';
import { useSettings } from '../../lib/useSettings';
import { waLink } from '../../lib/api';
import { igAccounts, igHandle } from '../../lib/social';
import StudioMap, { mapsLink } from './StudioMap';
import './tn-theme.css';

gsap.registerPlugin(ScrollTrigger, ScrollSmoother);

const NAV = [
  ['/', 'Beranda'], ['/portofolio', 'Portofolio'], ['/layanan', 'Layanan & Harga'], ['/tentang', 'Tentang'], ['/kontak', 'Kontak'],
];

/**
 * Kerangka bersama semua halaman publik (tema sinematik gelap):
 * header (Instagram + Pesan sesi · logo · Menu), menu overlay plum, ScrollSmoother,
 * kursor kustom, dan footer "Abadikan Momen". Halaman hanya dirender setelah
 * ScrollSmoother siap, supaya semua ScrollTrigger di halaman memakai smoother yang benar.
 */
export default function TnShell({ children, footerImage = '/landing/hero.jpg' }) {
  const s = useSettings();
  const { user, isAdmin } = useAuth();
  const [reduce] = useState(() => motionOff());
  const [soft] = useState(() => motionSoft());
  const [finePointer] = useState(() => window.matchMedia('(hover: hover) and (pointer: fine)').matches);
  const [ready, setReady] = useState(reduce);
  const [menuOpen, setMenuOpen] = useState(false);
  const smootherRef = useRef(null);
  const rootRef = useRef(null);

  /* ---------- Tema & smooth scroll ---------- */
  useEffect(() => {
    document.body.classList.add('tn-home-page');
    document.documentElement.classList.add('tn-smooth');
    document.documentElement.classList.toggle('tn-motion-off', reduce);
    let smoother = null;
    if (!reduce) {
      smoother = ScrollSmoother.create({ wrapper: '#tn-smooth-wrapper', content: '#tn-smooth-content', smooth: soft ? 0.5 : 1.2, smoothTouch: 0 });
      smootherRef.current = smoother;
      smoother.scrollTo(0, false);
      setReady(true);
    } else {
      window.scrollTo(0, 0);
    }
    return () => {
      smoother?.kill();
      smootherRef.current = null;
      document.body.classList.remove('tn-home-page');
      document.documentElement.classList.remove('tn-smooth', 'tn-motion-off');
    };
  }, [reduce, soft]);

  const scrollTo = useCallback((target) => {
    const sm = smootherRef.current;
    const el = typeof target === 'string' ? document.querySelector(target) : target;
    if (sm) sm.scrollTo(el ?? 0, true, 'top top');
    else if (el) el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });
    else window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
  }, [reduce]);
  const ctxValue = useMemo(() => ({ reduce, soft, scrollTo, smoother: smootherRef }), [reduce, soft, scrollTo]);

  /* ---------- Kursor kustom (pointer presisi) ---------- */
  useEffect(() => {
    const el = rootRef.current;
    if (!el || reduce || !finePointer) return undefined;
    const html = document.documentElement;
    html.classList.add('tn-has-cursor');
    const cursor = el.querySelector('.tn-cursor');
    const cx = gsap.quickTo(cursor, 'x', { duration: 0.35, ease: 'power3.out' });
    const cy = gsap.quickTo(cursor, 'y', { duration: 0.35, ease: 'power3.out' });
    const onMove = (e) => {
      cx(e.clientX); cy(e.clientY);
      const t = e.target instanceof Element ? e.target : null;
      cursor.classList.toggle('is-view', !!t?.closest('[data-cursor="view"]'));
    };
    const onLeave = () => cursor.classList.add('is-hidden');
    const onEnter = () => cursor.classList.remove('is-hidden');
    window.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerleave', onLeave);
    document.addEventListener('pointerenter', onEnter);
    return () => {
      html.classList.remove('tn-has-cursor');
      window.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerleave', onLeave);
      document.removeEventListener('pointerenter', onEnter);
    };
  }, [reduce, finePointer]);

  /* ---------- Menu overlay: animasi, fokus, Escape ---------- */
  const menuRef = useRef(null);
  const menuBtnRef = useRef(null);
  const wasOpen = useRef(false);
  useEffect(() => {
    const menu = menuRef.current;
    if (!menu) return undefined;
    const links = Array.from(menu.querySelectorAll('a, button'));
    const sm = smootherRef.current;
    if (menuOpen) {
      wasOpen.current = true;
      sm?.paused(true);
      if (reduce) gsap.set(menu, { visibility: 'visible', clipPath: 'inset(0% 0% 0% 0%)' });
      else {
        gsap.killTweensOf(menu);
        gsap.set(menu, { visibility: 'visible' });
        gsap.timeline()
          .fromTo(menu, { clipPath: 'inset(0% 0% 100% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.9, ease: 'expo.inOut' })
          .fromTo(menu.querySelectorAll('.tn-menu-list a'), { yPercent: 110, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.9, ease: 'expo.out', stagger: 0.06 }, '-=0.35')
          .fromTo(menu.querySelector('.tn-menu-foot'), { opacity: 0 }, { opacity: 1, duration: 0.5 }, '-=0.6');
      }
      const t = setTimeout(() => links[0]?.focus(), reduce ? 0 : 450);
      const onKey = (e) => {
        if (e.key === 'Escape') { e.preventDefault(); setMenuOpen(false); }
        if (e.key === 'Tab') {
          const f = [menuBtnRef.current, ...links];
          const i = f.indexOf(document.activeElement);
          if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); }
          else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
        }
      };
      document.addEventListener('keydown', onKey);
      return () => { clearTimeout(t); document.removeEventListener('keydown', onKey); };
    }
    // Hanya tutup + kembalikan fokus bila menu memang pernah dibuka (aman untuk React StrictMode).
    if (!wasOpen.current) return undefined;
    wasOpen.current = false;
    sm?.paused(false);
    if (reduce) gsap.set(menu, { visibility: 'hidden', clipPath: 'inset(0% 0% 100% 0%)' });
    else {
      gsap.killTweensOf(menu);
      gsap.to(menu, { clipPath: 'inset(0% 0% 100% 0%)', duration: 0.7, ease: 'expo.inOut', onComplete: () => gsap.set(menu, { visibility: 'hidden' }) });
    }
    menuBtnRef.current?.focus();
    return undefined;
  }, [menuOpen, reduce]);

  const accountLink = user ? (isAdmin ? ['/admin', 'Dashboard admin'] : ['/dashboard', 'Pesanan saya']) : ['/login', 'Masuk'];
  const igHref = igAccounts(s)[0].href;

  return (
    <TnContext.Provider value={ctxValue}>
      <MotionConfig reducedMotion={reduce ? 'user' : 'never'}>
        <div className="tn-home site" ref={rootRef}>
          <a className="tn-skip" href="#tn-main">Langsung ke konten</a>

          <header className="tn-header">
            <div className="tn-header-left">
              <a href={igHref} target="_blank" rel="noopener noreferrer" aria-label="Instagram titiknol creative"><IgIcon /></a>
              <Link to="/book/new" className="tn-header-book">Pesan sesi</Link>
            </div>
            <Link to="/" className="tn-brand" aria-label="titiknol creative, beranda">
              <img src="/landing/logo.png" alt="" width="1200" height="222" />
            </Link>
            <button ref={menuBtnRef} type="button" className={`tn-menu-btn${menuOpen ? ' is-open' : ''}`} aria-expanded={menuOpen} aria-controls="tn-menu" onClick={() => setMenuOpen((v) => !v)}>
              <span>{menuOpen ? 'Tutup' : 'Menu'}</span><span className="tn-menu-lines" aria-hidden="true" />
            </button>
          </header>

          <nav className="tn-menu" id="tn-menu" ref={menuRef} aria-label="Menu utama" aria-hidden={!menuOpen} inert={!menuOpen}>
            <ul className="tn-menu-list">
              {NAV.map(([to, label], i) => (
                <li key={to}>
                  <NavLink to={to} end={to === '/'} onClick={() => setMenuOpen(false)} className={({ isActive }) => (isActive ? 'is-active' : '')}>
                    <span>{String(i + 1).padStart(2, '0')}</span>{label}
                  </NavLink>
                </li>
              ))}
            </ul>
            <div className="tn-menu-foot">
              <div className="tn-menu-actions">
                <Link to="/book/new" className="tn-btn tn-btn-light">Pesan sesi</Link>
                <Link to={accountLink[0]} className="tn-btn tn-btn-ghost">{accountLink[1]}</Link>
              </div>
              <p>Setiap cerita indah bermula dari titik nol.</p>
            </div>
          </nav>

          <div id="tn-smooth-wrapper">
            <div id="tn-smooth-content">
              {ready && (
                <>
                  {children}
                  <TnFooter image={footerImage} settings={s} accountLink={accountLink} reduce={reduce} onTop={() => scrollTo(0)} />
                </>
              )}
            </div>
          </div>

          <div className="tn-cursor" aria-hidden="true"><span>Lihat</span></div>
        </div>
      </MotionConfig>
    </TnContext.Provider>
  );
}

/** Penutup "Abadikan Momen" yang sama di semua halaman. */
function TnFooter({ image, settings: s, accountLink, reduce, onTop }) {
  const ref = useRef(null);
  const email = s.studio_email || 'project.titiknollcreative@gmail.com';
  const place = s.maps_query || s.studio_address;
  const social = [['TikTok', s.tiktok_url], ['YouTube', s.youtube_url]].filter(([, href]) => href);
  const waHref = s.wa_number ? waLink(s.wa_number, `Halo ${s.studio_name || 'titiknol creative'}, saya mau tanya info pricelist.`) : null;
  useEffect(() => {
    const el = ref.current;
    if (!el || reduce) return undefined;
    const ctx = gsap.context(() => {
      gsap.fromTo(el.querySelectorAll('.tn-footer-title .tn-c'), { opacity: 0, filter: 'blur(12px)' }, {
        opacity: 1, filter: 'blur(0px)', stagger: 0.04, ease: 'none',
        scrollTrigger: { trigger: el, start: 'top 80%', end: 'top 25%', scrub: true },
      });
      gsap.fromTo(el.querySelector('.tn-footer-media'), { yPercent: 30, opacity: 0.2 }, {
        yPercent: 0, opacity: 1, ease: 'none',
        scrollTrigger: { trigger: el, start: 'top 80%', end: 'center center', scrub: true },
      });
    }, el);
    return () => ctx.revert();
  }, [reduce]);
  return (
    <footer className="tn-footer" id="kontak-footer" ref={ref} aria-labelledby="tn-footer-title">
      <p className="tn-kicker">Siap memulai cerita kalian?</p>
      <h2 className="tn-footer-title tn-serif" id="tn-footer-title"><Chars lines={['Abadikan', 'Momen Kalian']} /></h2>
      <Magnet padding={70} magnetStrength={3} respectReducedMotion={reduce} wrapperClassName="tn-magnet">
        <Link className="tn-btn tn-btn-plum" to="/book/new">Pesan sesi sekarang</Link>
      </Magnet>
      <div className="tn-footer-media" aria-hidden="true"><img src={image} alt="" loading="lazy" /></div>
      <div className="tn-footer-place">
        <StudioMap query={place} />
        <div className="tn-footer-studio">
          <h3>Studio kami</h3>
          <p>{s.studio_address || 'Yogyakarta, Indonesia'}</p>
          <p className="tn-footer-hours">{s.open_hours || 'Setiap hari, 08.00–20.00 WIB'}</p>
          {place && <a className="tn-cta" href={mapsLink(place)} target="_blank" rel="noopener noreferrer">Petunjuk arah</a>}
        </div>
      </div>
      <div className="tn-footer-grid">
        <div>
          <h3>Kontak</h3>
          <ul>
            <li>{waHref ? <a className="tn-link" href={waHref} target="_blank" rel="noopener noreferrer">WhatsApp +{s.wa_number}</a> : <Link className="tn-link" to="/kontak">Hubungi kami</Link>}</li>
            <li><a className="tn-link" href={`mailto:${email}`}>{email}</a></li>
          </ul>
        </div>
        <nav aria-label="Halaman">
          <h3>Jelajahi</h3>
          <ul>{NAV.map(([to, label]) => <li key={to}><Link className="tn-link" to={to}>{label}</Link></li>)}</ul>
        </nav>
        <div>
          <h3>Pesanan</h3>
          <ul>
            <li><Link className="tn-link" to="/book/new">Pesan sesi</Link></li>
            <li><Link className="tn-link" to={accountLink[0]}>{accountLink[1]}</Link></li>
          </ul>
        </div>
        <div>
          <h3>Instagram</h3>
          <ul>
            {igAccounts(s).map(({ label, href }) => (
              <li key={label}><a className="tn-link" href={href} target="_blank" rel="noopener noreferrer">{igHandle(href)}</a><small>{label}</small></li>
            ))}
            {social.map(([label, href]) => <li key={label}><a className="tn-link" href={href} target="_blank" rel="noopener noreferrer">{label}</a></li>)}
          </ul>
        </div>
      </div>
      <div className="tn-footer-bar">
        <p>© {new Date().getFullYear()} titiknol creative · Est. 2012</p>
        <nav className="tn-footer-legal" aria-label="Ketentuan">
          <Link className="tn-link" to="/ketentuan">Syarat &amp; Ketentuan</Link>
          <Link className="tn-link" to="/privasi">Kebijakan Privasi</Link>
        </nav>
        <button type="button" className="tn-cta" onClick={onTop}>Kembali ke atas</button>
      </div>
    </footer>
  );
}

function IgIcon() {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" /></svg>;
}
