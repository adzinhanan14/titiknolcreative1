import { motion, useReducedMotion } from 'framer-motion';

export default function ScatterGallery({ media = [], className = '' }) {
  const reducedMotion = useReducedMotion();

  return (
    <div className={`tn-scatter-gallery ${className}`}>
      {media.map((item, index) => {
        return (
          <motion.figure
            key={item.src || item.tone}
            initial={reducedMotion ? false : { x: (index - 1) * 35, y: 24 + index * 8, rotate: -8 + index * 5 }}
            whileInView={reducedMotion ? undefined : { x: 0, y: 0, rotate: index % 2 ? 4 : 0 }}
            viewport={{ once: true, amount: 0.5 }}
            transition={{ duration: 1, delay: index * 0.1, ease: [0.2, 0.8, 0.2, 1] }}
            className="tn-scatter-item"
          >
            {item.src ? <img src={item.src} alt={item.alt || ''} loading="lazy" decoding="async" /> : <div className={`tn-ph tn-${item.tone}`} aria-hidden="true" />}
          </motion.figure>
        );
      })}
    </div>
  );
}
