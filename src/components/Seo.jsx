import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { seoFor } from '../lib/seo';

const set = (sel, attr, value) => document.head.querySelector(sel)?.setAttribute(attr, value);

/** Menyesuaikan judul dan meta saat berpindah halaman tanpa memuat ulang. */
export default function Seo() {
  const { pathname } = useLocation();
  useEffect(() => {
    const p = seoFor(pathname);
    document.title = p.title;
    set('meta[name="description"]', 'content', p.desc);
    set('meta[name="robots"]', 'content', p.noindex ? 'noindex' : 'index, follow, max-image-preview:large');
    set('meta[property="og:title"]', 'content', p.title);
    set('meta[property="og:description"]', 'content', p.desc);
    let link = document.head.querySelector('link[rel="canonical"]');
    if (!p.url) { link?.remove(); return; }
    set('meta[property="og:url"]', 'content', p.url);
    if (!link) { link = document.createElement('link'); link.rel = 'canonical'; document.head.append(link); }
    link.href = p.url;
  }, [pathname]);
  return null;
}
