import { useRef } from 'react';
import { Link } from 'react-router-dom';
import SiteLayout from '../components/SiteLayout';
import TnPageHero from '../components/tn/TnPageHero';
import { Chars } from '../components/tn/Chars';
import { useTn } from '../components/tn/context';
import useTnReveal from '../components/tn/useTnReveal';
import Magnet from '../components/reactbits/Magnet';
import { useSettings } from '../lib/useSettings';
import StudioMap, { mapsLink } from '../components/tn/StudioMap';
import { igAccounts, igHandle } from '../lib/social';
import { waLink } from '../lib/api';

export default function Contact() {
  return (
    <SiteLayout footerImage="/landing/still-05.jpg">
      <ContactContent />
    </SiteLayout>
  );
}

function ContactContent() {
  const s = useSettings();
  const { reduce } = useTn();
  const ref = useRef(null);
  useTnReveal(ref, [s.wa_number, s.studio_email, s.studio_address]);
  const wa = s.wa_number ? waLink(s.wa_number, `Halo ${s.studio_name || 'titiknol creative'}, saya tertarik dengan jasa fotografi. Boleh minta info lebih lanjut mengenai paket dan harganya?`) : null;
  const place = s.maps_query || s.studio_address;
  const rows = [
    ['Alamat', s.studio_address || 'Yogyakarta, Indonesia', place ? mapsLink(place) : null],
    ['Jam operasional', s.open_hours || 'Setiap hari, 08:00 - 20:00', null],
    ['WhatsApp', s.wa_number ? `+${s.wa_number}` : 'Belum diatur', wa],
    ['Email', s.studio_email || 'project.titiknollcreative@gmail.com', `mailto:${s.studio_email || 'project.titiknollcreative@gmail.com'}`],
    ...igAccounts(s).map(({ label, href }) => [`Instagram · ${label}`, igHandle(href), href]),
  ];

  return (
    <div ref={ref}>
      <TnPageHero
        kicker="Kontak"
        lines={['Mari', 'Bercerita']}
        desc="Tanya konsep, lokasi, atau kebutuhan khusus lewat WhatsApp. Untuk memesan dan membayar, gunakan sistem pemesanan agar jadwalmu langsung terkunci."
      />

      <section className="tn-sec2 tn-contact-wrap" aria-labelledby="tn-contact-h">
        <div>
          <h2 className="tn-serif tn-h2" id="tn-contact-h" data-tn-chars><Chars text="Hubungi Kami" /></h2>
          <dl className="tn-contact-list">
            {rows.map(([label, value, href]) => (
              <div key={label} data-tn-fade>
                <dt>{label}</dt>
                <dd className="tn-serif">{href ? <a className="tn-link" href={href} target={href.startsWith('mailto') ? undefined : '_blank'} rel="noopener noreferrer">{value}</a> : value}</dd>
              </div>
            ))}
          </dl>
        </div>
        <aside className="tn-contact-side" data-tn-fade>
          <div className="tn-contact-media" data-tn-img data-cursor="view"><img src="/landing/still-01.jpg" alt="Sesi foto di studio titiknol creative" loading="lazy" /></div>
          <div className="tn-contact-actions">
            {wa && (
              <Magnet padding={60} magnetStrength={3} respectReducedMotion={reduce} wrapperClassName="tn-magnet">
                <a className="tn-btn tn-btn-plum" href={wa} target="_blank" rel="noopener noreferrer">Chat via WhatsApp</a>
              </Magnet>
            )}
            <Magnet padding={60} magnetStrength={3} respectReducedMotion={reduce} wrapperClassName="tn-magnet">
              <Link className="tn-btn tn-btn-ghost" to="/book/new">Pesan &amp; bayar online</Link>
            </Magnet>
          </div>
          <p className="tn-contact-note">Pesanan lewat website hanya dibayar melalui Midtrans. Untuk pesanan yang dicatat admin, pastikan kamu membayar sesuai arahan dari nomor WhatsApp resmi kami.</p>
        </aside>
      </section>

      {place && (
        <section className="tn-sec2" aria-labelledby="tn-map-h">
          <h2 className="tn-serif tn-h2" id="tn-map-h" data-tn-chars><Chars text="Lokasi Studio" /></h2>
          <StudioMap query={place} />
        </section>
      )}
    </div>
  );
}
