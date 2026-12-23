import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import ScrollTrigger from 'gsap/ScrollTrigger';
import { Chars } from './Chars';
import { useTn } from './context';

gsap.registerPlugin(ScrollTrigger);

/**
 * Pembuka halaman dalam: kicker, judul serif yang muncul huruf demi huruf dari blur,
 * deskripsi, lalu foto lebar yang melebar ke tepi layar saat di-scroll (seperti hero beranda).
 */
export default function TnPageHero({ kicker, lines, desc, img, imgAlt = '', children }) {
  const ref = useRef(null);
  const { reduce } = useTn();
  useEffect(() => {
    const el = ref.current;
    if (!el || reduce) return undefined;
    const ctx = gsap.context(() => {
      gsap.from(el.querySelectorAll('.tn-phero-title .tn-c'), { opacity: 0, filter: 'blur(14px)', yPercent: 30, duration: 1.3, ease: 'power3.out', stagger: 0.03, delay: 0.15 });
      gsap.from(el.querySelectorAll('.tn-phero-kicker, .tn-phero-desc, .tn-phero-extra'), { opacity: 0, y: 14, duration: 1, ease: 'power2.out', stagger: 0.1, delay: 0.7 });
      const media = el.querySelector('.tn-phero-media');
      if (media) {
        gsap.from(media.querySelector('img'), { clipPath: 'inset(100% 0% 0% 0%)', duration: 1.4, ease: 'expo.out', delay: 0.4 });
        // Melebar lewat clip-path, bukan width: tinggi halaman tetap dan scroll tidak tersendat
        gsap.fromTo(media, { clipPath: 'inset(0% 8% 0% 8% round 10px)' }, {
          clipPath: 'inset(0% 0% 0% 0% round 0px)', ease: 'none',
          scrollTrigger: { trigger: media, start: 'top 85%', end: 'top 10%', scrub: true },
        });
        gsap.fromTo(media.querySelector('img'), { scale: 1.2 }, {
          scale: 1, ease: 'none', scrollTrigger: { trigger: media, start: 'top bottom', end: 'bottom top', scrub: true },
        });
      }
    }, el);
    return () => ctx.revert();
  }, [reduce]);
  return (
    <section className="tn-phero" ref={ref}>
      <div className="tn-phero-copy">
        {kicker && <p className="tn-kicker tn-phero-kicker">{kicker}</p>}
        <h1 className="tn-phero-title tn-serif"><Chars lines={lines} /></h1>
        {desc && <p className="tn-phero-desc">{desc}</p>}
        {children && <div className="tn-phero-extra">{children}</div>}
      </div>
      {img && <div className="tn-phero-media" data-cursor="view"><img src={img} alt={imgAlt} /></div>}
    </section>
  );
}
