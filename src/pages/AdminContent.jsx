import { useCallback, useEffect, useState } from 'react';
import { Loader2, Trash2, Pencil, Plus } from 'lucide-react';
import { adminList, adminUpsert, adminRemove, adminSettings, saveSettings, uploadPortfolioImage, subscribeToTables } from '../lib/api';

const SECTION_LABEL = { hero: 'Hero beranda', studio: 'Sudut studio' };
// Peta gambar beranda (tema sinematik): Hero beranda urutan 1 = layar pembuka, 2 = latar "Cara kami" (hasil kolase),
// 3 = foto "Biasa berakhir di sini", 4 = latar "Paket tersedia". Portofolio terbit mengisi kolase, chapter 01–03,
// kalimat besar, dan "Karya sebelumnya". Foto layanan & paket diatur di menu Layanan.
const TABS = {
  site_images: {
    label: 'Gambar Landing', title: (r) => r.title || '(tanpa judul)', sub: (r) => SECTION_LABEL[r.section] || r.section,
    note: 'Hero beranda dipakai berurutan menurut kolom Urutan: foto ke-1 = layar pembuka, ke-2 = latar "Cara kami", ke-3 = foto yang melintas di "Biasa berakhir di sini", ke-4 = latar "Paket tersedia". Bila kosong, beranda memakai gambar bawaan. Sudut studio: dipakai di halaman Tentang. Foto lama otomatis dihapus dari penyimpanan saat diganti atau dihapus.',
    fields: [['image_url', 'Foto', 'image'], ['section', 'Letak gambar', 'select', [['hero', 'Hero beranda (latar layar pembuka)'], ['studio', 'Sudut studio (halaman Tentang)']]], ['title', 'Judul', 'text'], ['description', 'Deskripsi singkat', 'textarea'], ['sort_order', 'Urutan', 'number'], ['is_published', 'Tampilkan', 'check']],
    blank: { section: 'hero', title: '', description: '', image_url: '', sort_order: 0, is_published: true },
  },
  portfolio_items: {
    label: 'Foto Beranda & Portofolio', title: (r) => r.title, sub: (r) => r.category,
    fields: [['image_url', 'Foto', 'image'], ['title', 'Judul', 'text'], ['category', 'Kategori (mis. Wisuda)', 'text'], ['description', 'Deskripsi', 'textarea'], ['sort_order', 'Urutan', 'number'], ['is_featured', 'Prioritaskan di beranda', 'check'], ['is_published', 'Terbit', 'check']],
    blank: { title: '', category: '', image_url: '', description: '', sort_order: 0, is_featured: false, is_published: true },
  },
  testimonials: {
    label: 'Testimoni', title: (r) => r.customer_name, sub: (r) => r.quote,
    fields: [['customer_name', 'Nama pelanggan', 'text'], ['role_label', 'Keterangan (mis. Wisudawan)', 'text'], ['quote', 'Isi testimoni', 'textarea'], ['sort_order', 'Urutan', 'number'], ['is_published', 'Terbit', 'check']],
    blank: { customer_name: '', role_label: '', quote: '', sort_order: 0, is_published: true },
  },
};
const SETTING_LABEL = {
  studio_name: 'Nama studio', wa_number: 'Nomor WhatsApp (format 62812…, tanpa + atau 0)', studio_email: 'Email studio', studio_address: 'Alamat',
  open_hours: 'Jam operasional', instagram_url: 'URL Instagram', tiktok_url: 'URL TikTok', youtube_url: 'URL YouTube',
  admin_notify_email: 'Email admin penerima notifikasi (pesanan/pembayaran baru)', refund_full_days: 'Refund penuh bila batal ≥ N hari sebelum sesi', settlement_due_days: 'Pelunasan paling lambat N hari sebelum sesi',
};

export default function AdminContent() {
  const [tab, setTab] = useState('site_images');
  return (
    <div className="adm">
      <div className="adm-tabs">
        {Object.entries(TABS).map(([k, t]) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{t.label}</button>)}
        <button className={tab === 'settings' ? 'on' : ''} onClick={() => setTab('settings')}>Pengaturan</button>
      </div>
      {tab === 'portfolio_items' && <p className="bk-note">Beranda memakai foto berstatus Terbit (yang dicentang “Prioritaskan” didahulukan): 8 foto mengisi kolase, foto berikutnya mengisi chapter 01–03 dan kalimat besar, dan foto pertama tampil besar di “Karya sebelumnya”. Atur urutan lewat kolom Urutan. Foto layanan dan foto paket diatur di menu Layanan.</p>}
      {tab === 'settings' ? <Settings /> : <Crud key={tab} table={tab} cfg={TABS[tab]} />}
    </div>
  );
}

