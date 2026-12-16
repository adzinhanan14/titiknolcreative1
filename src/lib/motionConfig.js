/**
 * Pengaturan gerak beranda (satu tempat).
 *
 * REDUCED_MOTION_MODE menentukan perilaku di perangkat yang mengaktifkan
 * "kurangi animasi" (Windows: Settings > Accessibility > Visual effects > Animation effects = Off;
 * macOS/iOS: Reduce motion; Android: Remove animations).
 *
 *  - 'soften'  (bawaan) : animasi GSAP, motion, dan ReactBits tetap berjalan, tetapi lebih tenang:
 *                         smooth scroll lebih ringan dan parallax hero dimatikan.
 *  - 'respect'          : ikuti pengaturan perangkat sepenuhnya, semua animasi mati dan konten tampil statis.
 *  - 'ignore'           : selalu animasi penuh, mengabaikan pengaturan perangkat.
 */
export const REDUCED_MOTION_MODE = 'soften';

export const prefersReducedMotion = () =>
  typeof window !== 'undefined' && (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false);

/** true = semua animasi dimatikan (hanya pada mode 'respect'). */
export const motionOff = () => REDUCED_MOTION_MODE === 'respect' && prefersReducedMotion();

/** true = animasi tetap jalan dengan versi lebih tenang (mode 'soften' + perangkat meminta reduced motion). */
export const motionSoft = () => REDUCED_MOTION_MODE === 'soften' && prefersReducedMotion();
