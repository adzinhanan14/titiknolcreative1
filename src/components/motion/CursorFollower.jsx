import { motion, useMotionValue, useSpring } from 'framer-motion';
import { useEffect, useState } from 'react';

export default function CursorFollower() {
  const [hoverLabel, setHoverLabel] = useState('');
  const x = useMotionValue(-100);
  const y = useMotionValue(-100);
  const springX = useSpring(x, { stiffness: 500, damping: 40, mass: 0.2 });
  const springY = useSpring(y, { stiffness: 500, damping: 40, mass: 0.2 });

  useEffect(() => {
    const move = (event) => {
      x.set(event.clientX);
      y.set(event.clientY);
    };
    const over = (event) => {
      const target = event.target.closest('[data-cursor]');
      setHoverLabel(target?.dataset.cursor || '');
    };
    window.addEventListener('mousemove', move);
    document.addEventListener('mouseover', over);
    return () => {
      window.removeEventListener('mousemove', move);
      document.removeEventListener('mouseover', over);
    };
  }, [x, y]);

  return (
    <motion.div
      className={`tn-cursor ${hoverLabel ? 'tn-cursor-active' : ''}`}
      style={{ x: springX, y: springY }}
      aria-hidden="true"
    >
      {hoverLabel}
    </motion.div>
  );
}
