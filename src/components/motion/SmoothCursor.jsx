import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import './SmoothCursor.css';

const TRAIL_POINTS = 6;
const INTERACTIVE = 'a[href], button:not(:disabled), [role="button"], input, select, textarea, summary';

export default function SmoothCursor() {
  const layerRef = useRef(null);

  useEffect(() => {
    const layer = layerRef.current;
    const points = Array.from(layer.children);
    const media = gsap.matchMedia();

    media.add({
      canHover: '(any-hover: hover) and (any-pointer: fine)',
      reducedMotion: '(prefers-reduced-motion: reduce)',
    }, ({ conditions }) => {
      if (!conditions.canHover) return undefined;

      const reducedMotion = conditions.reducedMotion;
      const movers = points.slice(0, reducedMotion ? 1 : TRAIL_POINTS).map((point, index) => {
        const options = {
          duration: reducedMotion ? 0.12 : 0.28 + index * 0.085,
          ease: index === 0 && !reducedMotion ? 'back.out(1.35)' : 'power2.out',
        };

        return { x: gsap.quickTo(point, 'x', options), y: gsap.quickTo(point, 'y', options) };
      });

      gsap.set(points, { xPercent: -50, yPercent: -50 });

      const hide = () => {
        layer.removeAttribute('data-visible');
        layer.removeAttribute('data-interactive');
      };

      const move = (event) => {
        if (event.pointerType !== 'mouse') {
          hide();
          return;
        }

        const enter = !layer.hasAttribute('data-visible');
        const { clientX, clientY } = event;
        movers.forEach(({ x, y }) => {
          if (enter) {
            x(clientX, clientX);
            y(clientY, clientY);
          } else {
            x(clientX);
            y(clientY);
          }
        });
        layer.toggleAttribute('data-interactive', Boolean(event.target.closest?.(INTERACTIVE)));
        if (enter) layer.setAttribute('data-visible', '');
      };

      window.addEventListener('pointermove', move, { passive: true });
      window.addEventListener('pointerdown', move, { passive: true });
      window.addEventListener('blur', hide);
      document.documentElement.addEventListener('pointerleave', hide);
      return () => {
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerdown', move);
        window.removeEventListener('blur', hide);
        document.documentElement.removeEventListener('pointerleave', hide);
        hide();
      };
    });

    return () => media.revert();
  }, []);

  return (
    <div className="studio-smooth-cursor" ref={layerRef} aria-hidden="true">
      {Array.from({ length: TRAIL_POINTS }, (_, index) => (
        <span className="studio-smooth-cursor-point" key={index} style={{ '--trail-index': index }} />
      ))}
    </div>
  );
}
