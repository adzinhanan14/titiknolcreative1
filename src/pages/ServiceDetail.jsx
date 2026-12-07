import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ChevronLeft, Play, Check, Clock, Image } from 'lucide-react';
import { fetchService } from '../lib/api';
import { fetchPackagesWithCategory } from '../lib/api';
import { isSupabaseConfigured } from '../lib/supabase';
import { rupiah } from '../lib/api';

export default function ServiceDetail() {
  const { id } = useParams();
  const [service, setService] = useState(null);
  const [packages, setPackages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    let mounted = true;
    const load = async () => {
      if (!isSupabaseConfigured) {
        setLoading(false);
        setNotFound(true);
        return;
      }
      try {
        const [svc, allPackages] = await Promise.all([
          fetchService(id),
          fetchPackagesWithCategory(),
        ]);
        if (!mounted) return;
        setService(svc);
        setPackages(
          allPackages.filter(
            (p) => p.service_id === id || p.service?.name === svc.name
          )
        );
      } catch (err) {
        if (!mounted) return;
        setNotFound(true);
      } finally {
        if (mounted) setLoading(false);
      }
    };
    load();
    return () => {
      mounted = false;
    };
  }, [id]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#10100f] text-[#f3f0e9] font-sans flex flex-col items-center justify-center gap-3">
        <div
          className="w-8 h-8 border-2 border-[#c9a36e] border-t-transparent rounded-full animate-spin"
          role="status"
          aria-label="Memuat"
        />
        <p className="text-[#c4c0b7] text-sm">Memuat detail layanan&hellip;</p>
      </div>
    );
  }

  if (notFound || !service) {
    return (
      <div className="min-h-screen bg-[#10100f] text-[#f3f0e9] font-sans flex flex-col items-center justify-center text-center px-6 py-12">
        <h2 className="text-2xl font-semibold mb-3">Layanan tidak ditemukan</h2>
        <p className="text-[#c4c0b7] mb-6">Layanan yang kamu cari tidak tersedia.</p>
        <Link to="/layanan" className="text-[#d5a96c] hover:underline font-medium">
          <ChevronLeft size={16} strokeWidth={2} className="mr-2" />
          Kembali ke daftar layanan
        </Link>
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
          <Link to="/layanan">Layanan</Link>
          <Link to="/book/new" className="nav-cta">
            <Play size={16} strokeWidth={2.5} />
            <span>Pesan sesi</span>
          </Link>
        </nav>
      </header>

      <main className="max-w-4xl mx-auto px-6 py-12">
        <Link
          to="/layanan"
          className="inline-flex items-center gap-2 text-sm text-[#c4c0b7] hover:text-[#f3f0e9] mb-8"
        >
          <ChevronLeft size={16} strokeWidth={2} />
          Kembali ke daftar layanan
        </Link>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <div className="relative rounded-xl overflow-hidden border border-[#3a3833] bg-[#171613] aspect-video lg:aspect-[4/3]">
            {service.sample_photo_url ? (
              <img
                src={service.sample_photo_url}
                alt={service.name}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center text-[#6b6860]">
                <Image size={48} className="mb-3" />
                <span className="text-xs font-mono">Belum ada foto contoh</span>
              </div>
            )}
          </div>

          <div>
            <h1 className="text-3xl md:text-4xl font-light tracking-tight mb-3">
              {service.name}
            </h1>
            <p className="text-[#c4c0b7] text-lg mb-6 leading-relaxed">
              {service.description}
            </p>

            <div className="mb-8">
              <h2 className="text-xl font-semibold mb-4">Paket Tersedia</h2>
              {packages.length === 0 ? (
                <p className="text-[#c4c0b7] text-sm">
                  Belum ada paket yang tersedia untuk layanan ini.
                </p>
              ) : (
                <div className="space-y-3">
                  {packages.map((p) => (
                    <div
                      key={p.id}
                      className="rounded-lg border border-[#3a3833] bg-[#171613] p-4 hover:border-[#c9a36e]/60 transition-colors"
                    >
                      <div className="flex justify-between items-baseline mb-2">
                        <h3 className="text-lg font-semibold">{p.name}</h3>
                        <span className="text-xl font-mono text-[#c9a36e]">
                          {rupiah(p.price)}
                        </span>
                      </div>
                      {p.description && (
                        <p className="text-[#c4c0b7] text-sm mb-3 line-clamp-2">
                          {p.description}
                        </p>
                      )}
                      <div className="flex items-center gap-3 text-sm text-[#c4c0b7] mb-3">
                        <Clock size={14} strokeWidth={2} />
                        <span>
                          {p.duration_minutes ? p.duration_minutes + ' menit' : '-'}
                        </span>
                      </div>
                      {p.facilities && (
                        <div className="mb-3">
                          <span className="block text-xs text-[#777166] mb-1">
                            Fasilitas
                          </span>
                          <p className="text-[#f3f0e9] text-sm line-clamp-2">
                            {p.facilities}
                          </p>
                        </div>
                      )}
                      <Link
                        to={`/book/new?package=${p.id}`}
                        className="inline-flex items-center justify-center gap-2 w-full py-3 px-4 rounded-lg border border-[#c9a36e] bg-[#c9a36e]/10 text-[#c9a36e] text-sm font-medium hover:bg-[#c9a36e]/20 transition-colors"
                      >
                        <Play size={16} strokeWidth={2.5} />
                        Pilih paket ini
                      </Link>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="pt-6 border-t border-[#ffffff18]">
              <p className="text-[#c4c0b7] text-sm mb-3">
                Siap booking? Pilih paket di atas, lalu pilih jadwal dan bayar
                DP langsung dari website.
              </p>
              <p className="text-[#c4c0b7] text-sm">
                Belum masuk?{' '}
                <Link to="/login" className="text-[#d5a96c] hover:underline font-medium">
                  Silakan login
                </Link>{' '}
                atau{' '}
                <Link to="/register" className="text-[#d5a96c] hover:underline font-medium">
                  daftar
                </Link>
                terlebih dahulu.
              </p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
