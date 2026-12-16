import AnimatedContent from './reactbits/AnimatedContent';

/** Pembungkus muncul-saat-scroll (React Bits AnimatedContent) dengan default yang konsisten. */
export default function Reveal({ children, delay = 0, distance = 50, ...rest }) {
  return <AnimatedContent distance={distance} duration={0.8} ease="power3.out" blur={4} delay={delay} threshold={0.12} {...rest}>{children}</AnimatedContent>;
}
