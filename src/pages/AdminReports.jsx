import { useState, useEffect } from "react";
import {
  Calendar,
  Download,
  Loader2,
  X,
  FileText,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import {
  fetchMonthlyReport,
  fetchAdminStats,
  rupiah,
  fmtDate,
  BOOKING_STATUS_LABEL,
} from "../lib/api";

export default function AdminReports() {
  const { isCustomer } = useAuth();
  const [currentMonth, setCurrentMonth] = useState(new Date().getMonth() + 1);
  const [currentYear, setCurrentYear] = useState(new Date().getFullYear());
  const [report, setReport] = useState({ bookings: [], payments: [] });
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    const loadReport = async () => {
      try {
        const [reportRes, statsRes] = await Promise.all([
          fetchMonthlyReport(currentMonth, currentYear),
          fetchAdminStats(),
        ]);
        setReport(reportRes);
        setStats(statsRes);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };
    loadReport();
  }, [currentMonth, currentYear]);

  const handleExportPDF = async () => {
    setExporting(true);
    setError("");
    try {
      // Dynamic import jsPDF
      const { jsPDF } = await import("jspdf");
      const doc = new jsPDF();

      const monthName = new Date(currentYear, currentMonth - 1).toLocaleDateString("id-ID", {
        month: "long",
        year: "numeric",
      });

      // Title
      doc.setFontSize(20);
      doc.text("Titiknol Creative", 20, 20);
      doc.setFontSize(14);
      doc.text(`Laporan Bulanan - ${monthName}`, 20, 30);

      // Summary
      const totalBookings = report.bookings.length;
      const totalRevenue = report.payments.reduce((sum, p) => sum + Number(p.amount), 0);
      const dpPayments = report.payments.filter((p) => p.payment_type === "dp").length;
      const fullPayments = report.payments.filter((p) => p.payment_type === "full").length;
      const settlementPayments = report.payments.filter((p) => p.payment_type === "settlement").length;

      doc.setFontSize(12);
      let y = 45;
      doc.text("Ringkasan:", 20, y);
      y += 8;
      doc.text(`Total Booking: ${totalBookings}`, 25, y);
      y += 7;
      doc.text(`Total Revenue: ${rupiah(totalRevenue)}`, 25, y);
      y += 7;
      doc.text(`DP Dibayar: ${dpPayments} transaksi`, 25, y);
      y += 7;
      doc.text(`Pelunasan: ${settlementPayments} transaksi`, 25, y);
      y += 7;
      doc.text(`Bayar Lunas: ${fullPayments} transaksi`, 25, y);
      y += 15;

      // Bookings table
      doc.setFontSize(12);
      doc.text("Daftar Booking:", 20, y);
      y += 8;

      if (report.bookings.length === 0) {
        doc.text("Tidak ada booking pada bulan ini", 25, y);
      } else {
        // Table header
        doc.setFontSize(8);
        const colWidths = [25, 40, 30, 25, 30, 30];
        const headers = ["Kode", "Pelanggan", "Paket", "Tanggal", "Status", "Total"];
        let x = 20;
        headers.forEach((h, i) => {
          doc.text(h, x, y);
          x += colWidths[i];
        });
        y += 6;

        // Table rows
        doc.setFontSize(7);
        report.bookings.forEach((b) => {
          if (y > 270) {
            doc.addPage();
            y = 20;
          }
          x = 20;
          const rowData = [
            b.booking_code?.slice(0, 12) || "",
            b.customer?.full_name?.slice(0, 20) || "",
            b.package?.name?.slice(0, 18) || "",
            fmtDate(b.booking_date),
            BOOKING_STATUS_LABEL[b.status] || b.status,
            rupiah(b.total_price),
          ];
          rowData.forEach((d, i) => {
            doc.text(d, x, y);
            x += colWidths[i];
          });
          y += 5;
        });
      }

      y += 10;
      // Payments table
      doc.setFontSize(12);
      doc.text("Daftar Pembayaran:", 20, y);
      y += 8;

      if (report.payments.length === 0) {
        doc.text("Tidak ada pembayaran pada bulan ini", 25, y);
      } else {
        doc.setFontSize(8);
        const colWidths2 = [25, 35, 30, 25, 25, 30];
        const headers2 = ["Kode", "Pelanggan", "Paket", "Jumlah", "Tipe", "Tgl Bayar"];
        let x = 20;
        headers2.forEach((h, i) => {
          doc.text(h, x, y);
          x += colWidths2[i];
        });
        y += 6;

        doc.setFontSize(7);
        report.payments.forEach((p) => {
          if (y > 270) {
            doc.addPage();
            y = 20;
          }
          x = 20;
          const rowData = [
            p.booking?.booking_code?.slice(0, 12) || "",
            p.booking?.customer_name?.slice(0, 18) || "",
            p.booking?.package?.name?.slice(0, 15) || "",
            rupiah(p.amount),
            p.payment_type === "dp" ? "DP" : p.payment_type === "full" ? "Lunas" : "Pelunasan",
            p.paid_at ? fmtDate(p.paid_at) : "",
          ];
          rowData.forEach((d, i) => {
            doc.text(d, x, y);
            x += colWidths2[i];
          });
          y += 5;
        });
      }

      doc.save(`laporan-titiknol-${currentYear}-${String(currentMonth).padStart(2, "0")}.pdf`);
    } catch (err) {
      setError("Gagal export PDF: " + err.message);
    } finally {
      setExporting(false);
    }
  };

  const handleExportExcel = () => {
    setExporting(true);
    setError("");
    try {
      // Simple CSV export that can be opened in Excel
      const monthName = new Date(currentYear, currentMonth - 1).toLocaleDateString("id-ID", {
        month: "long",
        year: "numeric",
      });

      let csv = `Laporan Bulanan Titiknol Creative - ${monthName}\n\n`;
      csv += "Ringkasan\n";
      const totalBookings = report.bookings.length;
      const totalRevenue = report.payments.reduce((sum, p) => sum + Number(p.amount), 0);
      csv += `Total Booking,${totalBookings}\n`;
      csv += `Total Revenue,${totalRevenue}\n\n`;

      csv += "Booking\n";
      csv += "Kode Booking,Pelanggan,Paket,Tanggal,Status,Total\n";
      report.bookings.forEach((b) => {
        csv += `"${b.booking_code}","${b.customer?.full_name || ""}","${b.package?.name || ""}","${fmtDate(b.booking_date)}","${BOOKING_STATUS_LABEL[b.status] || b.status}",${b.total_price}\n`;
      });
      csv += "\n";

      csv += "Pembayaran\n";
      csv += "Kode Booking,Pelanggan,Paket,Jumlah,Tipe,Tanggal Bayar\n";
      report.payments.forEach((p) => {
        const type = p.payment_type === "dp" ? "DP" : p.payment_type === "full" ? "Lunas" : "Pelunasan";
        csv += `"${p.booking?.booking_code || ""}","${p.booking?.customer_name || ""}","${p.booking?.package?.name || ""}",${p.amount},"${type}","${p.paid_at ? fmtDate(p.paid_at) : ""}"\n`;
      });

      const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = `laporan-titiknol-${currentYear}-${String(currentMonth).padStart(2, "0")}.csv`;
      link.click();
    } catch (err) {
      setError("Gagal export Excel: " + err.message);
    } finally {
      setExporting(false);
    }
  };

  if (isCustomer) {
    return <div>Access denied</div>;
  }

  if (loading) {
    return (
      <div className="loading-screen">
        <Loader2 size={32} className="spinner" />
        <p>Memuat laporan...</p>
      </div>
    );
  }

  const monthName = new Date(currentYear, currentMonth - 1).toLocaleDateString("id-ID", {
    month: "long",
    year: "numeric",
  });

  const totalRevenue = report.payments.reduce((sum, p) => sum + Number(p.amount), 0);
  const dpCount = report.payments.filter((p) => p.payment_type === "dp").length;
  const settlementCount = report.payments.filter((p) => p.payment_type === "settlement").length;
  const fullCount = report.payments.filter((p) => p.payment_type === "full").length;

  return (
    <div className="admin-reports">
      <div className="dashboard-section">
        <div className="section-header">
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            <button className="btn-icon" onClick={() => setCurrentMonth((m) => m === 1 ? (setCurrentYear(y => y - 1), 12) : m - 1)} disabled={currentMonth === 1 && currentYear === 2020}>
              <ChevronLeft size={20} />
            </button>
            <h2 style={{ margin: 0 }}>{monthName}</h2>
            <button className="btn-icon" onClick={() => setCurrentMonth((m) => m === 12 ? (setCurrentYear(y => y + 1), 1) : m + 1)}>
              <ChevronRight size={20} />
            </button>
          </div>
          <div className="header-actions">
            <button className="btn-secondary" onClick={handleExportExcel} disabled={exporting}>
              <Download size={18} />
              Export Excel (CSV)
            </button>
            <button className="btn-primary" onClick={handleExportPDF} disabled={exporting}>
              <FileText size={18} />
              Export PDF
            </button>
          </div>
        </div>

        {error && (
          <div className="auth-alert" role="alert">
            <span>{error}</span>
            <button onClick={() => setError("")} aria-label="Tutup">
              <X size={16} />
            </button>
          </div>
        )}

        <div className="stats-grid">
          <article className="stat-card">
            <div className="stat-icon bookings">
              <Calendar size={24} />
            </div>
            <div className="stat-content">
              <p className="stat-label">Total Booking</p>
              <p className="stat-value">{report.bookings.length}</p>
            </div>
          </article>
          <article className="stat-card">
            <div className="stat-icon revenue">
              <Download size={24} />
            </div>
            <div className="stat-content">
              <p className="stat-label">Total Revenue</p>
              <p className="stat-value">{rupiah(totalRevenue)}</p>
            </div>
          </article>
          <article className="stat-card">
            <div className="stat-icon pending">
              <Calendar size={24} />
            </div>
            <div className="stat-content">
              <p className="stat-label">DP Dibayar</p>
              <p className="stat-value">{dpCount}</p>
            </div>
          </article>
          <article className="stat-card">
            <div className="stat-icon users">
              <FileText size={24} />
            </div>
            <div className="stat-content">
              <p className="stat-label">Pelunasan + Lunas</p>
              <p className="stat-value">{settlementCount + fullCount}</p>
            </div>
          </article>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 24 }}>
          {/* Bookings Table */}
          <div className="bookings-table-container">
            <h3 style={{ margin: "0 0 16px", fontSize: 16 }}>Booking ({report.bookings.length})</h3>
            {report.bookings.length === 0 ? (
              <div className="empty-state" style={{ padding: 32 }}>
                <Calendar size={48} style={{ opacity: 0.5 }} />
                <h3 style={{ margin: "12px 0 0" }}>Tidak ada booking</h3>
              </div>
            ) : (
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Kode</th>
                    <th>Pelanggan</th>
                    <th>Paket</th>
                    <th>Tanggal</th>
                    <th>Status</th>
                    <th>Total</th>
                  </tr>
                </thead>
                <tbody>
                  {report.bookings.map((booking) => (
                    <tr key={booking.id}>
                      <td className="booking-id">{booking.booking_code}</td>
                      <td>{booking.customer?.full_name || "-"}</td>
                      <td>{booking.package?.name || "-"}</td>
                      <td>{fmtDate(booking.booking_date)}</td>
                      <td>
                        <span className={`status-badge status-${booking.status}`}>
                          {BOOKING_STATUS_LABEL[booking.status] || booking.status}
                        </span>
                      </td>
                      <td>{rupiah(booking.total_price)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          {/* Payments Table */}
          <div className="bookings-table-container">
            <h3 style={{ margin: "0 0 16px", fontSize: 16 }}>Pembayaran ({report.payments.length})</h3>
            {report.payments.length === 0 ? (
              <div className="empty-state" style={{ padding: 32 }}>
                <FileText size={48} style={{ opacity: 0.5 }} />
                <h3 style={{ margin: "12px 0 0" }}>Tidak ada pembayaran</h3>
              </div>
            ) : (
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Kode</th>
                    <th>Pelanggan</th>
                    <th>Paket</th>
                    <th>Jumlah</th>
                    <th>Tipe</th>
                    <th>Tgl Bayar</th>
                  </tr>
                </thead>
                <tbody>
                  {report.payments.map((payment) => (
                    <tr key={payment.id}>
                      <td className="booking-id">{payment.booking?.booking_code}</td>
                      <td>{payment.booking?.customer_name || "-"}</td>
                      <td>{payment.booking?.package?.name || "-"}</td>
                      <td>{rupiah(payment.amount)}</td>
                      <td>
                        <span className="status-badge status-dp_paid">
                          {payment.payment_type === "dp" ? "DP" : payment.payment_type === "full" ? "Lunas" : "Pelunasan"}
                        </span>
                      </td>
                      <td>{payment.paid_at ? fmtDate(payment.paid_at) : "-"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
