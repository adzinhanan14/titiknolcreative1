import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Image, Play, ChevronRight } from 'lucide-react';
import { isSupabaseConfigured } from '../lib/supabase';
import { fetchServices } from '../lib/api';

const FALLBACK_SERVICES = [
  {
    id: null,
    name: 'Foto Wisuda',
    description:
      'Foto wisuda untuk wisudawan dan mahasiswa, dengan pilihan latar studio.',
    sample_photo_url: null,
  },
  {
    id: null,
    name: 'Pasangan & Prewedding',
    description:
      'Sesi pasangan dan prewedding. Santai, natural, tanpa kaku.',
    sample_photo_url: null,
  },
  {
    id: null,
    name: 'Foto Keluarga',
    description:
      'Potret keluarga dalam satu frame, dari yang kecil sampai yang paling senior.',
    sample_photo_url: null,
  },
  {
    id: null,
    name: 'Foto Produk',
    description:
      'Foto produk untuk pelaku UMKM agar tampilan jualanmu lebih meyakinkan.',
    sample_photo_url: null,
  },
  {
    id: null,
    name: 'Dokumentasi Acara',
    description:
      'Dokumentasi untuk penyelenggara acara, dari acara kecil sampai besar.',
    sample_photo_url: null,
  },
];

export default function ServicesCatalog() {
  const [services, setServices] = useState(FALLBACK_SERVICES);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }
    fetchServices()
      .then((data) => {
        if (mounted && data.length) setServices(data);
      })
      .catch(() => {})
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#10100f] text-[#f3f0e9] font-sans flex flex-col items-center justify-center gap-3">
        <div
          className="w-8 h-8 border-2 border-[#c9a36e] border-t-transparent rounded-full animate-spin"
          role="status"
          aria-label="Memuat"
        />
        <p className="text-[#c4c0b7] text-sm">Memuat layanan&hellip;</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#10100f] text-[#f3f0e9] font-sans">
      <header className="header">
        <div className="brand">
          <a className="mark" aria-label="Titiknol">
            0
          </a>
          <span>Titiknol Creative</span>
        </div>
        <nav className="nav" aria-label="Utama">
          <Link to="/">Beranda</Link>
          <Link to="/layanan" className="text-[#d5a96c] font-semibold">
            Layanan
          </Link>
          <Link to="/book/new" className="nav-cta">
            <Play size={16} strokeWidth={2.5} />
            <span>Pesan sesi</span>
          </Link>
        </nav>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-12">
        <section className="mb-12">
          <h2 className="text-4xl md:text-5xl font-light tracking-tight mb-3">
            Layanan Kami
          </h2>
          <p className="text-[#c4c0b7] text-lg max-w-2xl">
            Pilih jenis sesi foto yang ingin kamu pesan. Setiap layanan dapat
            dikombinasikan dengan paket yang tersedia.
          </p>
        </section>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {services.map((s) => (
            <article
              key={s.id || s.name}
              className="group relative rounded-xl border border-[#3a3833] bg-[#171613] p-5 hover:border-[#c9a36e]/60 transition-colors"
            >
              <div className="aspect-video rounded-lg overflow-hidden mb-4 bg-[#3a3833]">
                {s.sample_photo_url ? (
                  <img
                    src={s.sample_photo_url}
                    alt={s.name}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center text-[#6b6860]">
                    <Image size={32} className="mx-auto mb-2" />
                    <span className="text-xs font-mono">Belum ada foto</span>
                  </div>
                )}
              </div>
              <h3 className="text-lg font-semibold mb-1">{s.name}</h3>
              <p className="text-[#c4c0b7] text-sm mb-4 line-clamp-2">
                {s.description}
              </p>
              <Link
                to={`/layanan/${s.id || ''}`}
                className="inline-flex items-center gap-2 text-sm font-medium text-[#d5a96c] hover:underline"
              >
                Lihat detail <ChevronRight size={16} strokeWidth={2} />
              </Link>
            </article>
          ))}
        </div>

        <section className="mt-16 pt-12 border-t border-[#ffffff18] text-center">
          <p className="text-[#c4c0b7] text-sm">
            Belum menemukan yang cocok?{' '}
            <Link to="/book/new" className="text-[#d5a96c] hover:underline font-medium">
              Kustomisasi sesi
            </Link>{' '}
            atau hubungi kami melalui{' '}
            <a
              href="mailto:hello@titiknolcreative.com"
              className="text-[#d5a96c] hover:underline"
            >
              email
            </a>
            .
          </p>
        </section>
      </main>
    </div>
  );
}
