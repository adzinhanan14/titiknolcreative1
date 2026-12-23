import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Loader2, Trash2, Pencil, Plus, X, ImagePlus, Image as ImageIcon, Images, MessageSquareQuote, Settings2, Eye, EyeOff,
  Star, Upload, ExternalLink, Info, Save, AlertTriangle, Quote,
} from 'lucide-react';
import {
  adminList, adminUpsert, adminRemove, adminSettings, saveSettings, uploadPortfolioImage, discardUpload, subscribeToTables,
} from '../lib/api';
import Stars from '../components/Stars';
import { LANDING_SLOTS, LANDING_SECTIONS, slotRow } from '../lib/landingPhotos';

const SECTION_LABEL = { ...Object.fromEntries(LANDING_SECTIONS), studio: 'Sudut studio' };
const slotOf = (r) => LANDING_SLOTS.find((s) => s.section === r.section && s.sort_order === Number(r.sort_order));

// Posisi foto beranda ada di lib/landingPhotos.js. Foto layanan & paket diatur di menu Layanan.
const TABS = {
  site_images: {
    label: 'Foto beranda', icon: ImageIcon, image: true, noun: 'gambar',
    title: (r) => r.title || '(tanpa judul)', sub: (r) => slotOf(r)?.label || `${SECTION_LABEL[r.section] || r.section}${r.section === 'studio' ? '' : ' · tidak dipakai'}`,
    note: 'Semua foto yang sedang tampil di beranda ada di bawah. Klik salah satu untuk menggantinya. Menghapus foto pengganti mengembalikan foto bawaan. Foto layanan dan paket diganti di menu Layanan.',
    fields: [['image_url', 'Foto', 'image'], ['section', 'Letak gambar', 'select', [...LANDING_SECTIONS, ['studio', 'Sudut studio (halaman Tentang)']]], ['title', 'Judul', 'text'], ['description', 'Deskripsi singkat', 'textarea'], ['sort_order', 'Urutan', 'number'], ['is_published', 'Tampilkan di situs', 'check']],
    blank: { section: 'studio', title: '', description: '', image_url: '', sort_order: 0, is_published: true },
  },
  portfolio_items: {
    label: 'Portofolio', icon: Images, image: true, noun: 'foto',
    title: (r) => r.title, sub: (r) => r.category,
    note: 'Foto yang terbit tampil di lorong galeri beranda dan halaman Portofolio. Foto berbintang (prioritas) didahulukan.',
    fields: [['image_url', 'Foto', 'image'], ['title', 'Judul', 'text'], ['category', 'Kategori (mis. Prewedding)', 'text'], ['description', 'Deskripsi', 'textarea'], ['sort_order', 'Urutan', 'number'], ['is_featured', 'Prioritaskan di beranda', 'check'], ['is_published', 'Terbit', 'check']],
    blank: { title: '', category: '', image_url: '', description: '', sort_order: 0, is_featured: false, is_published: true },
  },
  testimonials: {
    label: 'Testimoni', icon: MessageSquareQuote, image: false, noun: 'testimoni',
    title: (r) => r.customer_name, sub: (r) => r.role_label,
    note: 'Ulasan dari customer masuk ke sini sebagai draf dan ditandai bintang. Tekan ikon mata untuk menampilkannya. Beranda menampilkan 6 testimoni dengan Urutan terkecil.',
    fields: [['customer_name', 'Nama pelanggan', 'text'], ['role_label', 'Keterangan (mis. Prewedding di Candi Prambanan)', 'text'], ['quote', 'Isi testimoni', 'textarea'], ['sort_order', 'Urutan', 'number'], ['is_published', 'Terbit', 'check']],
    blank: { customer_name: '', role_label: '', quote: '', sort_order: 0, is_published: true },
  },
};
const REQUIRED = ['title', 'customer_name', 'quote'];

