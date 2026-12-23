import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Download, Loader2, X, FileText, ChevronLeft, ChevronRight, TrendingUp, TrendingDown, Minus, Inbox, CalendarDays, Receipt,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useSettings } from "../lib/useSettings";
import { slotCapacity, fetchMonthlyReport, rupiah, fmtDate, hhmm, todayJakarta, STATUS_LABEL } from "../lib/api";

const TYPE_LABEL = { full: "Bayar penuh", dp: "DP 50%", settlement: "Pelunasan" };
const METHOD_LABEL = { va: "Virtual Account", qris: "QRIS", ewallet: "E-wallet", gopay: "GoPay", shopeepay: "ShopeePay", bank_transfer: "Transfer bank", credit_card: "Kartu kredit", cash: "Tunai", transfer: "Transfer bank" };
const methodLabel = (m) => METHOD_LABEL[m] || (m ? m.toUpperCase() : "-");
const DEAD = ["cancelled", "expired"];
const wibDay = (iso) => Number(new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta", day: "numeric" }).format(new Date(iso)));
const dtf = (iso) => (iso ? new Date(iso).toLocaleString("id-ID", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" }) : "-");
const monthLabel = ({ y, m }) => new Date(y, m - 1, 1).toLocaleDateString("id-ID", { month: "long", year: "numeric" });
const shift = ({ y, m }, d) => { const t = y * 12 + (m - 1) + d; return { y: Math.floor(t / 12), m: (t % 12) + 1 }; };
const compact = (n) => (n >= 1e6 ? `${(n / 1e6).toLocaleString("id-ID", { maximumFractionDigits: 1 })} jt` : n >= 1e3 ? `${Math.round(n / 1e3)} rb` : String(n));

// Ringkasan satu bulan dari data mentah.
function summarize(r, ym, capacity) {
  const live = r.bookings.filter((b) => !DEAD.includes(b.status));
  const paid = r.payments.reduce((s, p) => s + Number(p.amount || 0), 0);
  const refunded = r.payments.filter((p) => p.refund_status === "processed").reduce((s, p) => s + Number(p.refund_amount || 0), 0);
  const value = live.reduce((s, b) => s + Number(b.total_price || 0), 0);
  // Keterisian dihitung per tim: satu slot menampung sebanyak kapasitas.
  const openSlots = r.slots.filter((s) => s.status !== "closed");
  const open = openSlots.length * capacity;
  const booked = openSlots.reduce((n, s) => n + (s.booked_count || 0), 0);
  const days = new Date(ym.y, ym.m, 0).getDate();
  const daily = Array.from({ length: days }, (_, i) => ({ day: i + 1, amount: 0, n: 0 }));
  for (const p of r.payments) if (p.paid_at) { const d = daily[wibDay(p.paid_at) - 1]; if (d) { d.amount += Number(p.amount || 0); d.n += 1; } }
  const pk = {};
  for (const b of live) {
    const k = b.package?.name || "Lainnya";
    (pk[k] ||= { name: k, n: 0, value: 0 }).n += 1;
    pk[k].value += Number(b.total_price || 0);
  }
  const types = {};
  for (const p of r.payments) types[p.payment_type] = (types[p.payment_type] || 0) + Number(p.amount || 0);
  return {
    live, paid, refunded, net: paid - refunded, value, avg: live.length ? Math.round(value / live.length) : 0,
    cancelled: r.bookings.length - live.length, open, booked, occ: open ? Math.round((booked / open) * 100) : null,
    daily, packages: Object.values(pk).sort((a, b) => b.value - a.value), types,
  };
}

function Delta({ now, prev, unit = "%" }) {
  if (prev == null) return null;
  if (!prev && !now) return <span className="rep-delta flat"><Minus size={12} />sama</span>;
  if (!prev) return <span className="rep-delta up"><TrendingUp size={12} />baru</span>;
  const pct = Math.round(((now - prev) / prev) * 100);
  if (unit === "pt") {
    const d = now - prev;
    return <span className={`rep-delta ${d > 0 ? "up" : d < 0 ? "down" : "flat"}`}>{d > 0 ? <TrendingUp size={12} /> : d < 0 ? <TrendingDown size={12} /> : <Minus size={12} />}{d > 0 ? "+" : ""}{d} poin</span>;
  }
  return <span className={`rep-delta ${pct > 0 ? "up" : pct < 0 ? "down" : "flat"}`}>{pct > 0 ? <TrendingUp size={12} /> : pct < 0 ? <TrendingDown size={12} /> : <Minus size={12} />}{pct > 0 ? "+" : ""}{pct}%</span>;
}

export default function AdminReports() {
  const { isCustomer } = useAuth();
  const today = todayJakarta();
  const thisMonth = { y: Number(today.slice(0, 4)), m: Number(today.slice(5, 7)) };
  const [ym, setYm] = useState(thisMonth);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [exporting, setExporting] = useState("");
  const [list, setList] = useState("sessions");
  const [hover, setHover] = useState(null);
  const capacity = slotCapacity(useSettings());

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError("");
    const prev = shift(ym, -1);
    Promise.all([fetchMonthlyReport(ym.m, ym.y), fetchMonthlyReport(prev.m, prev.y)])
      .then(([cur, old]) => { if (alive) setData({ ym, cur, s: summarize(cur, ym, capacity), p: summarize(old, prev, capacity) }); })
      .catch((err) => { if (alive) setError(err.message); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [ym.y, ym.m, capacity]); // eslint-disable-line react-hooks/exhaustive-deps

  const isThisMonth = ym.y === thisMonth.y && ym.m === thisMonth.m;
  const fileBase = `laporan-titiknol-${ym.y}-${String(ym.m).padStart(2, "0")}`;

  const sessions = useMemo(() => (data ? [...data.cur.bookings].sort((a, b) => `${a.booking_date}${a.start_time}`.localeCompare(`${b.booking_date}${b.start_time}`)) : []), [data]);

  if (isCustomer) return <div>Akses ditolak</div>;

  const handleExportCSV = () => {
    if (!data) return;
    const { s, cur } = data;
    const q = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const rows = [
      [`Laporan bulanan Titiknol Creative - ${monthLabel(ym)}`], [],
      ["Ringkasan"], ["Uang masuk", s.paid], ["Refund", s.refunded], ["Pendapatan bersih", s.net],
      ["Sesi (tidak termasuk batal)", s.live.length], ["Batal/kedaluwarsa", s.cancelled], ["Nilai pesanan", s.value],
      ["Okupansi slot", s.occ == null ? "-" : `${s.occ}%`], [],
      ["Sesi"], ["Tanggal", "Jam", "Kode", "Pelanggan", "Paket", "Status", "Total"],
      ...sessions.map((b) => [b.booking_date, hhmm(b.start_time), b.booking_code, b.customer_name || b.customer?.full_name || "", b.package?.name || "", STATUS_LABEL[b.status] || b.status, b.total_price]),
      [], ["Pembayaran masuk"], ["Dibayar", "Kode", "Pelanggan", "Paket", "Tipe", "Metode", "Jumlah", "Refund"],
      ...cur.payments.map((p) => [dtf(p.paid_at), p.booking?.booking_code || "", p.booking?.customer_name || "", p.booking?.package?.name || "", TYPE_LABEL[p.payment_type] || p.payment_type, methodLabel(p.method), p.amount, p.refund_status === "processed" ? p.refund_amount : ""]),
    ];
    const csv = rows.map((r) => r.map(q).join(",")).join("\n");
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8;" }));
    link.download = `${fileBase}.csv`;
    link.click();
    URL.revokeObjectURL(link.href);
  };

  const handleExportPDF = async () => {
    if (!data) return;
    setExporting("pdf");
    setError("");
    try {
      const { jsPDF } = await import("jspdf");
      const { s, cur } = data;
      const doc = new jsPDF();
      let y = 20;
      const line = (text, x = 20, size = 10, bold = false) => { doc.setFont("helvetica", bold ? "bold" : "normal"); doc.setFontSize(size); doc.text(String(text), x, y); };
      const table = (head, widths, rows) => {
        const row = (cells, bold) => {
          if (y > 280) { doc.addPage(); y = 20; }
          let x = 20;
          doc.setFont("helvetica", bold ? "bold" : "normal");
          doc.setFontSize(8);
          cells.forEach((c, i) => { doc.text(doc.splitTextToSize(String(c ?? ""), widths[i] - 2)[0] || "", x, y); x += widths[i]; });
          y += 6;
        };
        row(head, true);
        doc.setDrawColor(200); doc.line(20, y - 4.5, 190, y - 4.5);
        rows.forEach((r) => row(r, false));
      };

      line("Titiknol Creative", 20, 18, true); y += 8;
      line(`Laporan bulanan - ${monthLabel(ym)}`, 20, 12); y += 12;
      line("Ringkasan", 20, 11, true); y += 7;
      [["Uang masuk", rupiah(s.paid)], ["Refund", rupiah(s.refunded)], ["Pendapatan bersih", rupiah(s.net)], ["Sesi", `${s.live.length} (batal/kedaluwarsa: ${s.cancelled})`], ["Nilai pesanan", rupiah(s.value)], ["Okupansi slot", s.occ == null ? "-" : `${s.occ}% (${s.booked} dari ${s.open} slot)`]]
        .forEach(([k, v]) => { line(k, 24); line(v, 80); y += 6; });
      y += 6;
      line(`Sesi (${sessions.length})`, 20, 11, true); y += 7;
      if (sessions.length) table(["Tanggal", "Kode", "Pelanggan", "Paket", "Status", "Total"], [28, 32, 36, 26, 24, 24], sessions.map((b) => [`${fmtDate(b.booking_date, { day: "numeric", month: "short" })} ${hhmm(b.start_time)}`, b.booking_code, b.customer_name || b.customer?.full_name || "", b.package?.name || "", STATUS_LABEL[b.status] || b.status, rupiah(b.total_price)]));
      else { line("Tidak ada sesi.", 24); y += 6; }
      y += 8;
      if (y > 260) { doc.addPage(); y = 20; }
      line(`Pembayaran masuk (${cur.payments.length})`, 20, 11, true); y += 7;
      if (cur.payments.length) table(["Dibayar", "Kode", "Pelanggan", "Tipe", "Metode", "Jumlah"], [28, 32, 36, 24, 26, 24], cur.payments.map((p) => [dtf(p.paid_at), p.booking?.booking_code || "", p.booking?.customer_name || "", TYPE_LABEL[p.payment_type] || p.payment_type, methodLabel(p.method), rupiah(p.amount)]));
      else line("Tidak ada pembayaran.", 24);
      doc.save(`${fileBase}.pdf`);
    } catch (err) {
      setError("Gagal membuat PDF: " + err.message);
    } finally {
      setExporting("");
    }
  };

  const s = data?.s;
  const p = data?.p;
  const maxDay = s ? Math.max(...s.daily.map((d) => d.amount), 1) : 1;
  const maxPk = s ? Math.max(...s.packages.map((x) => x.value), 1) : 1;
  const todayDay = isThisMonth ? Number(today.slice(8, 10)) : null;
  const typeTotal = s ? Object.values(s.types).reduce((a, b) => a + b, 0) : 0;

  return (
    <div className="adm bko rep">
      <div className="bko-head pay-head">
        <div>
          <h2>Laporan</h2>
          <p className="sch-sub">Ringkasan keuangan dan sesi per bulan, dibandingkan dengan bulan sebelumnya.</p>
        </div>
        <div className="pay-head-actions">
          <button className="btn-secondary" onClick={handleExportCSV} disabled={!data || loading}><Download size={16} /> Excel (CSV)</button>
          <button className="btn-secondary" onClick={handleExportPDF} disabled={!data || loading || !!exporting}>
            {exporting === "pdf" ? <Loader2 size={16} className="spinner" /> : <FileText size={16} />} PDF
          </button>
        </div>
      </div>

      <div className="rep-month">
        <button className="btn-icon" onClick={() => setYm(shift(ym, -1))} aria-label="Bulan sebelumnya"><ChevronLeft size={18} /></button>
        <label className="rep-month-pick">
          <CalendarDays size={16} />
          <span>{monthLabel(ym)}</span>
          <input type="month" value={`${ym.y}-${String(ym.m).padStart(2, "0")}`} onChange={(e) => { const [yy, mm] = e.target.value.split("-").map(Number); if (yy && mm) setYm({ y: yy, m: mm }); }} aria-label="Pilih bulan" />
        </label>
        <button className="btn-icon" onClick={() => setYm(shift(ym, 1))} aria-label="Bulan berikutnya"><ChevronRight size={18} /></button>
        {!isThisMonth && <button className="btn-secondary small" onClick={() => setYm(thisMonth)}>Bulan ini</button>}
        {loading && data && <Loader2 size={16} className="spinner rep-spin" />}
      </div>

      {error && (
        <div className="auth-alert" role="alert"><span>{error}</span><button onClick={() => setError("")} aria-label="Tutup"><X size={16} /></button></div>
      )}

      {!data ? (
        <div className="loading-screen"><Loader2 size={32} className="spinner" /><p>Memuat laporan...</p></div>
      ) : (
        <div className={loading ? "rep-body busy" : "rep-body"}>
          <div className="sch-stats">
            <div className="sch-stat available">
              <span className="sch-stat-label"><i />Pendapatan bersih</span>
              <b className="money">{rupiah(s.net)}</b>
              <small><Delta now={s.net} prev={p.net} /> vs {monthLabel(shift(data.ym, -1)).split(" ")[0]}{s.refunded ? ` · refund ${rupiah(s.refunded)}` : ""}</small>
            </div>
            <div className="sch-stat booked">
              <span className="sch-stat-label"><i />Sesi bulan ini</span>
              <b>{s.live.length}</b>
              <small><Delta now={s.live.length} prev={p.live.length} />{s.cancelled ? ` · ${s.cancelled} batal` : ""}</small>
            </div>
            <div className="sch-stat total">
              <span className="sch-stat-label"><i />Nilai pesanan</span>
              <b className="money">{rupiah(s.value)}</b>
              <small>Rata-rata {rupiah(s.avg)} / sesi</small>
            </div>
            <div className="sch-stat held">
              <span className="sch-stat-label"><i />Okupansi slot</span>
              <b>{s.occ == null ? "—" : `${s.occ}%`}</b>
              <small>{s.open ? <>{s.booked} dari {s.open} tempat terisi {p.occ != null && s.occ != null && <Delta now={s.occ} prev={p.occ} unit="pt" />}</> : "Belum ada slot di bulan ini"}</small>
            </div>
          </div>

          <div className="rep-grid">
            <section className="rep-card rep-wide">
              <header>
                <h3>Uang masuk per hari</h3>
                <span className="rep-total">{rupiah(s.paid)} <small>dari {data.cur.payments.length} transaksi</small></span>
              </header>
              {s.paid ? (
                <div className="rep-chart" onMouseLeave={() => setHover(null)}>
                  <div className="rep-axis">
                    <span>{compact(maxDay)}</span><span>{compact(Math.round(maxDay / 2))}</span><span>0</span>
                  </div>
                  <div className="rep-bars" style={{ gridTemplateColumns: `repeat(${s.daily.length}, 1fr)` }}>
                    <span className="rep-grid-line" style={{ bottom: "50%" }} />
                    {s.daily.map((d) => (
                      <button
                        key={d.day}
                        type="button"
                        className={`rep-bar ${d.day === todayDay ? "today" : ""} ${hover === d.day ? "on" : ""}`}
                        onMouseEnter={() => setHover(d.day)}
                        onFocus={() => setHover(d.day)}
                        aria-label={`${d.day} ${monthLabel(data.ym)}: ${rupiah(d.amount)}, ${d.n} transaksi`}
                      >
                        <i style={{ height: d.amount ? `${Math.max((d.amount / maxDay) * 100, 2)}%` : 0 }} />
                        {hover === d.day && (
                          <span className={`rep-tip ${d.day > s.daily.length - 6 ? "left" : ""}`}>
                            <b>{d.day} {monthLabel(data.ym)}</b>{rupiah(d.amount)}<small>{d.n} transaksi</small>
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                  <div className="rep-xlabels" style={{ gridTemplateColumns: `repeat(${s.daily.length}, 1fr)` }}>
                    {s.daily.map((d) => <span key={d.day}>{d.day === 1 || d.day % 5 === 0 ? d.day : ""}</span>)}
                  </div>
                </div>
              ) : (
                <div className="sch-empty"><Inbox size={24} /><p>Belum ada pembayaran masuk di bulan ini.</p></div>
              )}
            </section>

            <section className="rep-card">
              <header><h3>Paket terlaris</h3><small>{s.live.length} sesi</small></header>
              {s.packages.length ? (
                <ul className="rep-hbars">
                  {s.packages.map((x) => (
                    <li key={x.name} title={`${x.name}: ${x.n} sesi, ${rupiah(x.value)}`}>
                      <div><b>{x.name}</b><span>{x.n} sesi · {rupiah(x.value)}</span></div>
                      <span className="rep-track"><i style={{ width: `${Math.max((x.value / maxPk) * 100, 3)}%` }} /></span>
                    </li>
                  ))}
                </ul>
              ) : <div className="sch-empty"><Inbox size={24} /><p>Belum ada sesi.</p></div>}
            </section>

            <section className="rep-card">
              <header><h3>Jenis pembayaran</h3><small>{rupiah(typeTotal)}</small></header>
              {typeTotal ? (
                <ul className="rep-hbars">
                  {Object.entries(s.types).sort((a, b) => b[1] - a[1]).map(([k, v]) => (
                    <li key={k} title={`${TYPE_LABEL[k] || k}: ${rupiah(v)}`}>
                      <div><b>{TYPE_LABEL[k] || k}</b><span>{rupiah(v)} · {Math.round((v / typeTotal) * 100)}%</span></div>
                      <span className="rep-track"><i style={{ width: `${Math.max((v / typeTotal) * 100, 3)}%` }} /></span>
                    </li>
                  ))}
                </ul>
              ) : <div className="sch-empty"><Inbox size={24} /><p>Belum ada pembayaran.</p></div>}
            </section>
          </div>

          <section className="rep-card">
            <header>
              <div className="bko-chips" role="tablist" aria-label="Daftar">
                <button role="tab" aria-selected={list === "sessions"} className={`bko-chip ${list === "sessions" ? "on" : ""}`} onClick={() => setList("sessions")}><CalendarDays size={13} /> Sesi<span>{sessions.length}</span></button>
                <button role="tab" aria-selected={list === "payments"} className={`bko-chip ${list === "payments" ? "on" : ""}`} onClick={() => setList("payments")}><Receipt size={13} /> Pembayaran masuk<span>{data.cur.payments.length}</span></button>
              </div>
            </header>

            {list === "sessions" ? (
              sessions.length ? (
                <div className="adm-scroll"><table className="adm-table bko-table rep-table">
                  <thead><tr><th>Jadwal sesi</th><th>Pesanan</th><th>Paket</th><th>Status</th><th className="r">Total</th></tr></thead>
                  <tbody>
                    {sessions.map((b) => (
                      <tr key={b.id} className={DEAD.includes(b.status) ? "dim" : ""}>
                        <td>{fmtDate(b.booking_date, { weekday: "short", day: "numeric", month: "short" })}<small>{hhmm(b.start_time)} WIB</small></td>
                        <td><Link className="bko-code" to={`/admin/pesanan?q=${encodeURIComponent(b.booking_code)}`}>{b.booking_code}</Link><small>{b.customer_name || b.customer?.full_name || "-"}</small></td>
                        <td>{b.package?.name || "-"}</td>
                        <td><span className={`status-badge status-${b.status}`}>{STATUS_LABEL[b.status] || b.status}</span></td>
                        <td className="r"><span className="bko-money">{rupiah(b.total_price)}</span></td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot><tr><td colSpan={4}>Total nilai (tanpa batal/kedaluwarsa)</td><td className="r"><b>{rupiah(s.value)}</b></td></tr></tfoot>
                </table></div>
              ) : <div className="sch-empty"><Inbox size={24} /><p>Tidak ada sesi di {monthLabel(data.ym)}.</p></div>
            ) : data.cur.payments.length ? (
              <div className="adm-scroll"><table className="adm-table bko-table rep-table">
                <thead><tr><th>Dibayar</th><th>Pesanan</th><th>Tipe</th><th className="r">Jumlah</th></tr></thead>
                <tbody>
                  {data.cur.payments.map((x) => (
                    <tr key={x.id}>
                      <td>{dtf(x.paid_at)}<small>{methodLabel(x.method)}</small></td>
                      <td><Link className="bko-code" to={`/admin/pesanan?q=${encodeURIComponent(x.booking?.booking_code || "")}`}>{x.booking?.booking_code || "-"}</Link><small>{x.booking?.customer_name || "-"} · {x.booking?.package?.name || "-"}</small></td>
                      <td>{TYPE_LABEL[x.payment_type] || x.payment_type}{x.refund_status === "processed" && <small className="warn">Refund {rupiah(x.refund_amount)}</small>}</td>
                      <td className="r"><span className="bko-money">{rupiah(x.amount)}</span></td>
                    </tr>
                  ))}
                </tbody>
                <tfoot><tr><td colSpan={3}>Total uang masuk</td><td className="r"><b>{rupiah(s.paid)}</b></td></tr></tfoot>
              </table></div>
            ) : <div className="sch-empty"><Inbox size={24} /><p>Tidak ada pembayaran masuk di {monthLabel(data.ym)}.</p></div>}
          </section>
        </div>
      )}
    </div>
  );
}
