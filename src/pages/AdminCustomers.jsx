import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import {
  Search,
  Edit,
  UserX,
  Loader2,
  X,
  Save,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import {
  fetchAdminCustomers,
  updateCustomer,
  fetchAdminBookings,
  rupiah,
  fmtDate,
  BOOKING_STATUS_LABEL,
  subscribeToTables,
} from "../lib/api";

export default function AdminCustomers() {
  const { isCustomer } = useAuth();
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [customerBookings, setCustomerBookings] = useState([]);
  const [editForm, setEditForm] = useState({});

  const itemsPerPage = 10;

  useEffect(() => {
    let timer;
    const loadCustomers = async () => {
      try {
        const data = await fetchAdminCustomers({
          search,
          role: roleFilter || undefined,
          is_active: statusFilter === "active" ? true : statusFilter === "inactive" ? false : undefined,
        });
        setCustomers(data);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };
    void loadCustomers();
    const unsubscribe = subscribeToTables(['profiles', 'bookings'], () => {
      clearTimeout(timer);
      timer = setTimeout(() => { void loadCustomers(); }, 150);
    }, { channelName: 'admin-customers-operations' });
    return () => { clearTimeout(timer); unsubscribe(); };
  }, [search, roleFilter, statusFilter]);

  const handleViewCustomer = async (customer) => {
    setSelectedCustomer(customer);
    try {
      const bookings = await fetchAdminBookings({ search: customer.email });
      setCustomerBookings(bookings);
      setShowDetailModal(true);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleEditCustomer = (customer) => {
    setEditForm({
      id: customer.id,
      full_name: customer.full_name || "",
      email: customer.email || "",
      phone: customer.phone || "",
      role: customer.role || "customer",
      is_active: customer.is_active !== false,
    });
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const { id, ...updates } = editForm;
      await updateCustomer(id, updates);
      setCustomers((prev) =>
        prev.map((c) => (c.id === id ? { ...c, ...updates } : c))
      );
      setEditForm({});
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (customer) => {
    if (!window.confirm(`Aktifkan/Nonaktifkan pelanggan ${customer.full_name || customer.email}?`)) return;
    try {
      await updateCustomer(customer.id, { is_active: !customer.is_active });
      setCustomers((prev) =>
        prev.map((c) => (c.id === customer.id ? { ...c, is_active: !customer.is_active } : c))
      );
    } catch (err) {
      setError(err.message);
    }
  };

  const filteredCustomers = customers;
  const totalPages = Math.ceil(filteredCustomers.length / itemsPerPage);
  const paginatedCustomers = filteredCustomers.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  if (isCustomer) {
    return <div>Access denied</div>;
  }

  if (loading) {
    return (
      <div className="loading-screen">
        <Loader2 size={32} className="spinner" />
        <p>Memuat pelanggan...</p>
      </div>
    );
  }

  return (
    <div className="admin-customers">
      <div className="dashboard-section">
        <h2>Manajemen Pelanggan</h2>

        {error && (
          <div className="auth-alert" role="alert">
            <span>{error}</span>
            <button onClick={() => setError("")} aria-label="Tutup">
              <X size={16} />
            </button>
          </div>
        )}

        <div className="table-toolbar">
          <div className="search-box" style={{ flex: 1, maxWidth: 400 }}>
            <Search size={18} />
            <input
              type="search"
              placeholder="Cari nama, email, telepon..."
              className="form-input"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <select
            className="form-input filter-select"
            style={{ width: "auto" }}
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
          >
            <option value="">Semua Role</option>
            <option value="customer">Pelanggan</option>
            <option value="admin">Admin</option>
          </select>
          <select
            className="form-input filter-select"
            style={{ width: "auto" }}
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="">Semua Status</option>
            <option value="active">Aktif</option>
            <option value="inactive">Tidak Aktif</option>
          </select>
        </div>

        <div className="bookings-table-container">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Pelanggan</th>
                <th>Email</th>
                <th>Telepon</th>
                <th>Role</th>
                <th>Status</th>
                <th>Dibuat</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {paginatedCustomers.length === 0 ? (
                <tr>
                  <td colSpan={7} className="empty-state" style={{ padding: 48 }}>
                    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 12 }}>
                      <Search size={48} style={{ opacity: 0.5 }} />
                      <h3 style={{ margin: 0 }}>Tidak ada pelanggan</h3>
                      <p style={{ margin: 0, color: "var(--mute)" }}>Coba ubah filter pencarian</p>
                    </div>
                  </td>
                </tr>
              ) : (
                paginatedCustomers.map((customer) => (
                  <tr key={customer.id}>
                    <td>
                      <div className="customer-info">
                        <span className="customer-name">{customer.full_name || "Tanpa nama"}</span>
                      </div>
                    </td>
                    <td>{customer.email || "-"}</td>
                    <td>{customer.phone || "-"}</td>
                    <td>
                      <span
                        className={`role-badge ${customer.role === "admin" ? "admin" : "customer"}`}
                      >
                        {customer.role}
                      </span>
                    </td>
                    <td>
                      <span
                        className={`status-badge ${
                          customer.is_active ? "status-confirmed" : "status-cancelled"
                        }`}
                      >
                        {customer.is_active ? "Aktif" : "Tidak Aktif"}
                      </span>
                    </td>
                    <td>{customer.created_at ? fmtDate(customer.created_at) : "-"}</td>
                    <td>
                      <div className="action-buttons">
                        <button
                          className="btn-icon"
                          aria-label="Lihat detail"
                          onClick={() => handleViewCustomer(customer)}
                        >
                          <Edit size={16} />
                        </button>
                        <button
                          className="btn-icon"
                          aria-label={customer.is_active ? "Nonaktifkan" : "Aktifkan"}
                          onClick={() => handleToggleActive(customer)}
                        >
                          {customer.is_active ? <UserX size={16} /> : <UserX size={16} />}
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
              Halaman {currentPage} dari {totalPages} ({customers.length} total)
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

      {/* Customer Detail Modal */}
      {showDetailModal && selectedCustomer && (
        <div className="modal-overlay" onClick={() => setShowDetailModal(false)}>
          <div className="modal modal-lg" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Detail Pelanggan: {selectedCustomer.full_name || selectedCustomer.email}</h3>
              <button className="btn-icon" onClick={() => setShowDetailModal(false)} aria-label="Tutup">
                <X size={20} />
              </button>
            </div>
            <div className="modal-body">
              <div className="customer-detail-header">
                <div className="detail-row">
                  <span className="detail-label">Email</span>
                  <span className="detail-value">{selectedCustomer.email}</span>
                </div>
                <div className="detail-row">
                  <span className="detail-label">Telepon</span>
                  <span className="detail-value">{selectedCustomer.phone || "-"}</span>
                </div>
                <div className="detail-row">
                  <span className="detail-label">Role</span>
                  <span className="detail-value">
                    <span className={`role-badge ${selectedCustomer.role === "admin" ? "admin" : "customer"}`}>
                      {selectedCustomer.role}
                    </span>
                  </span>
                </div>
                <div className="detail-row">
                  <span className="detail-label">Status</span>
                  <span className="detail-value">
                    <span className={`status-badge ${selectedCustomer.is_active ? "status-confirmed" : "status-cancelled"}`}>
                      {selectedCustomer.is_active ? "Aktif" : "Tidak Aktif"}
                    </span>
                  </span>
                </div>
                <div className="detail-row">
                  <span className="detail-label">Bergabung</span>
                  <span className="detail-value">{fmtDate(selectedCustomer.created_at)}</span>
                </div>
              </div>

              <div className="detail-section">
                <h4>Riwayat Pesanan ({customerBookings.length})</h4>
                {customerBookings.length === 0 ? (
                  <p className="bk-muted">Belum ada pesanan</p>
                ) : (
                  <div className="bookings-table-container" style={{ maxHeight: 300, overflow: "auto" }}>
                    <table className="admin-table">
                      <thead>
                        <tr>
                          <th>Kode Booking</th>
                          <th>Paket</th>
                          <th>Tanggal</th>
                          <th>Status</th>
                          <th>Pembayaran</th>
                          <th>Total</th>
                        </tr>
                      </thead>
                      <tbody>
                        {customerBookings.map((booking) => (
                          <tr key={booking.id}>
                            <td>{booking.booking_code}</td>
                            <td>{booking.package?.name || "Custom"}</td>
                            <td>{fmtDate(booking.booking_date)}</td>
                            <td>
                              <span className={`status-badge status-${booking.status}`}>
                                {BOOKING_STATUS_LABEL[booking.status] || booking.status}
                              </span>
                            </td>
                            <td>
                              <span className={`status-badge status-${booking.payment_status}`}>
                                {booking.payment_status.replace("_", " ")}
                              </span>
                            </td>
                            <td>{rupiah(booking.total_price)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Edit Customer Modal */}
      {Object.keys(editForm).length > 0 && (
        <div className="modal-overlay" onClick={() => setEditForm({})}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Edit Pelanggan</h3>
              <button className="btn-icon" onClick={() => setEditForm({})} aria-label="Tutup">
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleSaveEdit}>
              <div className="modal-body">
                <div className="form-group">
                  <label htmlFor="full_name">Nama Lengkap</label>
                  <input
                    id="full_name"
                    name="full_name"
                    type="text"
                    value={editForm.full_name}
                    onChange={(e) => setEditForm({ ...editForm, full_name: e.target.value })}
                    className="form-input"
                    disabled={saving}
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="email">Email</label>
                  <input
                    id="email"
                    name="email"
                    type="email"
                    value={editForm.email}
                    onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                    className="form-input"
                    disabled={saving}
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="phone">Telepon</label>
                  <input
                    id="phone"
                    name="phone"
                    type="tel"
                    value={editForm.phone}
                    onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                    className="form-input"
                    disabled={saving}
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="role">Role</label>
                  <select
                    id="role"
                    name="role"
                    value={editForm.role}
                    onChange={(e) => setEditForm({ ...editForm, role: e.target.value })}
                    className="form-input"
                    disabled={saving}
                  >
                    <option value="customer">Pelanggan</option>
                    <option value="admin">Admin</option>
                  </select>
                </div>
                <div className="form-group">
                  <label className="checkbox-wrapper">
                    <input
                      name="is_active"
                      type="checkbox"
                      checked={editForm.is_active}
                      onChange={(e) => setEditForm({ ...editForm, is_active: e.target.checked })}
                      disabled={saving}
                    />
                    <span>Aktif</span>
                  </label>
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn-secondary" onClick={() => setEditForm({})} disabled={saving}>
                  Batal
                </button>
                <button type="submit" className="btn-primary" disabled={saving}>
                  {saving ? "Menyimpan..." : "Simpan"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
