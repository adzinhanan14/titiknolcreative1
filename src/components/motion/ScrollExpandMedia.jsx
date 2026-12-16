import { motion, useReducedMotion, useTransform } from 'framer-motion';

export default function ScrollExpandMedia({
  media,
  className = '',
  startHeight = '34vh',
  startWidth = '26vw',
  startRadius = 6,
  progress,
  completeAt = 0.82,
}) {
  const reducedMotion = useReducedMotion();
  const width = useTransform(progress, [0, completeAt], [startWidth, '100vw']);
  const height = useTransform(progress, [0, completeAt], [startHeight, '100svh']);
  const radius = useTransform(progress, [0, completeAt], [startRadius, 0]);
  const overlay = useTransform(progress, [0, completeAt], [0.18, 0.48]);

  if (reducedMotion) {
    return (
      <div className={`tn-media-frame ${className}`} aria-label={media?.alt || ''}>
        {media?.src ? <img src={media.src} alt={media.alt || ''} loading="eager" fetchPriority="high" /> : <div className={`tn-ph tn-${media?.tone || 't1'}`} />}
      </div>
    );
  }

  return (
    <motion.div className={`tn-media-frame ${className}`} style={{ width, height, borderRadius: radius }} aria-label={media?.alt || ''}>
      {media?.src ? (
        <img src={media.src} alt={media.alt || ''} loading="eager" fetchPriority="high" />
      ) : (
        <div className={`tn-ph tn-${media?.tone || 't1'}`} />
      )}
      <motion.div className="tn-media-overlay" style={{ opacity: overlay }} aria-hidden="true" />
    </motion.div>
  );
}
