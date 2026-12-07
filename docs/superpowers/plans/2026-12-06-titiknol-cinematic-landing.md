# Titiknol Cinematic Landing Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Upgrade the Titiknol Creative landing page with restrained cinematic scroll motion without changing booking, routing, package, or authentication behavior.

**Architecture:** Keep existing React state and data fetching in `Home.jsx`, extract reusable motion behavior into `src/components/motion/`, and move all scoped visual rules to `src/home.css`. Each section receives motion as a wrapper around its existing content so placeholders remain replaceable and content remains in normal DOM order for screen readers.

**Tech Stack:** React 19, Vite 7, Tailwind 4-compatible CSS, Framer Motion 12, React Router 7, Supabase client, native CSS scroll-snap.

**Spec:** `docs/superpowers/specs/2026-12-06-titiknol-cinematic-landing-design.md`

## Global Constraints

- Preserve every existing ID: `#home`, `#layanan`, `#paket`, `#studio`, `#alur`, `#kontak`.
- Preserve `fetchPackages()`, `FALLBACK_PACKAGES`, `rupiah()`, package booking links, auth links, hover peek behavior, `svc`, and `useReducedMotion`.
- Keep the palette at `#e4e1da`, `#131311`, `#8d8a82`, `#c3bfb5`, `#10100f`, `#ece9e1`, and `#c9a36e`.
- Use only `transform`, `opacity`, `clip-path`, and light `filter` for animated visual properties.
- Do not animate width, height, top, or left.
- Respect the 560px and 900px breakpoints, `prefers-reduced-motion`, keyboard focus, and WCAG AA text contrast.
- Lazy-load below-fold media and keep hero media as `fetchpriority="high"`.
- Do not add Lenis unless native scrolling plus `useScroll` leaves a demonstrable issue.

## Review Focus

- Reduced-motion users must receive final content immediately, with no sticky scrub or parallax. Verify by checking the page with `prefers-reduced-motion: reduce`.
- Mobile must not overflow or break the header, service list, package list, studio rail, process, or wordmark. Verify at 390px and 560px.
- Package and service interactions must remain usable by keyboard and preserve booking state. Verify Tab, Enter, Escape, and direct booking links.
- Placeholder media must remain replaceable and keep aspect-ratio stability. Verify the media array/source can switch to real images without changing layout.
- Live package fetch failure must remain on fallback data and must not create fake claims. Verify by disabling Supabase configuration or forcing fetch failure.

---

### Task 1: Build the Shared Motion Foundation

**Files:**
- Create: `src/components/motion/ScrollExpandMedia.jsx`
- Create: `src/components/motion/WordReveal.jsx`
- Create: `src/components/motion/StickyStage.jsx`
- Create: `src/components/motion/ScatterGallery.jsx`
- Create: `src/components/motion/CountUp.jsx`
- Create: `src/components/motion/GiantWordmark.jsx`
- Create: `src/components/motion/Marquee.jsx`
- Create: `src/components/motion/CursorFollower.jsx`

**Interfaces:**
- `ScrollExpandMedia({ media, className, reducedMotion })`
- `WordReveal({ text, as='p', split='word', className, reducedMotion, delay=0 })`
- `StickyStage({ children, height, className, reducedMotion })`
- `ScatterGallery({ media, className, reducedMotion })`
- `CountUp({ value, formatter=(value)=>String(value), duration=0.8, reducedMotion })`
- `GiantWordmark({ text, className, reducedMotion })`
- `Marquee({ items, speed=28, reduceSpeedOnReducedMotion=true, reducedMotion })`
- `CursorFollower()` reads hover capability and does not render for coarse pointers.

- [ ] **Step 1:** Create `src/components/motion/` and add each component with its prop interface above.
- [ ] **Step 2:** Make every component call `useReducedMotion()` internally or accept an already-resolved boolean; final state must render on reduced-motion preference.
- [ ] **Step 3:** Use `useScroll`, `useTransform`, `useSpring`, `useMotionValueEvent`, `motion`, or `whileInView` only where the component owns its scroll behavior.
- [ ] **Step 4:** Keep each media component compatible with both a placeholder token and an image URL; render a `<img>` with fixed aspect-ratio wrapping when a URL exists.
- [ ] **Step 5:** Run `npm run build`.
- [ ] **Expected:** Build completes, and no missing export or prop type resolution prevents compilation.

