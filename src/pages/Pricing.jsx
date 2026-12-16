import { useEffect, useMemo, useState } from 'react';
import SiteLayout from '../components/SiteLayout';
import Plans from '../components/Plans';
import { isSupabaseConfigured } from '../lib/supabase';
import { fetchPackagesWithCategory } from '../lib/api';
import { useSettings } from '../lib/useSettings';

export default function Pricing() {
  const s = useSettings();
  const [pk, setPk] = useState([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    if (!isSupabaseConfigured) { setLoading(false); return; }
    fetchPackagesWithCategory().then((d) => setPk(d.filter((p) => p.is_active !== false))).catch(() => {}).finally(() => setLoading(false));
  }, []);
  const groups = useMemo(() => {
    const m = new Map();
    pk.forEach((p) => { const k = p.service?.name || 'Paket sesi foto'; m.set(k, [...(m.get(k) || []), p]); });
    return [...m.entries()];
  }, [pk]);

  return (
    <SiteLayout>
      <section className="page-hero"><small>Pricing plans</small><h1>Pilih <em>paket</em>mu</h1><p>Harga sudah termasuk fasilitas yang tertera. Bayar DP 50% untuk mengunci jadwal, atau langsung lunas.</p></section>
      <section className="sec" style={{ paddingTop: 40 }}>
        {loading ? <p className="empty">Memuat paket…</p> : groups.length ? groups.map(([g, list]) => (
          <div className="plan-group" key={g}>{groups.length > 1 && <h3>{g}</h3>}<Plans packages={list} /></div>
        )) : <p className="empty">Belum ada paket aktif.</p>}
        <div className="note">
          <p><b>Skema pembayaran.</b> DP 50% dibayar saat memesan; sisanya dilunasi paling lambat {s.settlement_due_days || 1} hari sebelum sesi lewat halaman pesananmu. Metode: virtual account, QRIS, dan e-wallet via Midtrans.</p>
          <p><b>Pembatalan.</b> Refund penuh bila diajukan minimal {s.refund_full_days || 3} hari sebelum sesi; kurang dari itu DP tidak dikembalikan.</p>
        </div>
      </section>
    </SiteLayout>
  );
}
