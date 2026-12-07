import { motion, useReducedMotion } from 'framer-motion';

export default function WordReveal({ text, as: Tag = 'p', split = 'word', className = '', once = true }) {
  const reducedMotion = useReducedMotion();
  const parts = split === 'letter' ? text.split('') : text.split(/(\s+)/);

  return (
    <Tag className={className} aria-label={text}>
      {parts.map((part, index) =>
        /\s+/.test(part) ? (
          <span key={`${part}-${index}`}>{part}</span>
        ) : (
          <motion.span
            aria-hidden="true"
            key={`${part}-${index}`}
            initial={reducedMotion ? false : { y: '105%', opacity: 0 }}
            whileInView={reducedMotion ? undefined : { y: 0, opacity: 1 }}
            viewport={{ once }}
            transition={{ duration: 0.8, delay: split === 'letter' ? index * 0.06 : index * 0.08, ease: [0.2, 0.8, 0.2, 1] }}
          >
            {part}
          </motion.span>
        ),
      )}
    </Tag>
  );
}