### Task 2: Rebuild the Hero and Statement Stages

**Files:**
- Modify: `src/pages/Home.jsx`
- Modify: `src/home.css`

**Interfaces:**
- `ANIMATION_CONFIG` at the top of `Home.jsx` owns media sources, spring settings, scroll ranges, and timing.
- `HERO_HEIGHT = '200vh'` and `STATEMENT_HEIGHT = '250vh'` remain CSS/config constants.

- [ ] **Step 1:** Add `ANIMATION_CONFIG` near the existing constants with placeholder media sources, spring `{ stiffness: 120, damping: 28, mass: 0.4 }`, service count, marquee speed, and breakpoints.
- [ ] **Step 2:** Replace the hero shell with a `200vh` section containing a sticky stage; place the existing `.tn-top`, hero media, giant wordmark, paragraph, and CTA inside it.
- [ ] **Step 3:** Expand the hero media from roughly `26vw` by `34vh` to viewport coverage by scroll progress, with border radius moving from `6px` to `0` and a small dark overlay.
- [ ] **Step 4:** Preserve the existing letter-rise treatment and reveal it after the media expansion; the headline remains in the DOM with `aria-label="Titiknol"`.
- [ ] **Step 5:** Split the statement sentence by word and reveal each word in sequence across a `250vh` sticky stage.
- [ ] **Step 6:** Add three or four small floating media elements that move with separate parallax ranges between `-40px` and `-160px` and rotations between `-6deg` and `6deg`.
- [ ] **Step 7:** Make the pill header sticky and use a color-aware mix/mix-blend rule or section observer so it remains readable over both light and dark sections.
- [ ] **Step 8:** Run `npm run build`, then inspect source to confirm no width, height, top, or left is animated.

### Task 3: Upgrade Services and Dark Package Sections

**Files:**
- Modify: `src/pages/Home.jsx`
- Modify: `src/home.css`

**Interfaces:**
- Existing `svc` state remains the source of truth for `SERVICES[svc]`.
- Existing `peek`, `peekRef`, `move`, `fetchPackages`, `rupiah`, and `bookHref` remain unchanged or receive only spring-based display logic.

- [ ] **Step 1:** Add a sticky `LAYANAN` stage on desktop and divide its scroll progress across exactly five service states.
- [ ] **Step 2:** Keep hover, focus, and click as direct overrides of `svc`; pointer scrolling must not reset a user-selected service until scroll progress changes it again.
- [ ] **Step 3:** Change the thumbnail with a 600ms bottom-to-top `clip-path` wipe and scale from `1.08` to `1`, using the existing ease.
- [ ] **Step 4:** Preserve active dot growth and inactive item opacity, and mask-reveal service titles with `translateY(105%)` to `0` and 80ms stagger.
- [ ] **Step 5:** Add the package curtain treatment where the dark section grows from a top radius of `48px` to `0` and overlaps the prior light section.
- [ ] **Step 6:** Keep each package row as a real `<Link>` to `bookHref(p)`, retain DP and price formatting, and emphasize the row nearest the viewport center.
- [ ] **Step 7:** Replace direct `peekRef` positioning with spring-based x/y and angle values; clamp rotation to `-4deg` through `4deg`.
- [ ] **Step 8:** Run `npm run build` and manually inspect service and package keyboard focus.

### Task 4: Add the Studio Rail and Process Motion

**Files:**
- Modify: `src/pages/Home.jsx`
- Modify: `src/home.css`

**Interfaces:**
- Desktop studio section height is roughly `300vh`; `CORNERS` remains the four-card data source.
- Mobile studio rail remains a native horizontal scroll-snap region and never renders a sticky track.

