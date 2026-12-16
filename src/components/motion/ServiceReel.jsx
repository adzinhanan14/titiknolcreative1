import { useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowDownRight, ArrowLeft, ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';

export default function ServiceReel({ services }) {
  const [selection, setSelection] = useState({ index: 0, direction: 1 });
  const list = useRef(null);
  const reducedMotion = useReducedMotion();
  const activeIndex = Math.min(selection.index, services.length - 1);
  const [name, description, id, photo] = services[activeIndex];
  const href = id ? `/layanan/${id}` : '/layanan';

  function select(index, direction = Math.sign(index - activeIndex) || 1) {
    setSelection({ index: (index + services.length) % services.length, direction });
  }

  function navigateList(event, index) {
    const options = { ArrowDown: index + 1, ArrowUp: index - 1, Home: 0, End: services.length - 1 };
    if (!Object.hasOwn(options, event.key)) return;
    event.preventDefault();
    const next = (options[event.key] + services.length) % services.length;
    select(next);
    list.current?.querySelectorAll('button')[next]?.focus();
  }

  return (
    <section className="sec motion-services" id="layanan" aria-labelledby="motion-services-title">
      <div className="sec-head">
        <small>Layanan fotografi</small>
        <h2 id="motion-services-title">Temukan sesi Anda</h2>
      </div>
      <div className="motion-reel">
        <ul className="motion-reel-list" ref={list}>
          {services.map(([label, , serviceId], index) => (
            <li key={serviceId || label}>
              <button type="button" aria-controls="motion-reel-panel" aria-pressed={index === activeIndex}
                onClick={() => select(index)} onKeyDown={(event) => navigateList(event, index)}>
                <span>{label}</span><ArrowDownRight size={19} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
        <div id="motion-reel-panel" className="motion-reel-panel">
          <div className="motion-reel-preview">
            <AnimatePresence initial={false} custom={selection.direction} mode="popLayout">
              <motion.div key={id || name} custom={selection.direction} className="motion-reel-slide"
                variants={{
                  enter: (direction) => ({
                    clipPath: direction > 0 ? 'inset(0 0 0 100%)' : 'inset(0 100% 0 0)',
                    scale: 1.08,
                  }),
                  show: { clipPath: 'inset(0 0 0 0)', scale: 1 },
                  exit: { opacity: 0.4, scale: 0.97 },
                }}
                initial={reducedMotion ? false : 'enter'} animate="show" exit={reducedMotion ? undefined : 'exit'}
                transition={{ duration: reducedMotion ? 0 : 0.76, ease: [0.22, 1, 0.36, 1] }}
                aria-hidden="true">
                {photo && <img src={photo} alt="" loading="lazy" />}
                <span>{name}</span>
              </motion.div>
            </AnimatePresence>
          </div>
          <div className="motion-reel-caption">
            <p aria-live="polite">{description || name}</p>
            <div>
              <button type="button" className="motion-reel-arrow" aria-label="Layanan sebelumnya" onClick={() => select(activeIndex - 1, -1)}><ArrowLeft size={18} /></button>
              <button type="button" className="motion-reel-arrow" aria-label="Layanan berikutnya" onClick={() => select(activeIndex + 1, 1)}><ArrowRight size={18} /></button>
            </div>
          </div>
          <Link to={href} className="site-btn ghost motion-reel-link">Lihat layanan <ArrowRight size={15} /></Link>
        </div>
      </div>
    </section>
  );
}
