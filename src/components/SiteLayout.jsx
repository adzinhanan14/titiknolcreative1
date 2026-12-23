import TnShell from './tn/TnShell';

/**
 * Layout semua halaman publik. Sekarang memakai kerangka sinematik yang sama dengan beranda
 * (header, menu overlay, smooth scroll, footer "Abadikan Momen"). API tetap: <SiteLayout>{children}</SiteLayout>.
 */
export default function SiteLayout({ children, footerImage }) {
  return (
    <TnShell footerImage={footerImage}>
      <main id="tn-main" className="tn-page">{children}</main>
    </TnShell>
  );
}