- [ ] **Step 1:** Convert the existing studio rail into a sticky desktop track and bind `translateX` to the vertical scroll progress of a `300vh` section.
- [ ] **Step 2:** Scale each card from `1.15` to `1` as it approaches the viewport center and shift its inner media by up to `8%` in the opposite direction.
- [ ] **Step 3:** Fade each caption up when its card reaches the viewport center.
- [ ] **Step 4:** Add a 1px progress line and `01/04` through `04/04` indicator; derive the index from the same scroll progress.
- [ ] **Step 5:** At 900px and below, disable sticky translation and use `overflow-x:auto`, `scroll-snap-type:x mandatory`, and touch-native scrolling.
- [ ] **Step 6:** Add the existing `STEPS` list as four sequence items with horizontal rule draw, staggered numbering, titles, and descriptions, plus a thin vertical separator draw.
- [ ] **Step 7:** Add `Marquee` above the process with text `Wisuda • Prewedding • Keluarga • Produk • Acara •` and velocity-sensitive speed.
- [ ] **Step 8:** Run `npm run build` and verify at 390px, 560px, and desktop widths that studio cards do not overflow the page.

### Task 5: Add About, Contact, Global Effects, and Preloader

**Files:**
- Modify: `src/pages/Home.jsx`
- Modify: `src/home.css`

**Interfaces:**
- Add `#tentang` only if it is compatible with existing routing structure; otherwise add `#tentang` as an in-page anchor inside the About section.
- `CountUp` accepts real values only; no invented metrics are rendered.
- `CursorFollower` exposes `Lihat` on media and `Pesan` on booking controls.

- [ ] **Step 1:** Add an About section with the existing brand statement, keyword emphasis, and `ScatterGallery`.
- [ ] **Step 2:** Render metrics only from existing data or clearly labeled placeholders such as `[REAL DATA]`.
- [ ] **Step 3:** Add a scroll progress bar at 2px height using a motion value, and add it before the header in DOM stacking order.
- [ ] **Step 4:** Add `CursorFollower` behind hover-only controls and remove it at `(hover:none)`.
- [ ] **Step 5:** Add a 1.2-second maximum preloader with a shrinking `0` mark; skip it for reduced motion and when `sessionStorage` marks a prior visit in the same session.
- [ ] **Step 6:** Add the magnetic booking button with a maximum `±8px` x/y offset and spring smoothing.
- [ ] **Step 7:** Add staggered real contact columns and a `GiantWordmark` reveal tied to final footer scroll, keeping the footer behind the closing section.
- [ ] **Step 8:** Run `npm run build` and inspect for dead navigation or fabricated claims.

### Task 6: Responsive and Accessibility Pass

**Files:**
- Modify: `src/home.css`
- Modify: `src/pages/Home.jsx`

- [ ] **Step 1:** At 560px and 900px, disable parallax and sticky motion where the layout falls back to native scrolling.
- [ ] **Step 2:** Verify every button and link has a visible keyboard focus ring that meets contrast.
- [ ] **Step 3:** Verify every split word or character has an `aria-label` on the parent and decorative pieces use `aria-hidden="true"`.
- [ ] **Step 4:** Verify normal, dark, and placeholder states maintain 4.5:1 contrast for normal text and 3:1 for large text.
- [ ] **Step 5:** Add fixed aspect-ratio wrappers to every media element and verify no layout shift from loading real images.
- [ ] **Step 6:** Verify no section has horizontal page overflow and no text escapes its container.
- [ ] **Step 7:** Run `npm run build`.
- [ ] **Step 8:** Run the app with `npm run dev -- --host 127.0.0.1`, load it in a browser, and record element-by-element click-through evidence.

### Task 7: Delivery Gate and Final Verification

**Files:**
- No source changes unless verification finds a defect.

- [ ] **Step 1:** Run `npm run build` and confirm exit code 0.
- [ ] **Step 2:** Exercise package cards, package booking links, service hover/focus/click, studio rail, mobile menu if present, auth links, and contact mail link.
- [ ] **Step 3:** Check 390px, 560px, 900px, and desktop layouts against no overflow, no clipping, and no broken sticky behavior.
- [ ] **Step 4:** Check reduced-motion behavior and confirm all content renders immediately.
- [ ] **Step 5:** Run the antislop core Delivery Gate and list one PASS line per item with concrete evidence.
- [ ] **Step 6:** Record the final changed file list and placeholder replacement instructions in the handoff.
