import { useSettings } from '../lib/useSettings';
import { igAccounts } from '../lib/social';
import { businessData } from '../lib/seo';

/** Data studio (alamat, telepon, jam buka) dalam format yang dibaca Google. */
export default function BusinessData() {
  const s = useSettings();
  const data = businessData(s, [...igAccounts(s).map((a) => a.href), s.tiktok_url, s.youtube_url].filter(Boolean));
  if (!data) return null;
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }} />;
}
