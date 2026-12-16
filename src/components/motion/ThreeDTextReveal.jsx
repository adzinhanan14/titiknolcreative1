import { useLayoutEffect, useRef } from 'react';
import gsap from 'gsap';
import ScrollTrigger from 'gsap/ScrollTrigger';
import './ThreeDTextReveal.css';

gsap.registerPlugin(ScrollTrigger);

const LINES = ['Rona.', 'Hening.', 'Abadi.'];

export default function ThreeDTextReveal() {
  const sectionRef = useRef(null);
  const stageRef = useRef(null);
  const wheelRef = useRef(null);
  const progressRef = useRef(null);

  useLayoutEffect(() => {
    const section = sectionRef.current;
    const stage = stageRef.current;
    const wheel = wheelRef.current;
    const progress = progressRef.current;
    const context = gsap.context(() => {
      section.dataset.active = '0';
      if (progress) progress.textContent = `01 / 0${LINES.length}`;
      const scrollTrigger = {
        trigger: section,
        start: () => `top top+=${getComputedStyle(stage).top}`,
        end: () => `+=${section.offsetHeight - stage.offsetHeight}`,
        scrub: 0.6,
        invalidateOnRefresh: true,
        onUpdate: (self) => {
          const activeIndex = Math.round(self.progress * (LINES.length - 1));
          section.dataset.active = String(activeIndex);
          if (progress) progress.textContent = `0${activeIndex + 1} / 0${LINES.length}`;
        },
      };

      gsap.timeline({ scrollTrigger })
        .to(wheel, {
          y: () => -wheel.children[0].getBoundingClientRect().height * (LINES.length - 1),
          ease: 'none',
        });
    }, section);

    return () => context.revert();
  }, []);

  return (
    <section ref={sectionRef} className="text-reveal-3d" aria-labelledby="text-reveal-3d-heading">
      <div ref={stageRef} className="text-reveal-3d-stage">
        <div className="text-reveal-3d-kicker" aria-hidden="true">
          <span>STUDIO / 03</span>
          <span ref={progressRef}>01 / 03</span>
        </div>
        <h2 id="text-reveal-3d-heading" className="text-reveal-3d-window" aria-label={LINES.join(' ')}>
          <span ref={wheelRef} className="text-reveal-3d-wheel" aria-hidden="true">
            {LINES.map((line) => <span key={line} className="text-reveal-3d-face">{line}</span>)}
          </span>
        </h2>
        <p className="text-reveal-3d-note" aria-hidden="true">GULIR UNTUK MELANJUTKAN</p>
      </div>
    </section>
  );
}
