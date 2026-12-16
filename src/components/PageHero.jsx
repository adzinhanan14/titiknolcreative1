import SplitText from './reactbits/SplitText';
import BlurText from './reactbits/BlurText';
import ShinyText from './reactbits/ShinyText';
import GradientText from './reactbits/GradientText';

const GOLD = ['#c9a36e', '#f3e2c0', '#c9a36e'];

/** Judul halaman dalam: label bersinar, judul SplitText + kata aksen bergradasi, deskripsi BlurText. */
export default function PageHero({ label, title, accent, desc }) {
  return (
    <section className="page-hero">
      <small><ShinyText text={label} color="#c9a36e" shineColor="#fff3d6" speed={3} /></small>
      <h1>
        <SplitText tag="span" text={title} splitType="chars" delay={35} duration={0.9} textAlign="center" />{' '}
        {accent && <GradientText colors={GOLD} animationSpeed={6}>{accent}</GradientText>}
      </h1>
      {desc && <BlurText text={desc} className="bt-center page-desc" animateBy="words" delay={30} />}
    </section>
  );
}
