import { useState, useEffect } from "react";
import {
  Search,
  Filter,
  Loader2,
  X,
  Download,
  Eye,
  RefreshCw,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import {
  fetchAdminPayments,
  fetchAdminBookings,
  updateBookingStatus,
  rupiah,
  fmtDate,
  hhmm,
  PAYMENT_STATUS_LABEL,
  BOOKING_STATUS_LABEL,
  subscribeToTables,
} from "../lib/api";

export default function AdminPayments() {
  const { isCustomer } = useAuth();
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [selectedPayment, setSelectedPayment] = useState(null);

  const itemsPerPage = 15;

  useEffect(() => {
    let timer;
    const loadPayments = async () => {
      try {
        const data = await fetchAdminPayments({
          search,
          status: statusFilter || undefined,
          payment_type: typeFilter || undefined,
          date_from: dateFrom || undefined,
          date_to: dateTo || undefined,
        });
        setPayments(data);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };
    void loadPayments();
    const unsubscribe = subscribeToTables(['payments', 'bookings'], () => {
      clearTimeout(timer);
      timer = setTimeout(() => { void loadPayments(); }, 150);
    }, { channelName: 'admin-payments-operations' });
    return () => { clearTimeout(timer); unsubscribe(); };
  }, [search, statusFilter, typeFilter, dateFrom, dateTo]);

  const handleViewPayment = (payment) => {
    setSelectedPayment(payment);
    setShowDetailModal(true);
  };

  const handleRefresh = () => {
    setCurrentPage(1);
    // Reload by triggering effect
    window.location.reload();
  };

  const handleExport = () => {
    // Simple CSV export
    const headers = ["ID", "Booking", "Pelanggan", "Paket", "Tanggal", "Jumlah", "Tipe", "Metode", "Status", "Tanggal Bayar"];
    const rows = payments.map((p) => [
      p.id,
      p.booking?.booking_code || "",
      p.booking?.customer_name || "",
      p.booking?.package?.name || "",
      p.booking?.booking_date || "",
      p.amount,
      p.payment_type,
      p.method || "",
      PAYMENT_STATUS_LABEL[p.status] || p.status,
      p.paid_at ? fmtDate(p.paid_at) : "",
    ]);
    const csv = [headers, ...rows].map((r) => r.map((c) => `"${c}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `pembayaran-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
  };

  const filteredPayments = payments;
  const totalPages = Math.ceil(filteredPayments.length / itemsPerPage);
  const paginatedPayments = filteredPayments.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  const totalRevenue = payments
    .filter((p) => p.status === "paid")
    .reduce((sum, p) => sum + Number(p.amount), 0);
  const pendingAmount = payments
    .filter((p) => p.status === "pending")
    .reduce((sum, p) => sum + Number(p.amount), 0);

  if (isCustomer) {
    return <div>Access denied</div>;
  }

  if (loading) {
    return (
      <div className="loading-screen">
        <Loader2 size={32} className="spinner" />
        <p>Memuat pembayaran...</p>
      </div>
    );
  }

  return (
    <div className="admin-payments">
      <div className="dashboard-section">
        <div className="section-header">
          <h2>Monitoring Pembayaran</h2>
          <div className="header-actions">
            <button className="btn-secondary" onClick={handleExport}>
              <Download size={18} />
              Export CSV
            </button>
            <button className="btn-secondary" onClick={handleRefresh}>
              <RefreshCw size={18} />
              Refresh
            </button>
          </div>
        </div>

        <div className="stats-grid" style={{ marginBottom: 24 }}>
          <article className="stat-card">
            <div className="stat-icon revenue">
              <Download size={24} />
            </div>
            <div className="stat-content">
              <p className="stat-label">Total Revenue (Paid)</p>
              <p className="stat-value">{rupiah(totalRevenue)}</p>
            </div>
          </article>
          <article className="stat-card">
            <div className="stat-icon pending">
              <RefreshCw size={24} />
            </div>
            <div className="stat-content">
              <p className="stat-label">Pending Amount</p>
              <p className="stat-value">{rupiah(pendingAmount)}</p>
            </div>
          </article>
          <article className="stat-card">
            <div className="stat-icon bookings">
              <Filter size={24} />
            </div>
            <div className="stat-content">
              <p className="stat-label">Total Transaksi</p>
              <p className="stat-value">{payments.length}</p>
            </div>
          </article>
        </div>

        {error && (
          <div className="auth-alert" role="alert">
            <span>{error}</span>
            <button onClick={() => setError("")} aria-label="Tutup">
              <X size={16} />
            </button>
          </div>
        )}

        <div className="table-toolbar">
          <div className="search-box" style={{ flex: 1, maxWidth: 300 }}>
            <Search size={18} />
            <input
              type="search"
              placeholder="Cari booking code, nama..."
              className="form-input"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <select
            className="form-input filter-select"
            style={{ width: "auto" }}
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="">Semua Status</option>
            <option value="pending">Pending</option>
            <option value="paid">Berhasil</option>
            <option value="failed">Gagal</option>
            <option value="expired">Kedaluwarsa</option>
            <option value="refunded">Dikembalikan</option>
          </select>
          <select
            className="form-input filter-select"
            style={{ width: "auto" }}
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
          >
            <option value="">Semua Tipe</option>
            <option value="dp">DP</option>
            <option value="settlement">Pelunasan</option>
            <option value="full">Lunas</option>
          </select>
          <input
            type="date"
            className="form-input filter-select"
            style={{ width: "auto" }}
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            placeholder="Dari"
          />
          <input
            type="date"
            className="form-input filter-select"
            style={{ width: "auto" }}
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            placeholder="Sampai"
          />
        </div>

        <div className="bookings-table-container">
          <table className="admin-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Booking</th>
                <th>Pelanggan</th>
                <th>Paket</th>
                <th>Tanggal</th>
                <th>Jumlah</th>
                <th>Tipe</th>
                <th>Metode</th>
                <th>Status</th>
                <th>Tgl Bayar</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {paginatedPayments.length === 0 ? (
                <tr>
                  <td colSpan={11} className="empty-state" style={{ padding: 48 }}>
                    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 12 }}>
                      <Search size={48} style={{ opacity: 0.5 }} />
                      <h3 style={{ margin: 0 }}>Tidak ada data pembayaran</h3>
                      <p style={{ margin: 0, color: "var(--mute)" }}>Coba ubah filter pencarian</p>
                    </div>
                  </td>
                </tr>
              ) : (
                paginatedPayments.map((payment) => (
                  <tr key={payment.id}>
                    <td className="booking-id">#{payment.id.slice(0, 8)}</td>
                    <td>
                      <div className="customer-info">
                        <span className="customer-name">{payment.booking?.booking_code || "N/A"}</span>
                      </div>
                    </td>
                    <td>{payment.booking?.customer_name || "-"}</td>
                    <td>{payment.booking?.package?.name || "-"}</td>
                    <td>{payment.booking?.booking_date ? fmtDate(payment.booking.booking_date) : "-"}</td>
                    <td>{rupiah(payment.amount)}</td>
                    <td>
                      <span className="status-badge status-dp_paid">
                        {payment.payment_type === "dp" ? "DP" : payment.payment_type === "full" ? "Lunas" : "Pelunasan"}
                      </span>
                    </td>
                    <td>{payment.method ? payment.method.toUpperCase() : "-"}</td>
                    <td>
                      <span className={`status-badge status-${payment.status}`}>
                        {PAYMENT_STATUS_LABEL[payment.status] || payment.status}
                      </span>
                    </td>
                    <td>{payment.paid_at ? fmtDate(payment.paid_at) : "-"}</td>
                    <td>
                      <div className="action-buttons">
                        <button
                          className="btn-icon"
                          aria-label="Lihat detail"
                          onClick={() => handleViewPayment(payment)}
                        >
                          <Eye size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {totalPages > 1 && (
          <div className="pagination">
            <button
              className="btn-secondary"
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              disabled={currentPage === 1}
            >
              <ChevronLeft size={16} />
            </button>
            <span className="page-info">
              Halaman {currentPage} dari {totalPages} ({payments.length} total)
            </span>
            <button
              className="btn-secondary"
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages}
            >
              <ChevronRight size={16} />
            </button>
          </div>
        )}
      </div>

      {/* Payment Detail Modal */}
      {showDetailModal && selectedPayment && (
        <div className="modal-overlay" onClick={() => setShowDetailModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Detail Pembayaran</h3>
              <button className="btn-icon" onClick={() => setShowDetailModal(false)} aria-label="Tutup">
                <X size={20} />
              </button>
            </div>
            <div className="modal-body">
              <div className="detail-grid">
                <div className="detail-row">
                  <span className="detail-label">ID Pembayaran</span>
                  <span className="detail-value">{selectedPayment.id}</span>
                </div>
                <div className="detail-row">
                  <span className="detail-label">Booking</span>
                  <span className="detail-value">{selectedPayment.booking?.booking_code || "N/A"}</span>
                </div>
                <div className="detail-row">
                  <span className="detail-label">Pelanggan</span>
                  <span className="detail-value">{selectedPayment.booking?.customer_name || "-"}</span>
                </div>
                <div className="detail-row">
                  <span className="detail-label">Paket</span>
                  <span className="detail-value">{selectedPayment.booking?.package?.name || "-"}</span>
                </div>
                <div className="detail-row">
                  <span className="detail-label">Tanggal Sesi</span>
                  <span className="detail-value">{selectedPayment.booking?.booking_date ? fmtDate(selectedPayment.booking.booking_date) : "-"}</span>
                </div>
                <div className="detail-row">
                  <span className="detail-label">Jumlah</span>
                  <span className="detail-value">{rupiah(selectedPayment.amount)}</span>
                </div>
                <div className="detail-row">
                  <span className="detail-label">Tipe Pembayaran</span>
                  <span className="detail-value">
                    {selectedPayment.payment_type === "dp" ? "DP" : selectedPayment.payment_type === "full" ? "Lunas" : "Pelunasan"}
                  </span>
                </div>
                <div className="detail-row">
                  <span className="detail-label">Metode</span>
                  <span className="detail-value">{selectedPayment.method ? selectedPayment.method.toUpperCase() : "-"}</span>
                </div>
                <div className="detail-row">
                  <span className="detail-label">Gateway Order ID</span>
                  <span className="detail-value" style={{ fontFamily: "monospace", fontSize: 12 }}>{selectedPayment.gateway_order_id || "-"}</span>
                </div>
                <div className="detail-row">
                  <span className="detail-label">Gateway Transaction ID</span>
                  <span className="detail-value" style={{ fontFamily: "monospace", fontSize: 12 }}>{selectedPayment.gateway_transaction_id || "-"}</span>
                </div>
                <div className="detail-row">
                  <span className="detail-label">Status</span>
                  <span className="detail-value">
                    <span className={`status-badge status-${selectedPayment.status}`}>
                      {PAYMENT_STATUS_LABEL[selectedPayment.status] || selectedPayment.status}
                    </span>
                  </span>
                </div>
                <div className="detail-row">
                  <span className="detail-label">Dibuat</span>
                  <span className="detail-value">{fmtDate(selectedPayment.created_at)}</span>
                </div>
                <div className="detail-row">
                  <span className="detail-label">Dibayar</span>
                  <span className="detail-value">{selectedPayment.paid_at ? fmtDate(selectedPayment.paid_at) : "Belum dibayar"}</span>
                </div>
                <div className="detail-row">
                  <span className="detail-label">Kedaluwarsa</span>
                  <span className="detail-value">{selectedPayment.expires_at ? fmtDate(selectedPayment.expires_at) : "-"}</span>
                </div>
              </div>
            </div>
            <div className="modal-footer">
              <button type="button" className="btn-secondary" onClick={() => setShowDetailModal(false)}>
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
