import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Search, Loader2, X, Save, ChevronLeft, ChevronRight, Inbox, Mail, Phone, MapPin, AtSign,
  MessageCircle, Pencil, UserX, UserCheck, CalendarDays, ShoppingBag, Wallet, CalendarClock, ArrowUpRight, ShieldCheck,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import {
  fetchAdminCustomers, updateCustomer, fetchAdminBookings, rupiah, fmtDate, hhmm, waLink, waPhone, todayJakarta,
  STATUS_LABEL, subscribeToTables,
} from "../lib/api";

const PER_PAGE = 15;
const ACTIVE = ["pending", "confirmed", "paid"];
const dshort = (iso) => (iso ? new Date(iso).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Jakarta" }) : "-");
const initials = (name, email) => (name || email || "?").trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
const paidOf = (b) => (b.payments || []).filter((p) => p.status === "paid").reduce((s, p) => s + Number(p.amount || 0), 0);

const FILTERS = [
  ["", "Semua"],
  ["customer", "Pelanggan"],
  ["buyer", "Pernah pesan"],
  ["new", "Belum pesan"],
  ["admin", "Admin"],
  ["inactive", "Nonaktif"],
];

export default function AdminCustomers() {
  const { isCustomer, user } = useAuth();
  const [customers, setCustomers] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("");
  const [sort, setSort] = useState("newest");
  const [page, setPage] = useState(1);
  const [selId, setSelId] = useState(null);
  const [editForm, setEditForm] = useState(null);

  const load = useCallback(async () => {
    try {
      const [c, b] = await Promise.all([fetchAdminCustomers(), fetchAdminBookings()]);
      setCustomers(c);
      setBookings(b);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let timer;
    void load();
    const unsubscribe = subscribeToTables(["profiles", "bookings", "payments"], () => {
      clearTimeout(timer);
      timer = setTimeout(() => { void load(); }, 150);
    }, { channelName: "admin-customers-operations" });
    return () => { clearTimeout(timer); unsubscribe(); };
  }, [load]);

  // Ringkasan pesanan per akun.
  const byCustomer = useMemo(() => {
    const today = todayJakarta();
    const map = {};
    for (const b of bookings) {
      const m = (map[b.customer_id] ||= { list: [], spend: 0, count: 0, last: null, next: null });
      m.list.push(b);
      m.spend += paidOf(b);
      if (!["cancelled", "expired"].includes(b.status)) m.count += 1;
      if (!m.last || b.created_at > m.last.created_at) m.last = b;
      if (ACTIVE.includes(b.status) && b.booking_date >= today && (!m.next || b.booking_date + b.start_time < m.next.booking_date + m.next.start_time)) m.next = b;
    }
    for (const m of Object.values(map)) m.list.sort((a, b) => String(b.booking_date).localeCompare(String(a.booking_date)));
    return map;
  }, [bookings]);

  const statOf = (c) => byCustomer[c.id] || { list: [], spend: 0, count: 0, last: null, next: null };

  const match = useCallback((c, k) => {
    const s = byCustomer[c.id];
    if (k === "customer") return c.role !== "admin";
    if (k === "admin") return c.role === "admin";
    if (k === "buyer") return c.role !== "admin" && !!s?.count;
    if (k === "new") return c.role !== "admin" && !s?.count;
    if (k === "inactive") return c.is_active === false;
    return true;
  }, [byCustomer]);

  const searched = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter((c) => [c.full_name, c.email, c.phone, c.username].filter(Boolean).join(" ").toLowerCase().includes(q));
  }, [customers, search]);

  const counts = useMemo(() => Object.fromEntries(FILTERS.map(([k]) => [k, searched.filter((c) => match(c, k)).length])), [searched, match]);

  const shown = useMemo(() => {
    const list = searched.filter((c) => match(c, filter));
    const s = (c) => statOf(c);
    const by = {
      newest: (a, b) => String(b.created_at).localeCompare(String(a.created_at)),
      spend: (a, b) => s(b).spend - s(a).spend,
      orders: (a, b) => s(b).count - s(a).count,
      name: (a, b) => (a.full_name || a.email || "").localeCompare(b.full_name || b.email || "", "id"),
    }[sort];
    return [...list].sort(by);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searched, filter, sort, match, byCustomer]);

  const stats = useMemo(() => {
    const month = todayJakarta().slice(0, 7);
    const regular = customers.filter((c) => c.role !== "admin");
    const buyers = regular.filter((c) => byCustomer[c.id]?.count);
    const spend = regular.reduce((s, c) => s + (byCustomer[c.id]?.spend || 0), 0);
    const repeat = buyers.filter((c) => byCustomer[c.id].count > 1).length;
    return {
      total: regular.length,
      newMonth: regular.filter((c) => String(c.created_at).slice(0, 7) === month).length,
      buyers: buyers.length,
      repeat,
      spend,
      avg: buyers.length ? Math.round(spend / buyers.length) : 0,
      admins: customers.filter((c) => c.role === "admin").length,
      inactive: customers.filter((c) => c.is_active === false).length,
    };
  }, [customers, byCustomer]);

  useEffect(() => { setPage(1); }, [search, filter, sort]);
  const totalPages = Math.max(1, Math.ceil(shown.length / PER_PAGE));
  const pageRows = shown.slice((page - 1) * PER_PAGE, page * PER_PAGE);
  const selected = selId ? customers.find((c) => c.id === selId) : null;

  const openEdit = (c) => setEditForm({
    id: c.id,
    full_name: c.full_name || "",
    email: c.email || "",
    phone: c.phone || "",
    address: c.address || "",
    role: c.role || "customer",
  });

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const { id, email: _email, ...updates } = editForm;
      if (id === user?.id) delete updates.role; // admin tidak boleh mengubah perannya sendiri
      await updateCustomer(id, updates);
      setCustomers((prev) => prev.map((c) => (c.id === id ? { ...c, ...updates } : c)));
      setEditForm(null);
      setNotice("Profil disimpan.");
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (c) => {
    if (c.id === user?.id) return;
    const next = c.is_active === false;
    const name = c.full_name || c.email;
    if (!window.confirm(next ? `Aktifkan lagi akun ${name}?` : `Nonaktifkan akun ${name}? Akun ini tidak akan bisa login sampai diaktifkan lagi.`)) return;
    setError("");
    try {
      await updateCustomer(c.id, { is_active: next });
      setCustomers((prev) => prev.map((x) => (x.id === c.id ? { ...x, is_active: next } : x)));
      setNotice(next ? `Akun ${name} diaktifkan.` : `Akun ${name} dinonaktifkan.`);
    } catch (err) {
      setError(err.message);
    }
  };

  if (isCustomer) return <div>Akses ditolak</div>;

  if (loading) {
    return (
      <div className="loading-screen">
        <Loader2 size={32} className="spinner" />
        <p>Memuat pelanggan...</p>
      </div>
    );
  }

  return (
    <div className="adm bko cus">
      <div className="bko-head">
        <h2>Pelanggan</h2>
        <p className="sch-sub">Akun terdaftar beserta riwayat pesanannya. Klik baris untuk melihat detail.</p>
      </div>

      {/* Ringkasan */}
      <div className="sch-stats">
        <div className="sch-stat total">
          <span className="sch-stat-label"><i />Total pelanggan</span>
          <b>{stats.total}</b>
          <small>+{stats.newMonth} bergabung bulan ini</small>
        </div>
        <div className="sch-stat available">
          <span className="sch-stat-label"><i />Pernah pesan</span>
          <b>{stats.buyers}</b>
          <small>{stats.total ? Math.round((stats.buyers / stats.total) * 100) : 0}% dari pelanggan · {stats.repeat} pesan berulang</small>
        </div>
        <div className="sch-stat booked">
          <span className="sch-stat-label"><i />Total belanja</span>
          <b className="money">{rupiah(stats.spend)}</b>
          <small>Rata-rata {rupiah(stats.avg)} / pembeli</small>
        </div>
        <div className="sch-stat held">
          <span className="sch-stat-label"><i />Admin</span>
          <b>{stats.admins}</b>
          <small>Akun dengan akses dashboard admin</small>
        </div>
        <div className={`sch-stat ${stats.inactive ? "fill" : "closed"}`}>
          <span className="sch-stat-label"><i />Nonaktif</span>
          <b>{stats.inactive}</b>
          <small>Tidak bisa login</small>
        </div>
      </div>

      {notice && (
        <div className="auth-alert success" role="status">
          <span>{notice}</span>
          <button onClick={() => setNotice("")} aria-label="Tutup"><X size={16} /></button>
        </div>
      )}
      {error && (
        <div className="auth-alert" role="alert">
          <span>{error}</span>
          <button onClick={() => setError("")} aria-label="Tutup"><X size={16} /></button>
        </div>
      )}

      {/* Filter */}
      <div className="bko-toolbar">
        <div className="bko-chips" role="tablist" aria-label="Filter pelanggan">
          {FILTERS.filter(([k]) => k === "" || k === filter || counts[k]).map(([k, label]) => (
            <button key={k || "all"} role="tab" aria-selected={filter === k} className={`bko-chip ${filter === k ? "on" : ""}`} onClick={() => setFilter(k)}>
              {label}<span>{counts[k] || 0}</span>
            </button>
          ))}
        </div>
        <div className="bko-tools">
          <label className="bko-search">
            <Search size={15} />
            <input type="search" placeholder="Cari nama, email, atau telepon…" value={search} onChange={(e) => setSearch(e.target.value)} />
          </label>
          <select className="adm-input" value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Urutkan">
            <option value="newest">Terbaru bergabung</option>
            <option value="spend">Belanja terbanyak</option>
            <option value="orders">Pesanan terbanyak</option>
            <option value="name">Nama (A–Z)</option>
          </select>
        </div>
      </div>

      {!shown.length ? (
        <div className="sch-empty">
          <Inbox size={28} />
          <p>{search ? `Tidak ada akun yang cocok dengan "${search}".` : "Tidak ada akun di filter ini."}</p>
        </div>
      ) : (
        <>
          <div className="adm-scroll bko-table-wrap"><table className="adm-table bko-table">
            <thead><tr><th>Akun</th><th>Telepon</th><th>Pesanan</th><th className="r">Total belanja</th><th>Status</th><th aria-label="Buka" /></tr></thead>
            <tbody>
              {pageRows.map((c) => {
                const s = statOf(c);
                return (
                  <tr key={c.id} onClick={() => setSelId(c.id)} className={c.is_active === false ? "cus-off" : ""}>
                    <td>
                      <div className="cus-who">
                        <span className={`cus-avatar ${c.role === "admin" ? "admin" : ""}`}>{initials(c.full_name, c.email)}</span>
                        <span className="cus-who-text">
                          <b>{c.full_name || "Tanpa nama"}{c.id === user?.id && <em className="cus-you">Anda</em>}</b>
                          <small>{c.email || "-"}</small>
                        </span>
                      </div>
                    </td>
                    <td>{c.phone || <span className="cus-muted">Belum diisi</span>}</td>
                    <td>
                      {s.count ? <>{s.count} pesanan<small>{s.next ? `Sesi ${dshort(s.next.booking_date)}` : `Terakhir ${dshort(s.last?.created_at)}`}</small></> : <span className="cus-muted">Belum pernah</span>}
                    </td>
                    <td className="r"><span className="bko-money">{s.spend ? rupiah(s.spend) : "—"}</span></td>
                    <td>
                      <div className="cus-badges">
                        <span className={`cus-role ${c.role === "admin" ? "admin" : ""}`}>{c.role === "admin" ? "Admin" : "Pelanggan"}</span>
                        {c.is_active === false && <span className="status-badge status-cancelled">Nonaktif</span>}
                      </div>
                      <small>Bergabung {dshort(c.created_at)}</small>
                    </td>
                    <td className="bko-go"><ChevronRight size={16} /></td>
                  </tr>
                );
              })}
            </tbody>
          </table></div>

          <ul className="bko-cards">
            {pageRows.map((c) => {
              const s = statOf(c);
              return (
                <li key={c.id}>
                  <button type="button" onClick={() => setSelId(c.id)}>
                    <div className="cus-who">
                      <span className={`cus-avatar ${c.role === "admin" ? "admin" : ""}`}>{initials(c.full_name, c.email)}</span>
                      <span className="cus-who-text"><b>{c.full_name || "Tanpa nama"}</b><small>{c.email}</small></span>
                      <span className={`cus-role ${c.role === "admin" ? "admin" : ""}`}>{c.role === "admin" ? "Admin" : "Pelanggan"}</span>
                    </div>
                    <div className="bko-card-meta">
                      <span><ShoppingBag size={13} />{s.count} pesanan</span>
                      {c.is_active === false && <span className="warn">Nonaktif</span>}
                      <b>{s.spend ? rupiah(s.spend) : "—"}</b>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>

          <div className="pay-foot">
            <p className="bko-count">Menampilkan {(page - 1) * PER_PAGE + 1}–{Math.min(page * PER_PAGE, shown.length)} dari {shown.length} akun</p>
            {totalPages > 1 && (
              <div className="pay-pager">
                <button className="btn-icon" onClick={() => setPage((n) => Math.max(1, n - 1))} disabled={page === 1} aria-label="Halaman sebelumnya"><ChevronLeft size={16} /></button>
                <span>Halaman {page} / {totalPages}</span>
                <button className="btn-icon" onClick={() => setPage((n) => Math.min(totalPages, n + 1))} disabled={page === totalPages} aria-label="Halaman berikutnya"><ChevronRight size={16} /></button>
              </div>
            )}
          </div>
        </>
      )}

      {/* Panel detail */}
      {selected && (
        <CustomerDetail
          c={selected}
          s={statOf(selected)}
          isSelf={selected.id === user?.id}
          onClose={() => setSelId(null)}
          onEdit={() => openEdit(selected)}
          onToggle={() => handleToggleActive(selected)}
        />
      )}

      {/* Form edit */}
      {editForm && (
        <div className="modal-overlay" onClick={() => setEditForm(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Edit Profil</h3>
              <button className="btn-icon" onClick={() => setEditForm(null)} aria-label="Tutup"><X size={20} /></button>
            </div>
            <form onSubmit={handleSaveEdit}>
              <div className="modal-body">
                <div className="form-group">
                  <label htmlFor="full_name">Nama lengkap</label>
                  <input id="full_name" type="text" value={editForm.full_name} onChange={(e) => setEditForm({ ...editForm, full_name: e.target.value })} className="form-input" disabled={saving} />
                </div>
                <div className="form-group">
                  <label htmlFor="email">Email login</label>
                  <input id="email" type="email" value={editForm.email} className="form-input" disabled readOnly />
                  <small className="cus-hint">Email login tidak bisa diubah dari sini.</small>
                </div>
                <div className="form-row">
                  <div className="form-group">
                    <label htmlFor="phone">Telepon / WhatsApp</label>
                    <input id="phone" type="tel" value={editForm.phone} onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })} className="form-input" placeholder="08xxxxxxxxxx" disabled={saving} />
                  </div>
                  <div className="form-group">
                    <label htmlFor="role">Peran</label>
                    <select id="role" value={editForm.role} onChange={(e) => setEditForm({ ...editForm, role: e.target.value })} className="form-input" disabled={saving || editForm.id === user?.id}>
                      <option value="customer">Pelanggan</option>
                      <option value="admin">Admin</option>
                    </select>
                    {editForm.id === user?.id && <small className="cus-hint">Peran akun Anda sendiri tidak bisa diubah.</small>}
                  </div>
                </div>
                <div className="form-group">
                  <label htmlFor="address">Alamat</label>
                  <textarea id="address" rows={2} value={editForm.address} onChange={(e) => setEditForm({ ...editForm, address: e.target.value })} className="form-input" disabled={saving} />
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn-secondary" onClick={() => setEditForm(null)} disabled={saving}>Batal</button>
                <button type="submit" className="btn-primary" disabled={saving}>
                  {saving ? <><Loader2 size={16} className="spinner" /> Menyimpan...</> : <><Save size={16} /> Simpan</>}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

function CustomerDetail({ c, s, isSelf, onClose, onEdit, onToggle }) {
  const wa = c.phone ? waLink(waPhone(c.phone), `Halo ${c.full_name || ""}, kami dari Titiknol Creative…`) : null;
  return (
    <div className="adm-modal" role="dialog" aria-label={`Pelanggan ${c.full_name || c.email}`} onClick={onClose}>
      <div className="adm-panel bko-panel" onClick={(e) => e.stopPropagation()}>
        <button className="adm-x" onClick={onClose} aria-label="Tutup"><X size={18} /></button>
        <div className="cus-hero">
          <span className={`cus-avatar lg ${c.role === "admin" ? "admin" : ""}`}>{initials(c.full_name, c.email)}</span>
          <div>
            <p className="sch-panel-kicker">{c.role === "admin" ? "Admin" : "Pelanggan"}{isSelf ? " · akun Anda" : ""}</p>
            <h2>{c.full_name || "Tanpa nama"}</h2>
            <div className="cus-badges">
              <span className={`status-badge ${c.is_active === false ? "status-cancelled" : "status-confirmed"}`}>{c.is_active === false ? "Nonaktif" : "Aktif"}</span>
              <small>Bergabung {dshort(c.created_at)}</small>
            </div>
          </div>
        </div>

        <div className="bko-facts">
          <div><span><ShoppingBag size={13} /> Pesanan</span><b>{s.count}</b><small>{s.list.length - s.count ? `+${s.list.length - s.count} batal/kedaluwarsa` : "\u00a0"}</small></div>
          <div><span><Wallet size={13} /> Total belanja</span><b>{rupiah(s.spend)}</b><small>Pembayaran berhasil</small></div>
          <div><span><CalendarClock size={13} /> Sesi berikutnya</span><b>{s.next ? fmtDate(s.next.booking_date, { day: "numeric", month: "short", year: "numeric" }) : "—"}</b><small>{s.next ? `${hhmm(s.next.start_time)} WIB · ${s.next.package?.name || ""}` : "Tidak ada jadwal"}</small></div>
          <div><span><CalendarDays size={13} /> Terakhir pesan</span><b>{s.last ? dshort(s.last.created_at) : "—"}</b><small>{s.last?.booking_code || "\u00a0"}</small></div>
        </div>

        <h3>Kontak</h3>
        <div className="bko-box">
          <ul className="bko-contact">
            <li><Mail size={13} />{c.email || "-"}</li>
            <li><Phone size={13} />{c.phone || <span className="cus-muted">Belum diisi</span>}</li>
            {c.username && <li><AtSign size={13} />{c.username}</li>}
            {c.address && <li><MapPin size={13} />{c.address}</li>}
          </ul>
          {wa && <a className="btn-secondary small" href={wa} target="_blank" rel="noreferrer"><MessageCircle size={14} /> Chat WhatsApp</a>}
        </div>

        <h3>Riwayat pesanan ({s.list.length})</h3>
        {s.list.length ? (
          <ul className="cus-orders">
            {s.list.map((b) => (
              <li key={b.id}>
                <Link to={`/admin/pesanan?q=${encodeURIComponent(b.booking_code)}`}>
                  <span className="cus-order-main">
                    <b className="bko-code">{b.booking_code}</b>
                    <small>{b.package?.name || "-"} · {fmtDate(b.booking_date, { day: "numeric", month: "short", year: "numeric" })}, {hhmm(b.start_time)}</small>
                  </span>
                  <span className="cus-order-side">
                    <span className={`status-badge status-${b.status}`}>{STATUS_LABEL[b.status] || b.status}</span>
                    <small>{rupiah(b.total_price)}</small>
                  </span>
                  <ArrowUpRight size={14} />
                </Link>
              </li>
            ))}
          </ul>
        ) : <p className="bk-muted">Belum pernah memesan.</p>}

        <h3>Aksi</h3>
        <div className="adm-actions">
          <button className="btn-secondary" onClick={onEdit}><Pencil size={16} /> Edit profil</button>
          {isSelf ? (
            <span className="bk-muted"><ShieldCheck size={14} /> Akun Anda sendiri tidak bisa dinonaktifkan.</span>
          ) : c.is_active === false ? (
            <button className="btn-secondary" onClick={onToggle}><UserCheck size={16} /> Aktifkan akun</button>
          ) : (
            <button className="btn-secondary danger" onClick={onToggle}><UserX size={16} /> Nonaktifkan akun</button>
          )}
        </div>
      </div>
    </div>
  );
}