const SETTING_GROUPS = [
  ['Identitas studio', [
    ['studio_name', 'Nama studio', 'text'],
    ['open_hours', 'Jam operasional', 'text', 'Senin–Sabtu, 09.00–17.00 WIB'],
    ['studio_address', 'Alamat', 'textarea'],
    ['maps_query', 'Lokasi di Google Maps', 'text', 'Nama studio, jalan, kota', 'Nama tempat atau alamat persis seperti di Google Maps. Dipakai peta di footer dan halaman Kontak.'],
  ]],
  ['Kontak', [
    ['wa_number', 'Nomor WhatsApp', 'tel', '6281234567890', 'Format 62…, tanpa + atau 0 di depan. Dipakai semua tombol WhatsApp di situs.'],
    ['studio_email', 'Email studio', 'email', 'halo@studio.com'],
    ['admin_notify_email', 'Email notifikasi admin', 'email', 'admin@studio.com', 'Menerima pemberitahuan pesanan dan pembayaran baru.'],
    ['admin_notify_wa', 'WhatsApp notifikasi admin', 'tel', '6281234567890', 'Menerima notifikasi WA otomatis (pesanan, pembayaran, pembatalan). Kosong = pakai Nomor WhatsApp studio.'],
  ]],
  ['Media sosial', [
    ['instagram_url', 'Instagram utama', 'url', 'https://instagram.com/…'],
    ['instagram_studio_url', 'Instagram studio', 'url', 'https://instagram.com/…'],
    ['tiktok_url', 'TikTok', 'url', 'https://tiktok.com/@…'],
    ['youtube_url', 'YouTube', 'url', 'https://youtube.com/@…'],
  ]],
  ['Kebijakan pesanan', [
    ['refund_full_days', 'Refund penuh bila batal', 'number', '3', 'hari sebelum sesi (atau lebih awal).'],
    ['settlement_due_days', 'Batas pelunasan', 'number', '1', 'hari sebelum sesi.'],
  ]],
];
const IMPORTANT = ['wa_number', 'studio_email', 'studio_address', 'admin_notify_email'];

export default function AdminContent() {
  const [tab, setTab] = useState('site_images');
  const [counts, setCounts] = useState({});
  const loadCounts = useCallback(async () => {
    try {
      const [a, b, c, s] = await Promise.all([adminList('site_images'), adminList('portfolio_items'), adminList('testimonials'), adminSettings()]);
      const pub = (l) => l.filter((r) => r.is_published).length;
      setCounts({
        site_images: [a.length, pub(a)], portfolio_items: [b.length, pub(b)], testimonials: [c.length, pub(c)],
        settings: [s.filter((x) => String(x.value || '').trim()).length, s.length, s.filter((x) => IMPORTANT.includes(x.key) && !String(x.value || '').trim()).length],
      });
    } catch { /* hitungan opsional */ }
  }, []);
  useEffect(() => {
    void loadCounts();
    return subscribeToTables(['site_images', 'portfolio_items', 'testimonials', 'site_settings'], () => { void loadCounts(); }, { channelName: 'admin-content-counts' });
  }, [loadCounts]);

  const c = (k, i = 0) => counts[k]?.[i] ?? '–';
  const missing = counts.settings?.[2] || 0;

  return (
    <div className="adm bko cnt">
      <div className="bko-head">
        <h2>Konten situs</h2>
        <p className="sch-sub">Foto, testimoni, dan informasi studio yang tampil di halaman publik.</p>
      </div>

      <div className="sch-stats cnt-stats" role="tablist" aria-label="Bagian konten">
        {Object.entries(TABS).map(([k, t]) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} className={`sch-stat cnt-stat ${tab === k ? 'on' : ''} ${k === 'site_images' ? 'total' : k === 'portfolio_items' ? 'available' : 'booked'}`} onClick={() => setTab(k)}>
            <span className="sch-stat-label"><t.icon size={13} />{t.label}</span>
            <b>{c(k)}</b>
            <small>{counts[k] ? (k === 'site_images' ? `foto pengganti, ${c(k, 1)} tampil` : `${c(k, 1)} tampil di situs${k === 'testimonials' && c(k) > c(k, 1) ? `, ${c(k) - c(k, 1)} draf` : ''}`) : 'Memuat…'}</small>
          </button>
        ))}
        <button type="button" role="tab" aria-selected={tab === 'settings'} className={`sch-stat cnt-stat ${tab === 'settings' ? 'on' : ''} ${missing ? 'fill' : 'held'}`} onClick={() => setTab('settings')}>
          <span className="sch-stat-label"><Settings2 size={13} />Pengaturan</span>
          <b>{counts.settings ? `${c('settings')}/${c('settings', 1)}` : '–'}</b>
          <small>{missing ? `${missing} info penting masih kosong` : 'Kolom terisi'}</small>
        </button>
      </div>

      {tab === 'settings' ? <Settings /> : <Crud key={tab} table={tab} cfg={TABS[tab]} />}
    </div>
  );
}

