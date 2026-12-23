import { useEffect, useRef, useState } from 'react';
import ScrollTrigger from 'gsap/ScrollTrigger';

/** Peta Google Maps tanpa kunci API. `query` = nama tempat/alamat dari Pengaturan (maps_query). */
export const mapsLink = (query) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;

/** Peta baru dimuat saat sudah dekat layar dan scroll berhenti, karena memuatnya sempat menahan animasi. */
export default function StudioMap({ query }) {
  const ref = useRef(null);
  const [load, setLoad] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || load) return undefined;
    let near = false;
    const tryLoad = () => { if (near && !ScrollTrigger.isScrolling()) setLoad(true); };
    const io = new IntersectionObserver(([e]) => { near = e.isIntersecting; tryLoad(); }, { rootMargin: '400px 0px' });
    io.observe(el);
    ScrollTrigger.addEventListener('scrollEnd', tryLoad);
    return () => { io.disconnect(); ScrollTrigger.removeEventListener('scrollEnd', tryLoad); };
  }, [load, query]);
  if (!query) return null;
  return (
    <div className="tn-map" ref={ref}>
      {load && (
        <iframe
          title="Peta lokasi studio di Google Maps"
          src={`https://www.google.com/maps?q=${encodeURIComponent(query)}&hl=id&z=16&output=embed`}
          referrerPolicy="no-referrer-when-downgrade"
          allowFullScreen
        />
      )}
    </div>
  );
}
