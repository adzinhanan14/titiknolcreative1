import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

// Beranda sinematik lama disimpan sebagai HomeCinematic.jsx (tidak dirutekan, lihat README).
const motionFiles = [
  'src/components/motion/ScrollExpandMedia.jsx',
  'src/components/motion/WordReveal.jsx',
  'src/components/motion/StickyStage.jsx',
  'src/components/motion/ScatterGallery.jsx',
  'src/components/motion/CountUp.jsx',
  'src/components/motion/GiantWordmark.jsx',
  'src/components/motion/Marquee.jsx',
  'src/components/motion/CursorFollower.jsx',
];

test('all reusable motion components exist', async () => {
  await Promise.all(motionFiles.map((file) => readFile(file, 'utf8')));
});

test('HomeCinematic preserves required section ids and existing booking state', async () => {
  const source = await readFile('src/pages/HomeCinematic.jsx', 'utf8');
  for (const id of ['home', 'layanan', 'paket', 'studio', 'alur', 'kontak']) {
    assert.match(source, new RegExp(`id=["'{]${id}["'}]`));
  }
  assert.match(source, /fetchPackages/);
  assert.match(source, /FALLBACK_PACKAGES/);
  assert.match(source, /const\s+\[svc,\s*setSvc\]/);
  assert.match(source, /useReducedMotion/);
});

test('animation configuration is centralized and Lenis is absent', async () => {
  const source = await readFile('src/pages/HomeCinematic.jsx', 'utf8');
  assert.match(source, /ANIMATION_CONFIG/);
  assert.doesNotMatch(source, /from ['"]lenis['"]/);
});

test('hero stays pinned through its full scroll progress', async () => {
  const home = await readFile('src/pages/HomeCinematic.jsx', 'utf8');
  const css = await readFile('src/home.css', 'utf8');
  assert.match(home, /hero:\s*\{\s*height:\s*'300svh'/);
  assert.match(home, /target:\s*heroRef/);
  assert.match(home, /offset:\s*\['start start',\s*'end end'\]/);
  assert.match(home, /progress=\{heroProgress\}/);
  assert.match(css, /\.tn-hero-stage\s*\{\s*height:\s*300svh/);
});

test('hero finishes expanding before the title appears without translating the title out of view', async () => {
  const home = await readFile('src/pages/HomeCinematic.jsx', 'utf8');
  const media = await readFile('src/components/motion/ScrollExpandMedia.jsx', 'utf8');
  const css = await readFile('src/home.css', 'utf8');
  assert.match(home, /heroWordmarkOpacity\s*=\s*useTransform\(heroProgress,\s*\[0\.82,\s*0\.9\]/);
  assert.doesNotMatch(home, /heroWordmarkY/);
  assert.match(css, /\.tn-hero-wordmark\s*\{[^}]*margin:\s*0 0 clamp\(24px,\s*4vh,\s*48px\)/s);
  assert.match(media, /completeAt\s*=\s*0\.82/);
  assert.match(media, /\[0,\s*completeAt\],\s*\[startWidth,\s*'100vw'\]/);
});

test('service labels reveal from a visible list item, not the clipped text span', async () => {
  const home = await readFile('src/pages/HomeCinematic.jsx', 'utf8');
  assert.match(home, /<motion\.li[\s\S]*?whileInView[\s\S]*?viewport=\{\{\s*once:\s*true,\s*amount:\s*0\.2\s*\}\}[\s\S]*?<motion\.span/);
  assert.doesNotMatch(home, /<motion\.span[\s\S]*?viewport=\{\{\s*once:\s*true,\s*amount:\s*0\.6\s*\}\}/);
});

test('about gallery uses a non-overlapping grid layout on desktop', async () => {
  const css = await readFile('src/home.css', 'utf8');
  assert.match(css, /\.tn-about\s*\{[^}]*display:\s*grid/s);
  assert.match(css, /\.tn-scatter-gallery\s*\{[^}]*position:\s*relative/s);
});

test('studio rail travels only the measured overflow distance', async () => {
  const home = await readFile('src/pages/HomeCinematic.jsx', 'utf8');
  assert.match(home, /studioRailRef/);
  assert.match(home, /new ResizeObserver/);
  assert.match(home, /rail\.scrollWidth\s*-\s*viewport\.clientWidth/);
  assert.match(home, /useTransform\(\[studioProgress,\s*studioTravel\]/);
  assert.match(home, /Math\.min\(Math\.max\(progress,\s*0\),\s*1\)/);
  assert.match(home, /<i><motion\.b style=\{\{\s*scaleX:\s*studioProgress\s*\}\}/);
  assert.doesNotMatch(home, /useTransform\(studioSpring,\s*\[0,\s*1\],\s*\['0%',\s*'-75%'\]\)/);
});

test('studio vertical scrub stays enabled for non-touch tablet-width screens', async () => {
  const css = await readFile('src/home.css', 'utf8');
  const tabletRules = css.match(/@media \(max-width: 900px\) \{([\s\S]*?)\n\}/);
  assert.ok(tabletRules);
  assert.doesNotMatch(tabletRules[1], /\.tn-studio\s*\{\s*height:\s*auto/s);
  assert.doesNotMatch(tabletRules[1], /\.tn-studio-sticky \.tn-sticky-inner\s*\{[^}]*position:\s*relative/s);
  assert.match(css, /@media \(max-width: 560px\), \(hover: none\) and \(max-width: 900px\) \{[\s\S]*?\.tn-studio\s*\{\s*height:\s*auto/s);
  assert.match(css, /@media \(max-width: 560px\), \(hover: none\) and \(max-width: 900px\) \{[\s\S]*?\.tn-studio-sticky\s*\{[^}]*min-height:\s*auto !important/s);
  assert.match(css, /@media \(max-width: 560px\), \(hover: none\) and \(max-width: 900px\) \{[\s\S]*?\.tn-rail\s*\{[^}]*overflow-x:\s*auto[^}]*transform:\s*none !important/s);
});