function Crud({ table, cfg }) {
  const [rows, setRows] = useState(null);
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const load = useCallback(() => adminList(table).then(setRows).catch((e) => setErr(e.message)), [table]);
  useEffect(() => {
    void load();
    return subscribeToTables([table], () => { void load(); }, { channelName: `admin-content-${table}` });
  }, [load, table]);

  const save = async (e) => {
    e.preventDefault(); setBusy(true); setErr('');
    try {
      if (['portfolio_items', 'site_images'].includes(table) && !form.image_url) throw new Error('Unggah foto terlebih dahulu');
      await adminUpsert(table, form); setForm(null); await load();
    } catch (x) { setErr(x.message); } finally { setBusy(false); }
  };
  const upload = async (file) => {
    if (!file) return;
    setBusy(true); setErr('');
    try { const url = await uploadPortfolioImage(file); setForm((f) => ({ ...f, image_url: url })); } catch (x) { setErr(x.message); } finally { setBusy(false); }
  };
  const del = async (r) => { if (window.confirm('Hapus item ini?')) { try { await adminRemove(table, r.id); await load(); } catch (x) { setErr(x.message); } } };

  if (!rows) return <div className="loading-screen"><Loader2 size={28} className="spinner" /></div>;
  return (
    <>
      {cfg.note && <p className="bk-note">{cfg.note}</p>}
      {err && <p className="bk-error" role="alert">{err}</p>}
      {!form && <button className="btn-primary" onClick={() => setForm({ ...cfg.blank })}><Plus size={16} /> Tambah</button>}
      {form && (
        <form className="adm-form" onSubmit={save}>
          {cfg.fields.map(([name, label, type, options]) => type === 'check' ? (
            <label key={name} className="adm-check"><input type="checkbox" checked={!!form[name]} onChange={(e) => setForm({ ...form, [name]: e.target.checked })} /> {label}</label>
          ) : type === 'select' ? (
            <label key={name} className="bk-field">{label}
              <select className="adm-input adm-select" value={form[name] ?? ''} onChange={(e) => setForm({ ...form, [name]: e.target.value })}>{options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
            </label>
          ) : type === 'image' ? (
            <div key={name} className="bk-field">{label} (JPG/PNG/WebP, maks 5 MB)
              {form.image_url && <img src={form.image_url} alt="" className="adm-thumb big" />}
              <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => upload(e.target.files?.[0])} />
            </div>
          ) : (
            <label key={name} className="bk-field">{label}
              {type === 'textarea' ? <textarea rows={3} value={form[name] ?? ''} onChange={(e) => setForm({ ...form, [name]: e.target.value })} required={name !== 'description'} />
                : <input type={type} value={form[name] ?? ''} onChange={(e) => setForm({ ...form, [name]: type === 'number' ? Number(e.target.value) : e.target.value })} required={['title', 'customer_name', 'question'].includes(name)} />}
            </label>
          ))}
          <div className="adm-actions"><button className="btn-primary" disabled={busy}>{busy ? 'Menyimpan…' : 'Simpan'}</button><button type="button" className="btn-secondary" onClick={() => setForm(null)}>Batal</button></div>
        </form>
      )}
      <ul className="adm-rows">
        {rows.map((r) => (
          <li key={r.id}>
            {r.image_url && <img src={r.image_url} alt="" className="adm-thumb" />}
            <div><b>{cfg.title(r)}</b>{!r.is_published && <em> · draf</em>}<small>{cfg.sub(r)}</small></div>
            <button className="btn-icon" onClick={() => setForm(r)} aria-label="Ubah"><Pencil size={16} /></button>
            <button className="btn-icon" onClick={() => del(r)} aria-label="Hapus"><Trash2 size={16} /></button>
          </li>
        ))}
        {!rows.length && <li className="bk-muted">Belum ada data.</li>}
      </ul>
    </>
  );
}

function Settings() {
  const [vals, setVals] = useState(null);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  useEffect(() => {
    let timer;
    const load = () => adminSettings().then((r) => setVals(Object.fromEntries(r.map((x) => [x.key, x.value])))).catch((e) => setErr(e.message));
    void load();
    const unsubscribe = subscribeToTables(['site_settings'], () => {
      clearTimeout(timer);
      timer = setTimeout(() => { void load(); }, 150);
    }, { channelName: 'admin-site-settings' });
    return () => { clearTimeout(timer); unsubscribe(); };
  }, []);
  if (!vals) return err ? <p className="bk-error">{err}</p> : <div className="loading-screen"><Loader2 size={28} className="spinner" /></div>;
  const save = async (e) => {
    e.preventDefault(); setMsg(''); setErr('');
    try { await saveSettings(vals); setMsg('Tersimpan. Muat ulang halaman publik untuk melihat perubahan.'); } catch (x) { setErr(x.message); }
  };
  return (
    <form className="adm-form" onSubmit={save}>
      {Object.keys(SETTING_LABEL).map((k) => <label key={k} className="bk-field">{SETTING_LABEL[k]}<input value={vals[k] ?? ''} onChange={(e) => setVals({ ...vals, [k]: e.target.value })} /></label>)}
      {msg && <p className="bk-note">{msg}</p>}{err && <p className="bk-error">{err}</p>}
      <div className="adm-actions"><button className="btn-primary">Simpan pengaturan</button></div>
    </form>
  );
}
