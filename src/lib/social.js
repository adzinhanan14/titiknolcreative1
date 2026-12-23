export const IG_MAIN = 'https://www.instagram.com/titiknol_creative/';
export const IG_STUDIO = 'https://www.instagram.com/titiknol.studio/';

/** "https://www.instagram.com/titiknol.studio/?hl=id" → "@titiknol.studio" */
export const igHandle = (url) => '@' + String(url).replace(/^https?:\/\/(www\.)?instagram\.com\//i, '').replace(/[/?#].*$/, '');

/** Dua akun Instagram: karya (utama) dan studio. */
export const igAccounts = (s) => [
  { label: 'Prewedding & wedding', href: s.instagram_url || IG_MAIN },
  { label: 'Studio foto', href: s.instagram_studio_url || IG_STUDIO },
];
