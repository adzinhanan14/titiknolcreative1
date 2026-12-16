import { useEffect, useRef, useState } from 'react';
import { motion, useInView, useMotionValue, useMotionValueEvent, useReducedMotion, useTransform } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';

const CARD_TRAVEL_TIME = 2800;

const wrap = (value, count) => ((value % count) + count) % count;
const relativePosition = (index, position, count) => wrap(index - position + count / 2, count) - count / 2;

function GalleryCard({ item, index, count, position, reducedMotion }) {
  const offset = useTransform(position, (value) => relativePosition(index, value, count));
  const rotateY = useTransform(offset, (value) => reducedMotion ? 0 : Math.max(-3, Math.min(3, value)) * -17);
  const scale = useTransform(offset, (value) => 1 - Math.min(Math.abs(value), 3) * 0.155);
  const opacity = useTransform(offset, (value) => {
    const distance = Math.abs(value);
    const edge = Math.min(2.5, count / 2);
    const fade = Math.min(1, Math.max(0, (edge - distance) / Math.min(0.5, edge)));
    return fade * (1 - Math.min(distance, 3) * 0.17);
  });
  const zIndex = useTransform(offset, (value) => 100 - Math.round(Math.abs(value) * 10));
  return (
    <motion.div className="editorial-gallery-card" style={{ '--card-offset': offset, rotateY, scale, opacity, zIndex }}>
      <img src={item.image_url} alt="" loading="lazy" draggable={false} />
    </motion.div>
  );
}

export default function PerspectiveGallery({ items, isIllustration }) {
  const position = useMotionValue(0);
  const [selection, setSelection] = useState(0);
  const galleryRef = useRef(null);
  const inView = useInView(galleryRef);
  const reducedMotion = useReducedMotion();
  const count = Math.max(1, items.length);
  const active = wrap(selection, count);

  useMotionValueEvent(position, 'change', (value) => {
    const current = wrap(Math.round(value), count);
    if (current !== selection) setSelection(current);
  });

  useEffect(() => {
    if (!inView || count < 2) return undefined;
    const travelTime = reducedMotion ? CARD_TRAVEL_TIME * 2 : CARD_TRAVEL_TIME;
    let previousFrame;
    let frame;
    const advance = (time) => {
      if (previousFrame !== undefined && !document.hidden) {
        position.set(wrap(position.get() + Math.min(time - previousFrame, 34) / travelTime, count));
      }
      previousFrame = time;
      frame = window.requestAnimationFrame(advance);
    };
    frame = window.requestAnimationFrame(advance);
    return () => window.cancelAnimationFrame(frame);
  }, [count, inView, position, reducedMotion]);

  return (
    <section className="editorial-gallery" id="karya" aria-labelledby="editorial-gallery-title">
      <div className="editorial-gallery-heading">
        <span className="studio-label">{isIllustration ? 'Eksplorasi sesi' : 'Karya pilihan'}</span>
        <h2 id="editorial-gallery-title">Setiap momen, <em>sebuah cerita.</em></h2>
      </div>
      <div ref={galleryRef} className="editorial-gallery-track" aria-hidden="true">
        {items.map((item, index) => (
          <GalleryCard key={item.id} item={item} index={index} count={count}
            position={position} reducedMotion={reducedMotion} />
        ))}
      </div>
      <div className="editorial-gallery-footer">
        <div className="editorial-gallery-label">
          <span>{items[active]?.title}</span>
          {isIllustration && <small>Ilustrasi sesi</small>}
        </div>
        <Link to="/portofolio" className="editorial-text-link">Lihat portofolio <ArrowRight size={16} /></Link>
      </div>
    </section>
  );
}
