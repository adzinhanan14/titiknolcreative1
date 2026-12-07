import { motion, useReducedMotion, useScroll, useSpring, useTransform } from 'framer-motion';
import { useRef } from 'react';

export default function GiantWordmark({ text = 'Titiknol', className = '' }) {
  const ref = useRef(null);
  const reducedMotion = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end end'] });
  const progress = useSpring(scrollYProgress, { stiffness: 120, damping: 28, mass: 0.4 });
  const y = useTransform(progress, [0, 1], ['100%', '0%']);

  return (
    <motion.div ref={ref} className={`tn-giant ${className}`} style={reducedMotion ? undefined : { y }} aria-hidden="true">
      {text.split('').map((letter, index) => (
        <motion.span
          key={`${letter}-${index}`}
          initial={reducedMotion ? false : { y: '105%' }}
          whileInView={reducedMotion ? undefined : { y: 0 }}
          transition={{ duration: 0.8, delay: index * 0.04, ease: [0.2, 0.8, 0.2, 1] }}
        >
          {letter}
        </motion.span>
      ))}
    </motion.div>
  );
}
