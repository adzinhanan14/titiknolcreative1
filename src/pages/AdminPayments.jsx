import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Search, Loader2, X, Download, RefreshCw, ChevronLeft, ChevronRight, Inbox, Receipt, CreditCard,
  CalendarDays, Clock, Copy, Check, ArrowUpRight, Undo2, AlertTriangle, User,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import {
  fetchAdminPayments, rupiah, fmtDate, hhmm, todayJakarta, PAYMENT_STATUS_LABEL, STATUS_LABEL, REFUND_LABEL,
  subscribeToTables,
} from "../lib/api";

const PER_PAGE = 15;
const TYPE_LABEL = { full: "Bayar penuh", dp: "DP 50%", settlement: "Pelunasan" };
const METHOD_LABEL = { va: "Virtual Account", qris: "QRIS", ewallet: "E-wallet", gopay: "GoPay", shopeepay: "ShopeePay", bank_transfer: "Transfer bank", credit_card: "Kartu kredit", cash: "Tunai", transfer: "Transfer bank" };
const methodLabel = (m) => METHOD_LABEL[m] || (m ? m.toUpperCase() : "-");
const dtf = (iso) => (iso ? new Date(iso).toLocaleString("id-ID", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" }) : "-");
// Tanggal WIB (YYYY-MM-DD) dari timestamp.
const wibDate = (iso) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date(iso));
const hasRefund = (p) => p.refund_status && p.refund_status !== "none";

const FILTERS = [
  ["", "Semua"],
  ["paid", "Berhasil"],
  ["pending", "Menunggu"],
  ["failed", "Gagal"],
  ["expired", "Kedaluwarsa"],
  ["refund", "Refund"],
];
const PERIODS = [
  ["all", "Semua waktu"],
  ["today", "Hari ini"],
  ["7d", "7 hari terakhir"],
  ["month", "Bulan ini"],
  ["custom", "Pilih tanggal…"],
];

export default function AdminPayments() {
  const { isCustomer } = useAuth();
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [period, setPeriod] = useState("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [page, setPage] = useState(1);
  const [sel, setSel] = useState(null);

  const load = useCallback(async () => {
    try {
      const data = await fetchAdminPayments();
      setPayments(data);
      setSel((cur) => (cur ? data.find((p) => p.id === cur.id) || null : null));
      setError("");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let timer;
    void load();
    const unsubscribe = subscribeToTables(["payments", "bookings"], () => {
      clearTimeout(timer);
      timer = setTimeout(() => { void load(); }, 150);
    }, { channelName: "admin-payments-operations" });
    return () => { clearTimeout(timer); unsubscribe(); };
  }, [load]);

  const refresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  // Rentang tanggal (WIB) dari pilihan periode.
  const range = useMemo(() => {
    const today = todayJakarta();
    if (period === "today") return [today, today];
    if (period === "7d") return [todayJakarta(-6), today];
    if (period === "month") return [today.slice(0, 8) + "01", today];
    if (period === "custom") return [dateFrom || "", dateTo || ""];
    return ["", ""];
  }, [period, dateFrom, dateTo]);

  // Filter selain status (dipakai juga untuk hitungan chip).
  const base = useMemo(() => {
    const q = search.trim().toLowerCase();
    return payments.filter((p) => {
      if (typeFilter && p.payment_type !== typeFilter) return false;
      const d = wibDate(p.paid_at || p.created_at);
      if (range[0] && d < range[0]) return false;
      if (range[1] && d > range[1]) return false;
      if (q) {
        const hay = [p.booking?.booking_code, p.booking?.customer_name, p.booking?.customer_phone, p.gateway_order_id, p.booking?.package?.name]
          .filter(Boolean).join(" ").toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [payments, search, typeFilter, range]);

  const counts = useMemo(() => {
    const c = { "": base.length, refund: 0 };
    for (const p of base) {
      c[p.status] = (c[p.status] || 0) + 1;
      if (hasRefund(p)) c.refund += 1;
    }
    return c;
  }, [base]);

  const shown = useMemo(
    () => base.filter((p) => (filter === "refund" ? hasRefund(p) : !filter || p.status === filter)),
    [base, filter],
  );

  const stats = useMemo(() => {
    const sum = (list) => list.reduce((s, p) => s + Number(p.amount || 0), 0);
    const paid = base.filter((p) => p.status === "paid");
    const pending = base.filter((p) => p.status === "pending");
    const failed = base.filter((p) => ["failed", "expired"].includes(p.status));
    const refunds = base.filter(hasRefund);
    const refundDone = refunds.filter((p) => p.refund_status === "processed").reduce((s, p) => s + Number(p.refund_amount || 0), 0);
    const refundOpen = refunds.filter((p) => ["requested", "manual_needed"].includes(p.refund_status)).length;
    const methods = {};
    for (const p of paid) methods[p.method || "-"] = (methods[p.method || "-"] || 0) + 1;
    const topMethod = Object.entries(methods).sort((a, b) => b[1] - a[1])[0];
    return {
      paid: sum(paid), paidN: paid.length, pending: sum(pending), pendingN: pending.length,
      failedN: failed.length, refundDone, refundOpen, topMethod,
      avg: paid.length ? Math.round(sum(paid) / paid.length) : 0,
    };
  }, [base]);

  useEffect(() => { setPage(1); }, [search, filter, typeFilter, period, dateFrom, dateTo]);

  const totalPages = Math.max(1, Math.ceil(shown.length / PER_PAGE));
  const pageRows = shown.slice((page - 1) * PER_PAGE, page * PER_PAGE);

  const handleExport = () => {
    const headers = ["Kode pesanan", "Pelanggan", "Paket", "Tanggal sesi", "Jumlah", "Tipe", "Metode", "Status", "Dibuat", "Dibayar", "Refund", "Order ID"];
    const rows = shown.map((p) => [
      p.booking?.booking_code || "",
      p.booking?.customer_name || "",
      p.booking?.package?.name || "",
      p.booking?.booking_date || "",
      p.amount,
      TYPE_LABEL[p.payment_type] || p.payment_type,
      methodLabel(p.method),
      PAYMENT_STATUS_LABEL[p.status] || p.status,
      dtf(p.created_at),
      p.paid_at ? dtf(p.paid_at) : "",
      hasRefund(p) ? `${REFUND_LABEL[p.refund_status]} ${p.refund_amount || 0}` : "",
      p.gateway_order_id || "",
    ]);
    const csv = [headers, ...rows].map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `pembayaran-${todayJakarta()}.csv`;
    link.click();
    URL.revokeObjectURL(link.href);
  };

  if (isCustomer) return <div>Akses ditolak</div>;

  if (loading) {
    return (
      <div className="loading-screen">
        <Loader2 size={32} className="spinner" />
        <p>Memuat pembayaran...</p>
      </div>
    );
  }

  const periodLabel = PERIODS.find(([k]) => k === period)?.[1];

  return (
    <div className="adm bko pay">
      <div className="bko-head pay-head">
        <div>
          <h2>Pembayaran</h2>
          <p className="sch-sub">Semua transaksi Midtrans. Klik transaksi untuk melihat detail.</p>
        </div>
        <div className="pay-head-actions">
          <button className="btn-secondary" onClick={handleExport} disabled={!shown.length}>
            <Download size={16} /> Export CSV
          </button>
          <button className="btn-secondary" onClick={refresh} disabled={refreshing}>
            <RefreshCw size={16} className={refreshing ? "spinner" : ""} /> Muat ulang
          </button>
        </div>
      </div>

      {/* Ringkasan */}
      <div className="sch-stats">
        <div className="sch-stat available">
          <span className="sch-stat-label"><i />Uang masuk</span>
          <b className="money">{rupiah(stats.paid)}</b>
          <small>{stats.paidN} transaksi berhasil · {periodLabel.toLowerCase()}</small>
        </div>
        <div className="sch-stat held">
          <span className="sch-stat-label"><i />Menunggu bayar</span>
          <b className="money">{rupiah(stats.pending)}</b>
          <small>{stats.pendingN} transaksi belum dibayar</small>
        </div>
        <div className="sch-stat total">
          <span className="sch-stat-label"><i />Rata-rata transaksi</span>
          <b className="money">{rupiah(stats.avg)}</b>
          <small>{stats.topMethod ? `Metode terbanyak: ${methodLabel(stats.topMethod[0])}` : "Belum ada transaksi berhasil"}</small>
        </div>
        <div className="sch-stat closed">
          <span className="sch-stat-label"><i />Gagal / kedaluwarsa</span>
          <b>{stats.failedN}</b>
          <small>Transaksi tidak selesai</small>
        </div>
        <div className={`sch-stat ${stats.refundOpen ? "fill" : "booked"}`}>
          <span className="sch-stat-label"><i />Refund</span>
          <b className="money">{rupiah(stats.refundDone)}</b>
          <small>{stats.refundOpen ? `${stats.refundOpen} refund perlu diproses` : "Sudah dikembalikan"}</small>
        </div>
      </div>

      {error && (
        <div className="auth-alert" role="alert">
          <span>{error}</span>
          <button onClick={() => setError("")} aria-label="Tutup"><X size={16} /></button>
        </div>
      )}

      {/* Filter */}
      <div className="bko-toolbar">
        <div className="bko-chips" role="tablist" aria-label="Filter status">
          {FILTERS.filter(([k]) => k === "" || k === filter || counts[k]).map(([k, label]) => (
            <button
              key={k || "all"}
              role="tab"
              aria-selected={filter === k}
              className={`bko-chip ${filter === k ? "on" : ""} ${k === "refund" && stats.refundOpen ? "alert" : ""}`}
              onClick={() => setFilter(k)}
            >
              {label}<span>{counts[k] || 0}</span>
            </button>
          ))}
        </div>
        <div className="bko-tools">
          <label className="bko-search">
            <Search size={15} />
            <input type="search" placeholder="Cari kode, nama, telepon, order ID…" value={search} onChange={(e) => setSearch(e.target.value)} />
          </label>
          <select className="adm-input" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} aria-label="Tipe pembayaran">
            <option value="">Semua tipe</option>
            {Object.entries(TYPE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          <select className="adm-input" value={period} onChange={(e) => setPeriod(e.target.value)} aria-label="Periode">
            {PERIODS.map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
      </div>

      {period === "custom" && (
        <div className="pay-range">
          <label>Dari <input type="date" className="adm-input" value={dateFrom} max={dateTo || undefined} onChange={(e) => setDateFrom(e.target.value)} /></label>
          <label>Sampai <input type="date" className="adm-input" value={dateTo} min={dateFrom || undefined} onChange={(e) => setDateTo(e.target.value)} /></label>
          {(dateFrom || dateTo) && <button className="btn-secondary small" onClick={() => { setDateFrom(""); setDateTo(""); }}>Reset</button>}
        </div>
      )}

      {!shown.length ? (
        <div className="sch-empty">
          <Inbox size={28} />
          <p>{search ? `Tidak ada transaksi yang cocok dengan "${search}".` : "Tidak ada transaksi di filter ini."}</p>
        </div>
      ) : (
        <>
          {/* Tabel (desktop) */}
          <div className="adm-scroll bko-table-wrap"><table className="adm-table bko-table">
            <thead><tr><th>Transaksi</th><th>Pelanggan</th><th className="r">Jumlah</th><th>Status</th><th>Waktu</th><th aria-label="Buka" /></tr></thead>
            <tbody>
              {pageRows.map((p) => (
                <tr key={p.id} onClick={() => setSel(p)} className={["requested", "manual_needed"].includes(p.refund_status) || p.needs_review ? "flag" : ""}>
                  <td>
                    <b className="bko-code">{p.booking?.booking_code || "—"}</b>
                    <small>{TYPE_LABEL[p.payment_type] || p.payment_type} · {methodLabel(p.method)}</small>
                  </td>
                  <td>{p.booking?.customer_name || "-"}<small>{p.booking?.package?.name || "-"}</small></td>
                  <td className="r">
                    <span className="bko-money">{rupiah(p.amount)}</span>
                    {hasRefund(p) && <small className="pay-refund-small"><Undo2 size={11} /> Refund {rupiah(p.refund_amount)}</small>}
                  </td>
                  <td>
                    <span className={`status-badge status-${p.status}`}>{PAYMENT_STATUS_LABEL[p.status] || p.status}</span>
                    {p.needs_review && <small className="warn"><AlertTriangle size={11} /> Perlu ditinjau</small>}
                  </td>
                  <td>
                    {p.paid_at ? dtf(p.paid_at) : dtf(p.created_at)}
                    <small>{p.paid_at ? "dibayar" : p.status === "pending" && p.expires_at ? `kedaluwarsa ${dtf(p.expires_at)}` : "dibuat"}</small>
                  </td>
                  <td className="bko-go"><ChevronRight size={16} /></td>
                </tr>
              ))}
            </tbody>
          </table></div>

          {/* Kartu (HP) */}
          <ul className="bko-cards">
            {pageRows.map((p) => (
              <li key={p.id}>
                <button type="button" onClick={() => setSel(p)}>
                  <div className="bko-card-top">
                    <b className="bko-code">{p.booking?.booking_code || "—"}</b>
                    <span className={`status-badge status-${p.status}`}>{PAYMENT_STATUS_LABEL[p.status] || p.status}</span>
                  </div>
                  <div className="bko-card-name">{p.booking?.customer_name || "-"} <small>· {TYPE_LABEL[p.payment_type] || p.payment_type}</small></div>
                  <div className="bko-card-meta">
                    <span><Clock size={13} />{dtf(p.paid_at || p.created_at)}</span>
                    <b>{rupiah(p.amount)}</b>
                  </div>
                </button>
              </li>
            ))}
          </ul>

          <div className="pay-foot">
            <p className="bko-count">Menampilkan {(page - 1) * PER_PAGE + 1}–{Math.min(page * PER_PAGE, shown.length)} dari {shown.length} transaksi</p>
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

      {sel && <PaymentDetail p={sel} onClose={() => setSel(null)} />}
    </div>
  );
}

function CopyText({ value }) {
  const [done, setDone] = useState(false);
  if (!value) return <span className="pay-mono">-</span>;
  return (
    <button
      type="button"
      className="pay-copy"
      onClick={async () => { try { await navigator.clipboard.writeText(value); setDone(true); setTimeout(() => setDone(false), 1500); } catch { /* clipboard tidak tersedia */ } }}
      title="Salin"
    >
      <span className="pay-mono">{value}</span>{done ? <Check size={13} /> : <Copy size={13} />}
    </button>
  );
}

function PaymentDetail({ p, onClose }) {
  const b = p.booking;
  return (
    <div className="adm-modal" role="dialog" aria-label="Detail pembayaran" onClick={onClose}>
      <div className="adm-panel bko-panel" onClick={(e) => e.stopPropagation()}>
        <button className="adm-x" onClick={onClose} aria-label="Tutup"><X size={18} /></button>
        <p className="sch-panel-kicker">Detail pembayaran</p>
        <h2>{rupiah(p.amount)} <span className={`status-badge status-${p.status}`}>{PAYMENT_STATUS_LABEL[p.status] || p.status}</span></h2>
        <p className="sch-sub">{TYPE_LABEL[p.payment_type] || p.payment_type} · {methodLabel(p.method)}</p>

        {p.needs_review && (
          <div className="bko-alert"><AlertTriangle size={16} /><span>Pembayaran ini masuk setelah pesanan gugur dan perlu ditinjau.</span></div>
        )}

        <div className="bko-facts">
          <div><span><CreditCard size={13} /> Metode</span><b>{methodLabel(p.method)}</b><small>{p.provider ? p.provider.charAt(0).toUpperCase() + p.provider.slice(1) : "Midtrans"}</small></div>
          <div><span><Receipt size={13} /> Tipe</span><b>{TYPE_LABEL[p.payment_type] || p.payment_type}</b><small>{b ? `Total pesanan ${rupiah(b.total_price)}` : "\u00a0"}</small></div>
          <div><span><Clock size={13} /> Dibuat</span><b>{dtf(p.created_at)}</b><small>{p.expires_at ? `Kedaluwarsa ${dtf(p.expires_at)}` : "\u00a0"}</small></div>
          <div><span><Check size={13} /> Dibayar</span><b className={p.paid_at ? "ok" : "warn"}>{p.paid_at ? dtf(p.paid_at) : "Belum dibayar"}</b><small>&nbsp;</small></div>
        </div>

        {hasRefund(p) && (
          <>
            <h3>Refund</h3>
            <div className="bko-box">
              <b className="bko-box-title">{rupiah(p.refund_amount)} <span className="status-badge status-pending">{REFUND_LABEL[p.refund_status]}</span></b>
              <ul className="bko-contact">
                {p.refunded_at && <li><Clock size={13} />Direfund {dtf(p.refunded_at)}</li>}
                {p.refund_note && <li><Undo2 size={13} />{p.refund_note}</li>}
              </ul>
            </div>
          </>
        )}

        <h3>Pesanan</h3>
        {b ? (
          <div className="bko-box">
            <b className="bko-box-title">{b.booking_code} <span className={`status-badge status-${b.status}`}>{STATUS_LABEL[b.status] || b.status}</span></b>
            <ul className="bko-contact">
              <li><User size={13} />{b.customer_name}{b.customer_phone ? ` · ${b.customer_phone}` : ""}</li>
              <li><CalendarDays size={13} />{fmtDate(b.booking_date)}{b.start_time ? `, ${hhmm(b.start_time)} WIB` : ""} · {b.package?.name || "-"}</li>
            </ul>
            <Link className="btn-secondary small" to={`/admin/pesanan?q=${encodeURIComponent(b.booking_code)}`}>
              <ArrowUpRight size={14} /> Buka di Pesanan
            </Link>
          </div>
        ) : <p className="bk-muted">Pesanan tidak ditemukan.</p>}

        <h3>Midtrans</h3>
        <dl className="pay-ids">
          <dt>Order ID</dt><dd><CopyText value={p.gateway_order_id} /></dd>
          <dt>Transaction ID</dt><dd><CopyText value={p.gateway_transaction_id} /></dd>
          <dt>ID internal</dt><dd><CopyText value={p.id} /></dd>
        </dl>
      </div>
    </div>
  );
}
