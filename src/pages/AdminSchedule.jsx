import { useState, useEffect } from "react";
import {
  Plus,
  Edit,
  Trash2,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Loader2,
  X,
  Save,
  CalendarDays,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import {
  fetchScheduleSlots,
  createScheduleSlots,
  updateScheduleSlot,
  deleteScheduleSlot,
  fetchAdminBookings,
  rescheduleBooking,
  rupiah,
  fmtDate,
  hhmm,
  subscribeToTables,
} from "../lib/api";

export default function AdminSchedule() {
  const { isCustomer } = useAuth();
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [slots, setSlots] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [showGenerateModal, setShowGenerateModal] = useState(false);
  const [showRescheduleModal, setShowRescheduleModal] = useState(false);
  const [rescheduleBookingData, setRescheduleBookingData] = useState(null);
  const [generateForm, setGenerateForm] = useState({
    from: "",
    to: "",
    open_time: "09:00",
    close_time: "17:00",
    interval_minutes: 60,
  });

  useEffect(() => {
    let timer;
    const loadData = async () => {
      try {
        const start = new Date(currentMonth.getFullYear(), currentMonth.getMonth(), 1);
        const end = new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 0);
        const [slotsRes, bookingsRes] = await Promise.all([
          fetchScheduleSlots({
            date_from: start.toISOString().slice(0, 10),
            date_to: end.toISOString().slice(0, 10),
          }),
          fetchAdminBookings({
            date_from: start.toISOString().slice(0, 10),
            date_to: end.toISOString().slice(0, 10),
          }),
        ]);
        setSlots(slotsRes);
        setBookings(bookingsRes);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };
    void loadData();
    const unsubscribe = subscribeToTables(['schedule_slots', 'bookings'], () => {
      clearTimeout(timer);
      timer = setTimeout(() => { void loadData(); }, 150);
    }, { channelName: 'admin-schedule-operations' });
    return () => { clearTimeout(timer); unsubscribe(); };
  }, [currentMonth]);

  const getDaysInMonth = (date) => {
    const year = date.getFullYear();
    const month = date.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    return { firstDay, daysInMonth };
  };

  const getSlotsForDate = (dateStr) => {
    return slots.filter((s) => s.slot_date === dateStr);
  };

  const getBookingForSlot = (slotId) => {
    return bookings.find((b) => b.slot_id === slotId);
  };

  const handleGenerateSlots = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      await createScheduleSlots(generateForm);
      // Reload
      const start = new Date(currentMonth.getFullYear(), currentMonth.getMonth(), 1);
      const end = new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 0);
      const slotsRes = await fetchScheduleSlots({
        date_from: start.toISOString().slice(0, 10),
        date_to: end.toISOString().slice(0, 10),
      });
      setSlots(slotsRes);
      setShowGenerateModal(false);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleToggleSlot = async (slot) => {
    if (slot.status === "booked") return; // Cannot change booked slots
    const newStatus = slot.status === "closed" ? "available" : "closed";
    try {
      await updateScheduleSlot(slot.id, { status: newStatus });
      setSlots((prev) =>
        prev.map((s) => (s.id === slot.id ? { ...s, status: newStatus } : s))
      );
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDeleteSlot = async (id) => {
    if (!window.confirm("Hapus slot ini?")) return;
    try {
      await deleteScheduleSlot(id);
      setSlots((prev) => prev.filter((s) => s.id !== id));
    } catch (err) {
      setError(err.message);
    }
  };

  const handleOpenReschedule = (booking) => {
    if (booking.status === "completed" || booking.status === "cancelled" || booking.status === "expired") {
      setError("Pesanan tidak dapat dijadwal ulang");
      return;
    }
    setRescheduleBookingData(booking);
    setShowRescheduleModal(true);
  };

  const handleReschedule = async (e) => {
    e.preventDefault();
    if (!rescheduleBookingData) return;
    setSaving(true);
    setError("");
    try {
      await rescheduleBooking(rescheduleBookingData.id, generateForm.from);
      setShowRescheduleModal(false);
      setRescheduleBookingData(null);
      // Reload
      const start = new Date(currentMonth.getFullYear(), currentMonth.getMonth(), 1);
      const end = new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 0);
      const [slotsRes, bookingsRes] = await Promise.all([
        fetchScheduleSlots({
          date_from: start.toISOString().slice(0, 10),
          date_to: end.toISOString().slice(0, 10),
        }),
        fetchAdminBookings({
          date_from: start.toISOString().slice(0, 10),
          date_to: end.toISOString().slice(0, 10),
        }),
      ]);
      setSlots(slotsRes);
      setBookings(bookingsRes);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  if (isCustomer) {
    return <div>Access denied</div>;
  }

  const { firstDay, daysInMonth } = getDaysInMonth(currentMonth);
  const monthName = currentMonth.toLocaleDateString("id-ID", { month: "long", year: "numeric" });

  if (loading) {
    return (
      <div className="loading-screen">
        <Loader2 size={32} className="spinner" />
        <p>Memuat jadwal...</p>
      </div>
    );
  }

  return (
    <div className="admin-schedule">
      <div className="dashboard-section">
        <div className="section-header">
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            <button className="btn-icon" onClick={() => setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1))}>
              <ChevronLeft size={20} />
            </button>
            <h2 style={{ margin: 0 }}>{monthName}</h2>
            <button className="btn-icon" onClick={() => setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1))}>
              <ChevronRight size={20} />
            </button>
            <button className="btn-icon" onClick={() => setCurrentMonth(new Date())} aria-label="Bulan ini">
              <CalendarDays size={20} />
            </button>
          </div>
          <button className="btn-primary" onClick={() => setShowGenerateModal(true)}>
            <Plus size={18} />
            Generate Slot
          </button>
        </div>

        {error && (
          <div className="auth-alert" role="alert">
            <span>{error}</span>
            <button onClick={() => setError("")} aria-label="Tutup">
              <X size={16} />
            </button>
          </div>
        )}

        {/* Calendar Grid */}
        <div className="calendar-grid">
          <div className="calendar-header">
            {["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"].map((d) => (
              <div key={d} className="calendar-day-header">{d}</div>
            ))}
          </div>
          <div className="calendar-body">
            {Array.from({ length: firstDay }).map((_, i) => (
              <div key={"empty-" + i} className="calendar-day empty" />
            ))}
            {Array.from({ length: daysInMonth }).map((_, i) => {
              const day = i + 1;
              const dateStr = `${currentMonth.getFullYear()}-${String(currentMonth.getMonth() + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
              const daySlots = getSlotsForDate(dateStr);
              const today = new Date();
              const isToday = dateStr === today.toISOString().slice(0, 10);

              return (
                <div key={day} className={`calendar-day ${isToday ? "today" : ""}`}>
                  <div className="calendar-day-number">{day}</div>
                  <div className="calendar-slots">
                    {daySlots.map((slot) => {
                      const booking = getBookingForSlot(slot.id);
                      const isBooked = slot.status === "booked";
                      const isClosed = slot.status === "closed";
                      const isHeld = slot.status === "held";

                      let slotClass = "slot-chip";
                      if (isBooked) slotClass += " booked";
                      else if (isClosed) slotClass += " closed";
                      else if (isHeld) slotClass += " held";
                      else slotClass += " available";

                      return (
                        <div key={slot.id} className={slotClass} title={booking ? `${booking.customer_name} - ${booking.package?.name}` : ""}>
                          <span>{hhmm(slot.start_time)} - {hhmm(slot.end_time)}</span>
                          {booking && <span className="slot-booking">{booking.booking_code}</span>}
                          {!isBooked && !isClosed && (
                            <button
                              className="slot-action"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleToggleSlot(slot);
                              }}
                              aria-label={isClosed ? "Buka slot" : "Tutup slot"}
                            >
                              {isClosed ? <Calendar size={10} /> : <X size={10} />}
                            </button>
                          )}
                          {isBooked && booking && (
                            <button
                              className="slot-action reschedule"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleOpenReschedule(booking);
                              }}
                              aria-label="Jadwal ulang"
                            >
                              <Edit size={10} />
                            </button>
                          )}
                          {!isBooked && !isClosed && (
                            <button
                              className="slot-action delete"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDeleteSlot(slot.id);
                              }}
                              aria-label="Hapus slot"
                            >
                              <Trash2 size={10} />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Legend */}
        <div className="calendar-legend">
          <div className="legend-item available"><span></span>Tersedia</div>
          <div className="legend-item held"><span></span>Di-tahan</div>
          <div className="legend-item booked"><span></span>Terisi</div>
          <div className="legend-item closed"><span></span>Ditutup</div>
        </div>
      </div>

      {/* Generate Slots Modal */}
      {showGenerateModal && (
        <div className="modal-overlay" onClick={() => setShowGenerateModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Generate Slot Jadwal</h3>
              <button className="btn-icon" onClick={() => setShowGenerateModal(false)} aria-label="Tutup">
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleGenerateSlots}>
              <div className="modal-body">
                <div className="form-row">
                  <div className="form-group">
                    <label htmlFor="from">Dari Tanggal *</label>
                    <input
                      id="from"
                      name="from"
                      type="date"
                      value={generateForm.from}
                      onChange={(e) => setGenerateForm({ ...generateForm, from: e.target.value })}
                      className="form-input"
                      required
                      disabled={saving}
                    />
                  </div>
                  <div className="form-group">
                    <label htmlFor="to">Sampai Tanggal *</label>
                    <input
                      id="to"
                      name="to"
                      type="date"
                      value={generateForm.to}
                      onChange={(e) => setGenerateForm({ ...generateForm, to: e.target.value })}
                      className="form-input"
                      required
                      disabled={saving}
                    />
                  </div>
                </div>
                <div className="form-row">
                  <div className="form-group">
                    <label htmlFor="open_time">Jam Buka *</label>
                    <input
                      id="open_time"
                      name="open_time"
                      type="time"
                      value={generateForm.open_time}
                      onChange={(e) => setGenerateForm({ ...generateForm, open_time: e.target.value })}
                      className="form-input"
                      required
                      disabled={saving}
                    />
                  </div>
                  <div className="form-group">
                    <label htmlFor="close_time">Jam Tutup *</label>
                    <input
                      id="close_time"
                      name="close_time"
                      type="time"
                      value={generateForm.close_time}
                      onChange={(e) => setGenerateForm({ ...generateForm, close_time: e.target.value })}
                      className="form-input"
                      required
                      disabled={saving}
                    />
                  </div>
                </div>
                <div className="form-group">
                  <label htmlFor="interval_minutes">Interval (menit) *</label>
                  <select
                    id="interval_minutes"
                    name="interval_minutes"
                    value={generateForm.interval_minutes}
                    onChange={(e) => setGenerateForm({ ...generateForm, interval_minutes: Number(e.target.value) })}
                    className="form-input"
                    disabled={saving}
                  >
                    <option value={30}>30 menit</option>
                    <option value={60}>60 menit</option>
                    <option value={90}>90 menit</option>
                    <option value={120}>120 menit</option>
                  </select>
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn-secondary" onClick={() => setShowGenerateModal(false)} disabled={saving}>
                  Batal
                </button>
                <button type="submit" className="btn-primary" disabled={saving}>
                  {saving ? (
                    <>
                      <Loader2 size={18} className="spinner" />
                      Membuat...
                    </>
                  ) : (
                    <>
                      <Save size={18} />
                      Generate
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reschedule Modal */}
      {showRescheduleModal && rescheduleBookingData && (
        <div className="modal-overlay" onClick={() => { setShowRescheduleModal(false); setRescheduleBookingData(null); }}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Jadwal Ulang Pesanan</h3>
              <button className="btn-icon" onClick={() => { setShowRescheduleModal(false); setRescheduleBookingData(null); }} aria-label="Tutup">
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleReschedule}>
              <div className="modal-body">
                <div className="form-group">
                  <label>Pesanan</label>
                  <p>{rescheduleBookingData.booking_code} - {rescheduleBookingData.customer_name} - {rescheduleBookingData.package?.name}</p>
                </div>
                <div className="form-group">
                  <label>Jadwal Saat Ini</label>
                  <p>{fmtDate(rescheduleBookingData.booking_date)}, {hhmm(rescheduleBookingData.start_time)}</p>
                </div>
                <div className="form-group">
                  <label htmlFor="new_slot">Pilih Slot Baru *</label>
                  <select
                    id="new_slot"
                    name="from"
                    value={generateForm.from}
                    onChange={(e) => setGenerateForm({ ...generateForm, from: e.target.value })}
                    className="form-input"
                    required
                    disabled={saving}
                  >
                    <option value="">Pilih slot</option>
                    {slots
                      .filter((s) => s.status === "available")
                      .map((slot) => (
                        <option key={slot.id} value={slot.id}>
                          {fmtDate(slot.slot_date)} - {hhmm(slot.start_time)} - {hhmm(slot.end_time)}
                        </option>
                      ))}
                  </select>
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn-secondary" onClick={() => { setShowRescheduleModal(false); setRescheduleBookingData(null); }} disabled={saving}>
                  Batal
                </button>
                <button type="submit" className="btn-primary" disabled={saving}>
                  {saving ? (
                    <>
                      <Loader2 size={18} className="spinner" />
                      Memproses...
                    </>
                  ) : (
                    <>
                      <Save size={18} />
                      Jadwal Ulang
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
