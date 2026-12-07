# Titiknol Cinematic Landing Design

## Intent

Upgrade the existing Titiknol Creative landing page with cinematic scroll interactions for a Yogyakarta photography studio while preserving its identity, content, booking flow, and Supabase integration.

## Goals

- Preserve existing package data, `fetchPackages()` fallback behavior, booking links, authentication links, service state, and section IDs.
- Preserve the existing cream, dark, gold, muted, and paper palette, plus the Inter Tight typographic direction.
- Add scroll-led motion with Framer Motion using reusable components.
- Keep all motion usable with reduced-motion preferences and all interactions keyboard accessible.
- Add a real responsive layout for desktop and mobile.
- Keep placeholder photography easy to replace from one media source location.

## Non-goals

- No auth, dashboard, admin, booking, or Supabase library changes.
- No copy changes unless required to add or complete the requested existing sections.
- No fabricated testimonials, metrics, prices, or customer claims.
- No additional UI dependencies beyond Lenis if it is needed after implementation.

## Constraints

- React 19, Vite 7, Tailwind 4, Framer Motion 12, React Router 7, Lucide React, and Supabase are the existing stack.
- Primary implementation files are `src/pages/Home.jsx` and `src/home.css`.
- Motion properties are limited to `transform`, `opacity`, `clip-path`, and light `filter`.
- The studio rail uses sticky scroll on larger devices and native horizontal scroll-snap below the mobile threshold.
- Reduced motion shows final content with a simple transition or no transition.

## Approaches considered

1. **Preserve the existing page structure and layer reusable motion components into it.** This is the selected approach because it protects working booking, routing, package, and service behavior.
2. Rewrite the page as an unrelated premium-agency template. This was rejected because it would risk changing the existing content model and booking behavior.
3. Install GSAP or another scroll library. This was rejected because Framer Motion already provides the required scroll and spring APIs.

## Visual and motion decisions

- Reading: premium Yogyakarta photo studio for customers choosing sessions, with dial values `ENERGY 2 / RHYTHM 3 / MOTION 2`.
- Identity motif: alternating cream and ink "curtain" sections, oversized editorial wordmarks, and thin gold or cream rules.
- Hero: a centered placeholder expands from roughly 26vw by 34vh to fill the sticky 200vh stage.
- Statement: words reveal sequentially inside a 250vh sticky stage, with a few softly floating placeholder images.
- Services: a sticky desktop state is divided across five items, with hover and focus retaining direct control over the active service.
- Packages: the dark section rises over the preceding light section, while package rows emphasize the row nearest the viewport center.
- Studio: a 300vh desktop stage turns vertical scroll into horizontal rail motion. Mobile uses native scroll-snap.
- Process: existing four steps remain authoritative; sequence lines and staggered entries replace repetitive cards.
- About: the missing section is added from existing project information. Real metrics are not invented. No metric section appears until real values are available.
- Contact: magnetic booking button, staggered real links, and the final wordmark reveal.

## Major implementation pieces

- `src/components/motion/ScrollExpandMedia.jsx`
- `src/components/motion/WordReveal.jsx`
- `src/components/motion/StickyStage.jsx`
- `src/components/motion/ScatterGallery.jsx`
- `src/components/motion/CountUp.jsx`
- `src/components/motion/GiantWordmark.jsx`
- `src/components/motion/Marquee.jsx`
- `src/components/motion/CursorFollower.jsx`

The components accept small, compositional props and check `useReducedMotion`. Media inputs support placeholders and actual `<img>` elements.

## Configuration

A single animation configuration object near the top of `Home.jsx` will own spring settings, scroll ranges, timing, mobile parallax factors, and placeholder media sources. Lenis will be added only if native scroll behavior plus `useScroll` proves insufficient.
