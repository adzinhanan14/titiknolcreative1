// Dijalankan setelah `vite build`. WhatsApp, Instagram, dan Facebook tidak menjalankan JavaScript,
// jadi setiap halaman publik butuh file HTML sendiri dengan judul dan pratinjaunya.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { PAGES, PRIVATE_PAGE, SITE_URL, seoFor } from '../src/lib/seo.js';

const esc = (t) => t.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const base = readFileSync('dist/index.html', 'utf8');

function render(p) {
  let html = base;
  const swap = (re, to) => {
    if (!re.test(html)) throw new Error(`seo: ${re} tidak ditemukan di index.html`);
    html = html.replace(re, () => to);
  };
  swap(/<title>[^<]*<\/title>/, `<title>${esc(p.title)}</title>`);
  swap(/<meta name="description"[^>]*>/, `<meta name="description" content="${esc(p.desc)}" />`);
  swap(/<meta property="og:title"[^>]*>/, `<meta property="og:title" content="${esc(p.title)}" />`);
  swap(/<meta property="og:description"[^>]*>/, `<meta property="og:description" content="${esc(p.desc)}" />`);
  if (p.url) {
    swap(/<link rel="canonical"[^>]*>/, `<link rel="canonical" href="${p.url}" />`);
    swap(/<meta property="og:url"[^>]*>/, `<meta property="og:url" content="${p.url}" />`);
  } else {
    swap(/\s*<link rel="canonical"[^>]*>/, '');
    swap(/<meta name="robots"[^>]*>/, '<meta name="robots" content="noindex" />');
  }
  return html;
}

for (const path of Object.keys(PAGES)) {
  if (path !== '/') mkdirSync(`dist${path}`, { recursive: true });
  writeFileSync(`dist${path === '/' ? '' : path}/index.html`, render(seoFor(path)));
}
// Halaman pribadi dan alamat yang tidak dikenal
writeFileSync('dist/app.html', render(PRIVATE_PAGE));
writeFileSync('dist/404.html', render(PRIVATE_PAGE));

const urls = Object.keys(PAGES).map((p) => `  <url><loc>${seoFor(p).url}</loc></url>`).join('\n');
writeFileSync('dist/sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`);
writeFileSync('dist/robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${SITE_URL}/sitemap.xml\n`);
console.log(`seo: ${Object.keys(PAGES).length} halaman, sitemap.xml, robots.txt`);
