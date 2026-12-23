import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import {
  Plus,
  Edit,
  Trash2,
  Image,
  Loader2,
  X,
  Check,
  ChevronLeft,
  Save,
  Upload,
} from "lucide-react";
import { servicePhoto, packagePhoto } from "../lib/landingPhotos";
import { useAuth } from "../context/AuthContext";
import {
  fetchAllServices,
  createService,
  updateService,
  deleteService,
  fetchPackagesWithCategory,
  createPackage,
  updatePackage,
  deletePackage,
  rupiah,
  durationLabel,
  uploadPortfolioImage,
  uploadPackagePhoto,
  subscribeToTables,
} from "../lib/api";

export default function AdminServices() {
  const { isCustomer } = useAuth();
  const [activeTab, setActiveTab] = useState("services");
  const [services, setServices] = useState([]);
  const [packages, setPackages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [formData, setFormData] = useState({
    name: "",
    description: "",
    price: "",
    original_price: "",
    duration_minutes: "",
    facilities: "",
    service_id: "",
    sample_photo_url: "",
    is_active: true,
  });

  useEffect(() => {
    const loadData = async () => {
      try {
        const [svc, pkg] = await Promise.all([
          fetchAllServices(),
          fetchPackagesWithCategory(),
        ]);
        setServices(svc);
        setPackages(pkg);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };
    void loadData();
    const unsubscribe = subscribeToTables(
      ['services', 'service_packages'],
      () => { void loadData(); },
      { channelName: 'admin-services-catalog' },
    );
    return unsubscribe;
  }, []);

  const handleOpenModal = (item = null) => {
    if (item) {
      setEditingItem(item);
      setFormData({
        name: item.name || "",
        description: item.description || "",
        price: item.price || "",
        original_price: item.original_price || "",
        duration_minutes: item.duration_minutes || "",
        facilities: item.facilities || "",
        service_id: item.service_id || "",
        sample_photo_url: item.sample_photo_url || item.image_url || "",
        is_active: item.is_active !== false,
      });
    } else {
      setEditingItem(null);
      setFormData({
        name: "",
        description: "",
        price: "",
        original_price: "",
        duration_minutes: "",
        facilities: "",
        service_id: "",
        sample_photo_url: "",
        is_active: true,
      });
    }
    setShowModal(true);
    setError("");
  };

  const handleCloseModal = () => {
    setShowModal(false);
    setEditingItem(null);
  };

  const handleChange = (e) => {
    const { name, value, type } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? e.target.checked : value,
    }));
  };

  const handlePhotoUpload = async (e) => {
    const input = e.target;
    const file = input.files?.[0];
    if (!file) return;

    setSaving(true);
    setError("");
    try {
      const sample_photo_url = activeTab === "services" ? await uploadPortfolioImage(file) : await uploadPackagePhoto(file);
      setFormData((prev) => ({ ...prev, sample_photo_url }));
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
      input.value = "";
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      if (activeTab === "services") {
        const serviceData = {
          name: formData.name,
          description: formData.description,
          sample_photo_url: formData.sample_photo_url || null,
          is_active: formData.is_active,
        };
        if (editingItem) {
          await updateService(editingItem.id, serviceData);
        } else {
          await createService(serviceData);
        }
        const svc = await fetchAllServices();
        setServices(svc);
      } else {
        const packageData = {
          name: formData.name,
          description: formData.description,
          service_id: formData.service_id || null,
          price: Number(formData.price),
          original_price: formData.original_price ? Number(formData.original_price) : null,
          duration_minutes: formData.duration_minutes ? Number(formData.duration_minutes) : null,
          facilities: formData.facilities,
          image_url: formData.sample_photo_url || null,
          is_active: formData.is_active,
        };
        if (editingItem) {
          await updatePackage(editingItem.id, packageData);
        } else {
          await createPackage(packageData);
        }
        const pkg = await fetchPackagesWithCategory();
        setPackages(pkg);
      }
      handleCloseModal();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Hapus item ini?")) return;
    try {
      if (activeTab === "services") {
        await deleteService(id);
        setServices((prev) => prev.filter((s) => s.id !== id));
      } else {
        await deletePackage(id);
        setPackages((prev) => prev.filter((p) => p.id !== id));
      }
    } catch (err) {
      setError(err.message);
    }
  };

  if (isCustomer) {
    return <Link to="/dashboard" replace />;
  }

  const items = activeTab === "services" ? services : packages;
  const isServiceTab = activeTab === "services";

  if (loading) {
    return (
      <div className="loading-screen">
        <Loader2 size={32} className="spinner" />
        <p>Memuat data...</p>
      </div>
    );
  }

  return (
    <div className="admin-services">
      <div className="adm-tabs" style={{ marginBottom: 16 }}>
        <button className={isServiceTab ? "on" : ""} onClick={() => setActiveTab("services")}>
          Kategori ({services.length})
        </button>
        <button className={!isServiceTab ? "on" : ""} onClick={() => setActiveTab("packages")}>
          Paket ({packages.length})
        </button>
      </div>
      <div className="dashboard-section">
        <div className="section-header">
          <h2>{isServiceTab ? "Kategori Layanan" : "Paket Layanan"}</h2>
          <button className="btn-primary" onClick={() => handleOpenModal()}>
            <Plus size={18} />
            Tambah {isServiceTab ? "Kategori" : "Paket"}
          </button>
        </div>

        {error && !showModal && (
          <div className="auth-alert" role="alert">
            <span>{error}</span>
            <button onClick={() => setError("")} aria-label="Tutup">
              <X size={16} />
            </button>
          </div>
        )}

        <div className="table-toolbar">
          <div className="search-box">
            <input
              type="search"
              placeholder="Cari..."
              className="form-input"
            />
          </div>
        </div>

        <div className="bookings-table-container">
          <table className="admin-table">
            <thead>
              <tr>
                {isServiceTab ? (
                  <>
                    <th>Nama Kategori</th>
                    <th>Deskripsi</th>
                    <th>Status</th>
                    <th>Aksi</th>
                  </>
                ) : (
                  <>
                    <th>Nama Paket</th>
                    <th>Kategori</th>
                    <th>Harga</th>
                    <th>Durasi</th>
                    <th>Fasilitas</th>
                    <th>Status</th>
                    <th>Aksi</th>
                  </>
                )}
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id}>
                  {isServiceTab ? (
                    <>
                      <td>
                        <span className="customer-name" style={{ display: "inline-flex", alignItems: "center", gap: 10 }}>
                          <img src={servicePhoto(item)} alt="" style={{ width: 44, height: 44, objectFit: "cover", borderRadius: 6 }} />
                          {item.name}
                        </span>
                      </td>
                      <td>
                        <span className="customer-email">{item.description || "-"}</span>
                      </td>
                      <td>
                        <span
                          className={`status-badge ${
                            item.is_active ? "status-confirmed" : "status-cancelled"
                          }`}
                        >
                          {item.is_active ? "Aktif" : "Tidak Aktif"}
                        </span>
                      </td>
                      <td>
                        <div className="action-buttons">
                          <button
                            className="btn-icon"
                            aria-label="Edit"
                            onClick={() => handleOpenModal(item)}
                          >
                            <Edit size={16} />
                          </button>
                          <button
                            className="btn-icon"
                            aria-label="Hapus"
                            onClick={() => handleDelete(item.id)}
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </td>
                    </>
                  ) : (
                    <>
                      <td>
                        <span className="customer-name" style={{ display: "inline-flex", alignItems: "center", gap: 10 }}>
                          <img src={packagePhoto(item)} alt="" style={{ width: 44, height: 44, objectFit: "cover", borderRadius: 6 }} />
                          {item.name}
                        </span>
                      </td>
                      <td>
                        <span className="customer-email">
                          {item.service?.name || "Tanpa Kategori"}
                        </span>
                      </td>
                      <td>{rupiah(item.price)}</td>
                      <td>
                        {item.duration_minutes
                          ? durationLabel(item.duration_minutes)
                          : "-"}
                      </td>
                      <td>
                        <span className="customer-email">
                          {item.facilities || "-"}
                        </span>
                      </td>
                      <td>
                        <span
                          className={`status-badge ${
                            item.is_active ? "status-confirmed" : "status-cancelled"
                          }`}
                        >
                          {item.is_active ? "Aktif" : "Tidak Aktif"}
                        </span>
                      </td>
                      <td>
                        <div className="action-buttons">
                          <button
                            className="btn-icon"
                            aria-label="Edit"
                            onClick={() => handleOpenModal(item)}
                          >
                            <Edit size={16} />
                          </button>
                          <button
                            className="btn-icon"
                            aria-label="Hapus"
                            onClick={() => handleDelete(item.id)}
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </td>
                    </>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
          {items.length === 0 && (
            <div className="empty-state">
              <Image size={48} />
              <h3>Belum ada {isServiceTab ? "kategori" : "paket"}</h3>
              <p>
                Tambah {isServiceTab ? "kategori layanan" : "paket layanan"} pertama
              </p>
              <button
                className="btn-primary"
                onClick={handleOpenModal}
                style={{ marginTop: 16 }}
              >
                <Plus size={18} />
                Tambah
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Modal */}
      {showModal && (
        <div className="modal-overlay" onClick={handleCloseModal}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>{editingItem ? "Edit" : "Tambah"} {isServiceTab ? "Kategori" : "Paket"}</h3>
              <button className="btn-icon" onClick={handleCloseModal} aria-label="Tutup">
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleSubmit}>
              <div className="modal-body">
                {error && (
                  <div className="auth-alert" role="alert">
                    <span>{error}</span>
                  </div>
                )}
                <div className="form-group">
                  <label htmlFor="name">Nama {isServiceTab ? "Kategori" : "Paket"} *</label>
                  <input
                    id="name"
                    name="name"
                    type="text"
                    value={formData.name}
                    onChange={handleChange}
                    placeholder={isServiceTab ? "Contoh: Foto Wisuda" : "Contoh: Basic"}
                    required
                    className="form-input"
                    disabled={saving}
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="description">Deskripsi</label>
                  <textarea
                    id="description"
                    name="description"
                    value={formData.description}
                    onChange={handleChange}
                    placeholder="Deskripsi singkat..."
                    rows={3}
                    className="form-input"
                    disabled={saving}
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="sample_photo_file">
                    {isServiceTab ? "Unggah foto layanan" : "Unggah foto paket (tampil di kartu paket beranda)"} (JPG/PNG/WebP, maks 5 MB)
                  </label>
                  <input
                    id="sample_photo_file"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handlePhotoUpload}
                    className="form-input"
                    disabled={saving}
                  />
                  {!formData.sample_photo_url && editingItem && (
                    <figure style={{ margin: "10px 0 0" }}>
                      <img
                        src={isServiceTab ? servicePhoto({ name: formData.name }) : packagePhoto({ name: formData.name }, 0, editingItem.service?.name)}
                        alt="Foto bawaan yang sedang tampil di situs"
                        style={{ width: "100%", maxHeight: 220, objectFit: "cover", borderRadius: 8 }}
                      />
                      <figcaption><small>Foto bawaan yang sedang tampil di situs. Pilih file untuk menggantinya.</small></figcaption>
                    </figure>
                  )}
                  {formData.sample_photo_url && (
                    <>
                      <img
                        src={formData.sample_photo_url}
                        alt={isServiceTab ? "Pratinjau foto layanan" : "Pratinjau foto paket"}
                        style={{ width: "100%", maxHeight: 220, objectFit: "cover", borderRadius: 8 }}
                      />
                      <button
                        type="button"
                        className="btn-secondary"
                        style={{ marginTop: 8 }}
                        onClick={() => setFormData((prev) => ({ ...prev, sample_photo_url: "" }))}
                        disabled={saving}
                      >
                        Hapus foto
                      </button>
                    </>
                  )}
                </div>

                <div className="form-group">
                  <label htmlFor="sample_photo_url">Atau URL foto</label>
                  <input
                    id="sample_photo_url"
                    name="sample_photo_url"
                    type="text"
                    value={formData.sample_photo_url}
                    onChange={handleChange}
                    placeholder="https://… atau /landing/pkg-01.jpg"
                    className="form-input"
                    disabled={saving}
                  />
                </div>

                {!isServiceTab && (
                  <>
                    <div className="form-group">
                      <label htmlFor="service_id">Kategori Layanan *</label>
                      <select
                        id="service_id"
                        name="service_id"
                        value={formData.service_id}
                        onChange={handleChange}
                        className="form-input"
                        required
                        disabled={saving}
                      >
                        <option value="">Pilih kategori</option>
                        {services.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="form-row">
                      <div className="form-group">
                        <label htmlFor="price">Harga (promo) *</label>
                        <input
                          id="price"
                          name="price"
                          type="number"
                          value={formData.price}
                          onChange={handleChange}
                          placeholder="Contoh: 350000"
                          required
                          className="form-input"
                          disabled={saving}
                          min="0"
                          step="1000"
                        />
                      </div>

                      <div className="form-group">
                        <label htmlFor="original_price">Harga normal (dicoret)</label>
                        <input
                          id="original_price"
                          name="original_price"
                          type="number"
                          value={formData.original_price}
                          onChange={handleChange}
                          placeholder="Kosongkan bila tidak promo"
                          className="form-input"
                          disabled={saving}
                          min="0"
                          step="1000"
                        />
                      </div>

                      <div className="form-group">
                        <label htmlFor="duration_minutes">Durasi (menit)</label>
                        <input
                          id="duration_minutes"
                          name="duration_minutes"
                          type="number"
                          value={formData.duration_minutes}
                          onChange={handleChange}
                          placeholder="Contoh: 120"
                          className="form-input"
                          disabled={saving}
                          min="0"
                        />
                      </div>
                    </div>

                    <div className="form-group">
                      <label htmlFor="facilities">Fasilitas</label>
                      <textarea
                        id="facilities"
                        name="facilities"
                        value={formData.facilities}
                        onChange={handleChange}
                        placeholder="Contoh: 1 photographer, 50 foto edit, Album fisik, dll"
                        rows={2}
                        className="form-input"
                        disabled={saving}
                      />
                    </div>

                  </>
                )}

                <div className="form-group">
                  <label className="checkbox-wrapper">
                    <input
                      name="is_active"
                      type="checkbox"
                      checked={formData.is_active}
                      onChange={handleChange}
                      disabled={saving}
                    />
                    <span>Aktif</span>
                  </label>
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn-secondary" onClick={handleCloseModal} disabled={saving}>
                  Batal
                </button>
                <button type="submit" className="btn-primary" disabled={saving}>
                  {saving ? (
                    <>
                      <Loader2 size={18} className="spinner" />
                      Menyimpan...
                    </>
                  ) : (
                    <>
                      <Save size={18} />
                      Simpan
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
