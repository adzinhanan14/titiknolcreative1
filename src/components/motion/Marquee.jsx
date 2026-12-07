import { motion, useReducedMotion, useScroll, useVelocity, useSpring, useTransform } from 'framer-motion';

export default function Marquee({ items = [], baseDuration = 18 }) {
  const reducedMotion = useReducedMotion();
  const { scrollY } = useScroll();
  const velocity = useVelocity(scrollY);
  const smoothVelocity = useSpring(velocity, { stiffness: 120, damping: 28, mass: 0.4 });
  const duration = useTransform(smoothVelocity, [-1800, 0, 1800], [`${baseDuration * 0.55}s`, `${baseDuration}s`, `${baseDuration * 0.55}s`]);

  if (reducedMotion) {
    return <div className="tn-marquee" aria-hidden="true"><div>{items.join(' • ')}</div></div>;
  }

  return (
    <div className="tn-marquee" aria-hidden="true">
      <motion.div
        className="tn-marquee-track"
        style={{ '--tn-marquee-duration': duration }}
      >
        <span>{items.join(' • ')}</span>
        <span>{items.join(' • ')}</span>
      </motion.div>
    </div>
  );
}
