import { useEffect } from 'react';
import gsap from 'gsap';
import ScrollTrigger from 'gsap/ScrollTrigger';
import { useTn } from './context';

gsap.registerPlugin(ScrollTrigger);

/**
 * Animasi scroll standar untuk halaman dalam, dipicu lewat atribut data:
 *  - [data-tn-chars]    : huruf judul muncul dari blur saat masuk layar (scrub)
 *  - [data-tn-words]    : kata menyala dari rose redup ke putih (scrub)
 *  - [data-tn-fade]     : naik + muncul saat masuk layar
 *  - [data-tn-img]      : foto terbuka dari bawah (clip-path) + zoom-out
 *  - [data-tn-parallax] : foto bergeser pelan saat scroll
 *  - .tn-panel          : panel bertumpuk (yang di-pin .tn-panel-inner, bukan elemen React-nya)
 * deps: isi ulang animasi ketika jumlah/isi data berubah.
 */
export default function useTnReveal(ref, deps = []) {
  const { reduce } = useTn();
  useEffect(() => {
    const el = ref.current;
    if (!el || reduce) return undefined;
    const q = (sel, scope = el) => Array.from(scope.querySelectorAll(sel));
    const ctx = gsap.context(() => {
      q('[data-tn-chars]').forEach((h) => {
        gsap.fromTo(q('.tn-c', h), { opacity: 0, filter: 'blur(12px)' }, {
          opacity: 1, filter: 'blur(0px)', stagger: 0.035, ease: 'none',
          scrollTrigger: { trigger: h, start: 'top 88%', end: 'top 45%', scrub: true },
        });
      });
      q('[data-tn-words]').forEach((t) => {
        gsap.fromTo(q('.tn-wd', t), { opacity: 0.16, color: '#D81F26' }, {
          opacity: 1, color: '#FFFFFF', stagger: 0.1, ease: 'none',
          scrollTrigger: { trigger: t, start: 'top 80%', end: 'bottom 45%', scrub: true },
        });
      });
      q('[data-tn-fade]').forEach((f) => {
        gsap.fromTo(f, { opacity: 0, y: 28 }, { opacity: 1, y: 0, duration: 1, ease: 'power3.out', scrollTrigger: { trigger: f, start: 'top 90%' } });
      });
      q('[data-tn-img]').forEach((frame) => {
        gsap.fromTo(frame, { clipPath: 'inset(100% 0% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.3, ease: 'expo.out', scrollTrigger: { trigger: frame, start: 'top 92%' } });
        const img = frame.querySelector('img');
        if (img) gsap.fromTo(img, { scale: 1.2 }, { scale: 1, duration: 1.6, ease: 'expo.out', scrollTrigger: { trigger: frame, start: 'top 92%' } });
      });
      q('[data-tn-parallax]').forEach((m) => {
        gsap.fromTo(m, { yPercent: 18 }, { yPercent: -12, ease: 'none', scrollTrigger: { trigger: m, start: 'top bottom', end: 'bottom top', scrub: true } });
      });
      const panels = q('.tn-panel');
      panels.forEach((p, i) => {
        const inner = p.querySelector('.tn-panel-inner');
        if (inner && i < panels.length - 1) ScrollTrigger.create({ trigger: p, start: 'top top', end: 'bottom top', pin: inner, pinSpacing: false });
        const img = p.querySelector('.tn-panel-media img');
        if (img) gsap.fromTo(img, { scale: 1.25 }, { scale: 1, ease: 'none', scrollTrigger: { trigger: p, start: 'top bottom', end: 'top top', scrub: true } });
      });
    }, el);
    const imgs = q('img[loading="lazy"]');
    const onImg = () => ScrollTrigger.refresh();
    imgs.forEach((im) => im.addEventListener('load', onImg, { once: true }));
    return () => {
      imgs.forEach((im) => im.removeEventListener('load', onImg));
      ctx.revert();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduce, ...deps]);
}