function Crud({ table, cfg }) {
  const [rows, setRows] = useState(null);
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [err, setErr] = useState('');
  const [notice, setNotice] = useState('');
  const [view, setView] = useState('');
  const fresh = useRef([]); // foto yang diunggah di form ini tapi belum disimpan

  const load = useCallback(() => adminList(table).then(setRows).catch((e) => setErr(e.message)), [table]);
  useEffect(() => {
    void load();
    return subscribeToTables([table], () => { void load(); }, { channelName: `admin-content-${table}` });
  }, [load, table]);

  const nextOrder = (section) => {
    const list = (rows || []).filter((r) => !section || r.section === section);
    return list.length ? Math.max(...list.map((r) => Number(r.sort_order) || 0)) + 1 : 1;
  };

  const openNew = () => {
    fresh.current = [];
    const blank = { ...cfg.blank };
    blank.sort_order = nextOrder(table === 'site_images' ? blank.section : null);
    setForm(blank);
    setErr('');
  };
  // Klik satu posisi beranda: ubah barisnya, atau siapkan baris baru untuk posisi itu.
  const openSlot = (slot) => {
    const row = rows.find((r) => r.section === slot.section && Number(r.sort_order) === slot.sort_order);
    fresh.current = [];
    setForm(row ? { ...row, is_published: true } : { ...cfg.blank, section: slot.section, sort_order: slot.sort_order, title: slot.label });
    setErr('');
  };
  const openEdit = (r) => { fresh.current = []; setForm({ ...r }); setErr(''); };

  // Tutup form: hapus foto baru yang tidak jadi dipakai agar tidak menumpuk di penyimpanan.
  const closeForm = async (savedUrl) => {
    const leftovers = fresh.current.filter((u) => u !== savedUrl);
    fresh.current = [];
    setForm(null);
    for (const u of leftovers) await discardUpload(u);
  };

  const save = async (e) => {
    e.preventDefault(); setBusy(true); setErr('');
    try {
      if (cfg.image && !form.image_url) throw new Error('Unggah foto terlebih dahulu.');
      await adminUpsert(table, { ...form, sort_order: Number(form.sort_order) || 0 });
      await closeForm(form.image_url);
      setNotice(form.id ? 'Perubahan disimpan.' : `${cfg.noun[0].toUpperCase() + cfg.noun.slice(1)} ditambahkan.`);
      await load();
    } catch (x) { setErr(x.message); } finally { setBusy(false); }
  };

  const upload = async (file) => {
    if (!file) return;
    setUploading(true); setErr('');
    try {
      const url = await uploadPortfolioImage(file);
      fresh.current.push(url);
      setForm((f) => ({ ...f, image_url: url, title: f.title || file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ') }));
    } catch (x) { setErr(x.message); } finally { setUploading(false); }
  };

  const del = async (r) => {
    if (!window.confirm(`Hapus “${cfg.title(r)}”?${cfg.image ? ' Fotonya juga akan dihapus dari penyimpanan.' : ''} Tindakan ini tidak bisa dibatalkan.`)) return;
    try { await adminRemove(table, r.id); setNotice('Item dihapus.'); if (form?.id === r.id) setForm(null); await load(); } catch (x) { setErr(x.message); }
  };

  const toggle = async (r, field) => {
    setRows((list) => list.map((x) => (x.id === r.id ? { ...x, [field]: !x[field] } : x)));
    try { await adminUpsert(table, { ...r, [field]: !r[field] }); } catch (x) { setErr(x.message); await load(); }
  };

  const shown = useMemo(() => {
    if (!rows) return [];
    if (view === 'live') return rows.filter((r) => r.is_published);
    if (view === 'draft') return rows.filter((r) => !r.is_published);
    if (view === 'review') return rows.filter((r) => r.rating);
    if (view) return rows.filter((r) => r.section === view);
    return rows;
  }, [rows, view]);

  if (!rows) return <div className="loading-screen"><Loader2 size={28} className="spinner" /></div>;

  const filters = [['', 'Semua', rows.length], ['live', 'Tampil', rows.filter((r) => r.is_published).length], ['draft', 'Draf', rows.filter((r) => !r.is_published).length]];
  if (table === 'testimonials') filters.push(['review', 'Ulasan customer', rows.filter((r) => r.rating).length]);
  if (table === 'site_images') filters.push(...Object.entries(SECTION_LABEL).map(([k, label]) => [k, label, rows.filter((r) => r.section === k).length]));

  return (
    <>
      <div className="cnt-note"><Info size={15} /><p>{cfg.note}</p></div>

      {table === 'site_images' && (
        LANDING_SECTIONS.map(([section, group]) => (
          <section key={section} className="cnt-slots" aria-label={group}>
            <h3>{group}</h3>
            <div className="cnt-hero-map">
              {LANDING_SLOTS.filter((s) => s.section === section).map((slot) => {
                const img = slotRow(rows, section, slot.sort_order);
                return (
                  <button type="button" key={slot.label} className="cnt-slot" onClick={() => openSlot(slot)} aria-label={`Ganti foto ${slot.label}`}>
                    <img src={img?.image_url || slot.fallback} alt="" loading="lazy" />
                    <span className="cnt-slot-edit"><Pencil size={13} /> Ganti</span>
                    <span className="cnt-slot-cap"><b>{slot.label}</b><small>{img ? 'Foto dari admin' : 'Foto bawaan'}</small></span>
                  </button>
                );
              })}
            </div>
          </section>
        ))
      )}

      {notice && <div className="auth-alert success" role="status"><span>{notice}</span><button onClick={() => setNotice('')} aria-label="Tutup"><X size={16} /></button></div>}
      {err && !form && <div className="auth-alert" role="alert"><span>{err}</span><button onClick={() => setErr('')} aria-label="Tutup"><X size={16} /></button></div>}

      <div className="bko-toolbar">
        <div className="bko-chips" role="tablist" aria-label="Filter">
          {filters.filter(([k, , n]) => k === '' || k === view || n).map(([k, label, n]) => (
            <button key={k || 'all'} role="tab" aria-selected={view === k} className={`bko-chip ${view === k ? 'on' : ''}`} onClick={() => setView(k)}>{label}<span>{n}</span></button>
          ))}
        </div>
        <button className="btn-primary" onClick={openNew}><Plus size={16} /> Tambah {cfg.noun}</button>
      </div>

      {!shown.length ? (
        <div className="sch-empty cnt-empty">
          {cfg.image ? <ImagePlus size={30} /> : <Quote size={30} />}
          <p>{rows.length ? `Tidak ada ${cfg.noun} di filter ini.` : `Belum ada ${cfg.noun}.`}</p>
          {!rows.length && <button className="btn-secondary" onClick={openNew}><Plus size={16} /> Tambah {cfg.noun} pertama</button>}
        </div>
      ) : cfg.image ? (
        <ul className="cnt-grid">
          {shown.map((r) => (
            <li key={r.id} className={r.is_published ? '' : 'draft'}>
              <button type="button" className="cnt-media" onClick={() => openEdit(r)} aria-label={`Ubah ${cfg.title(r)}`}>
                <img src={r.image_url} alt="" loading="lazy" />
                <span className="cnt-order">#{r.sort_order}</span>
                {r.is_featured && <span className="cnt-star" title="Prioritas"><Star size={12} /></span>}
                {!r.is_published && <span className="cnt-draft">Draf</span>}
              </button>
              <div className="cnt-meta">
                <span><b>{cfg.title(r)}</b><small>{cfg.sub(r) || '—'}</small></span>
                <div className="cnt-acts">
                  {table === 'portfolio_items' && (
                    <button className={`btn-icon ${r.is_featured ? 'on' : ''}`} onClick={() => toggle(r, 'is_featured')} aria-label={r.is_featured ? 'Hapus prioritas' : 'Prioritaskan'} title={r.is_featured ? 'Hapus prioritas' : 'Prioritaskan'}><Star size={15} /></button>
                  )}
                  <button className="btn-icon" onClick={() => toggle(r, 'is_published')} aria-label={r.is_published ? 'Sembunyikan' : 'Tampilkan'} title={r.is_published ? 'Sembunyikan' : 'Tampilkan'}>{r.is_published ? <Eye size={15} /> : <EyeOff size={15} />}</button>
                  <button className="btn-icon" onClick={() => openEdit(r)} aria-label="Ubah" title="Ubah"><Pencil size={15} /></button>
                  <button className="btn-icon danger" onClick={() => del(r)} aria-label="Hapus" title="Hapus"><Trash2 size={15} /></button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <ul className="cnt-quotes">
          {shown.map((r) => (
            <li key={r.id} className={r.is_published ? '' : 'draft'}>
              {r.rating ? <span className="cnt-q"><Stars value={r.rating} /></span> : <Quote size={18} className="cnt-q" />}
              <p>{r.quote}</p>
              <div className="cnt-meta">
                <span><b>{r.customer_name}</b><small>{r.role_label || '—'} · #{r.sort_order}{r.is_published ? '' : ' · Draf'}</small></span>
                <div className="cnt-acts">
                  <button className="btn-icon" onClick={() => toggle(r, 'is_published')} aria-label={r.is_published ? 'Sembunyikan' : 'Tampilkan'} title={r.is_published ? 'Sembunyikan' : 'Tampilkan'}>{r.is_published ? <Eye size={15} /> : <EyeOff size={15} />}</button>
                  <button className="btn-icon" onClick={() => openEdit(r)} aria-label="Ubah" title="Ubah"><Pencil size={15} /></button>
                  <button className="btn-icon danger" onClick={() => del(r)} aria-label="Hapus" title="Hapus"><Trash2 size={15} /></button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      {form && (
        <div className="adm-modal" role="dialog" aria-label={form.id ? 'Ubah item' : 'Tambah item'} onClick={() => !busy && !uploading && closeForm()}>
          <form className="adm-panel bko-panel cnt-form" onClick={(e) => e.stopPropagation()} onSubmit={save}>
            <button type="button" className="adm-x" onClick={() => closeForm()} disabled={busy || uploading} aria-label="Tutup"><X size={18} /></button>
            <p className="sch-panel-kicker">{cfg.label}</p>
            <h2>{form.id ? `Ubah ${cfg.noun}` : `Tambah ${cfg.noun}`}</h2>

            {err && <div className="auth-alert" role="alert"><span>{err}</span></div>}

            {cfg.fields.map(([name, label, type, options]) => {
              if (type === 'image') return (
                <div key={name} className="cnt-upload">
                  <span className="cnt-label">{label}</span>
                  <label className={`cnt-drop ${form.image_url ? 'has' : ''}`}>
                    {form.image_url ? <img src={form.image_url} alt="Pratinjau" /> : <span className="cnt-drop-empty"><Upload size={22} /><b>Pilih foto</b><small>JPG, PNG, atau WebP · maks 5 MB</small></span>}
                    {uploading && <span className="cnt-drop-busy"><Loader2 size={22} className="spinner" /> Mengunggah…</span>}
                    {form.image_url && !uploading && <span className="cnt-drop-change"><Upload size={14} /> Ganti foto</span>}
                    <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => { upload(e.target.files?.[0]); e.target.value = ''; }} disabled={uploading || busy} />
                  </label>
                </div>
              );
              if (type === 'check') return (
                <label key={name} className="cnt-switch">
                  <input type="checkbox" checked={!!form[name]} onChange={(e) => setForm({ ...form, [name]: e.target.checked })} />
                  <span />{label}
                </label>
              );
              if (type === 'select') return (
                <label key={name} className="bk-field"><span className="cnt-label">{label}</span>
                  <select className="adm-input" value={form[name] ?? ''} onChange={(e) => setForm({ ...form, [name]: e.target.value, ...(form.id ? {} : { sort_order: nextOrder(e.target.value) }) })}>
                    {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </select>
                </label>
              );
              return (
                <label key={name} className="bk-field"><span className="cnt-label">{label}{REQUIRED.includes(name) && <em className="cnt-req">wajib</em>}</span>
                  {type === 'textarea'
                    ? <textarea className="adm-input" rows={name === 'quote' ? 5 : 3} value={form[name] ?? ''} onChange={(e) => setForm({ ...form, [name]: e.target.value })} required={REQUIRED.includes(name)} readOnly={name === 'quote' && !!form.rating} />
                    : <input className="adm-input" type={type} min={type === 'number' ? 0 : undefined} value={form[name] ?? ''} onChange={(e) => setForm({ ...form, [name]: e.target.value })} required={REQUIRED.includes(name)} />}
                  {name === 'quote' && form.rating && <small className="cus-hint">Ulasan asli customer, jadi isinya tidak bisa diubah.</small>}
                  {name === 'sort_order' && <small className="cus-hint">Angka kecil tampil lebih dulu.</small>}
                </label>
              );
            })}

            <div className="adm-actions">
              <button className="btn-primary" disabled={busy || uploading}>{busy ? <><Loader2 size={16} className="spinner" /> Menyimpan…</> : <><Save size={16} /> Simpan</>}</button>
              <button type="button" className="btn-secondary" onClick={() => closeForm()} disabled={busy || uploading}>Batal</button>
              {form.id && <button type="button" className="btn-secondary danger cnt-del" onClick={() => del(form)} disabled={busy}><Trash2 size={16} /> Hapus</button>}
            </div>
          </form>
        </div>
      )}
    </>
  );
}

function Settings() {
  const [vals, setVals] = useState(null);
  const [orig, setOrig] = useState(null);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    adminSettings().then((r) => { const o = Object.fromEntries(r.map((x) => [x.key, x.value ?? ''])); setVals(o); setOrig(o); }).catch((e) => setErr(e.message));
  }, []);

  if (!vals) return err ? <div className="auth-alert" role="alert"><span>{err}</span></div> : <div className="loading-screen"><Loader2 size={28} className="spinner" /></div>;

  const dirty = Object.keys(vals).some((k) => String(vals[k] ?? '') !== String(orig[k] ?? ''));
  const set = (k, v) => { setVals({ ...vals, [k]: v }); setMsg(''); };

  const validate = () => {
    const wa = String(vals.wa_number || '').replace(/[\s-]/g, '');
    if (wa && !/^62\d{8,13}$/.test(wa)) return 'Nomor WhatsApp harus diawali 62 dan hanya berisi angka, contoh 6281234567890.';
    for (const k of ['studio_email', 'admin_notify_email']) if (vals[k] && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(vals[k])) return `Format email "${vals[k]}" tidak valid.`;
    for (const k of ['instagram_url', 'instagram_studio_url', 'tiktok_url', 'youtube_url']) if (vals[k] && !/^https?:\/\//i.test(vals[k])) return 'Link media sosial harus diawali https://';
    for (const k of ['refund_full_days', 'settlement_due_days']) if (vals[k] !== '' && !(Number(vals[k]) >= 0)) return 'Jumlah hari harus angka 0 atau lebih.';
    return '';
  };

  const save = async (e) => {
    e.preventDefault(); setMsg(''); setErr('');
    const v = validate();
    if (v) { setErr(v); return; }
    setBusy(true);
    try {
      const clean = { ...vals, wa_number: String(vals.wa_number || '').replace(/[\s-]/g, '') };
      await saveSettings(clean);
      setVals(clean); setOrig(clean);
      setMsg('Pengaturan disimpan. Halaman publik memakai nilai baru setelah dimuat ulang.');
    } catch (x) { setErr(x.message); } finally { setBusy(false); }
  };

  const missing = IMPORTANT.filter((k) => !String(vals[k] || '').trim());

  return (
    <form className="cnt-settings" onSubmit={save}>
      {missing.length > 0 && (
        <div className="bko-alert"><AlertTriangle size={16} /><span>Masih kosong: {missing.map((k) => SETTING_GROUPS.flatMap(([, f]) => f).find(([key]) => key === k)[1]).join(', ')}. {missing.includes('wa_number') && 'Tanpa nomor WhatsApp, tombol “Chat WhatsApp” di situs tidak berfungsi.'}</span></div>
      )}

      {SETTING_GROUPS.map(([title, fields]) => (
        <section key={title} className="cnt-group">
          <h3>{title}</h3>
          <div className="cnt-fields">
            {fields.map(([k, label, type, ph, hint]) => {
              const empty = IMPORTANT.includes(k) && !String(vals[k] || '').trim();
              const isUrl = type === 'url' && /^https?:\/\//i.test(vals[k] || '');
              return (
                <label key={k} className={`bk-field ${type === 'textarea' ? 'wide' : ''} ${empty ? 'empty' : ''}`}>
                  <span className="cnt-label">{label}{empty && <em className="cnt-req">kosong</em>}</span>
                  <span className="cnt-input">
                    {type === 'textarea'
                      ? <textarea className="adm-input" rows={2} value={vals[k] ?? ''} placeholder={ph} onChange={(e) => set(k, e.target.value)} />
                      : <input className="adm-input" type={type === 'number' ? 'number' : type === 'tel' ? 'tel' : 'text'} inputMode={type === 'tel' ? 'numeric' : undefined} min={type === 'number' ? 0 : undefined} value={vals[k] ?? ''} placeholder={ph} onChange={(e) => set(k, e.target.value)} />}
                    {type === 'number' && <span className="cnt-suffix">hari</span>}
                    {isUrl && <a className="btn-icon" href={vals[k]} target="_blank" rel="noreferrer" aria-label="Buka link"><ExternalLink size={15} /></a>}
                  </span>
                  {hint && <small className="cus-hint">{type === 'number' ? `${vals[k] || '…'} ${hint}` : hint}</small>}
                </label>
              );
            })}
          </div>
        </section>
      ))}

      <div className="cnt-savebar">
        <span>{err ? <span className="cnt-err">{err}</span> : msg ? <span className="cnt-ok">{msg}</span> : dirty ? 'Ada perubahan yang belum disimpan.' : 'Semua perubahan tersimpan.'}</span>
        <div className="adm-actions">
          {dirty && <button type="button" className="btn-secondary" onClick={() => { setVals(orig); setErr(''); }} disabled={busy}>Batalkan</button>}
          <button className="btn-primary" disabled={!dirty || busy}>{busy ? <><Loader2 size={16} className="spinner" /> Menyimpan…</> : <><Save size={16} /> Simpan pengaturan</>}</button>
        </div>
      </div>
    </form>
  );
}
