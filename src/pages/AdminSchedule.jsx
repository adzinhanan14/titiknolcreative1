import { useState, useEffect, useMemo } from "react";
import {
  Plus,
  Trash2,
  ChevronLeft,
  ChevronRight,
  Loader2,
  X,
  Save,
  CalendarDays,
  Lock,
  Unlock,
  CalendarClock,
  MessageCircle,
  MapPin,
  Users,
  Package,
  Clock,
  AlertTriangle,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useSettings } from "../lib/useSettings";
import StartTime from "../components/StartTime";
import CrewPicker from "../components/CrewPicker";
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
  waLink,
  STATUS_LABEL,
  startOptions,
  fitStart,
  sessionTime,
  subscribeToTables,
  saveSettings,
  slotCapacity,
  needsCrew,
} from "../lib/api";

// Tanggal lokal (WIB) sebagai YYYY-MM-DD; toISOString() memakai UTC dan menggeser tanggal.
const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const monthRange = (m) => ({
  date_from: ymd(new Date(m.getFullYear(), m.getMonth(), 1)),
  date_to: ymd(new Date(m.getFullYear(), m.getMonth() + 1, 0)),
});
const ACTIVE_BOOKING = ["pending", "confirmed", "paid", "completed"];
const WEEKDAYS = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
const SLOT_STATUS = {
  available: "Tersedia",
  held: "Penuh, ada yang belum bayar",
  booked: "Penuh",
  closed: "Ditutup",
};
const SLOT_HINT = {
  available: "Masih ada tim, bisa dipesan pelanggan",
  held: "Semua tim terpakai, sebagian menunggu pembayaran",
  booked: "Semua tim terpakai",
  closed: "Ditutup oleh admin",
};
// "Sisa 3 tim" lebih jelas daripada "1/4", yang mudah terbaca seperti "penuh".
const teamLabel = (slot, used, capacity) => {
  if (slot.status === "closed") return used ? `Ditutup · ${used} pesanan` : SLOT_STATUS.closed;
  if (slot.status !== "available") return "Penuh";
  return used ? `Sisa ${Math.max(0, capacity - used)} tim` : "Kosong";
};
const PAY_LABEL = { unpaid: "Belum bayar", partial: "DP dibayar", paid: "Lunas", refunded: "Direfund" };

export default function AdminSchedule() {
  const { isCustomer } = useAuth();
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [slots, setSlots] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [selectedDate, setSelectedDate] = useState(null);
  const [showGenerateModal, setShowGenerateModal] = useState(false);
  const [showRescheduleModal, setShowRescheduleModal] = useState(false);
  const [rescheduleBookingData, setRescheduleBookingData] = useState(null);
  const [newSlotId, setNewSlotId] = useState("");
  const [newTime, setNewTime] = useState("");
  const settings = useSettings();
  const [capacityDraft, setCapacityDraft] = useState(null); // nilai yang baru disimpan, sebelum pengaturan termuat ulang
  const capacity = slotCapacity({ slot_capacity: capacityDraft ?? settings.slot_capacity });
  const [generateForm, setGenerateForm] = useState({
    from: "",
    to: "",
    open_time: "08:00",
    close_time: "20:00",
    interval_minutes: 120,
  });

  const today = ymd(new Date());

  useEffect(() => {
    let timer;
    const loadData = async () => {
      try {
        const range = monthRange(currentMonth);
        const [slotsRes, bookingsRes] = await Promise.all([
          fetchScheduleSlots(range),
          fetchAdminBookings(range),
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
    const unsubscribe = subscribeToTables(['schedule_slots', 'bookings', 'booking_crew'], () => {
      clearTimeout(timer);
      timer = setTimeout(() => { void loadData(); }, 150);
    }, { channelName: 'admin-schedule-operations' });
    return () => { clearTimeout(timer); unsubscribe(); };
  }, [currentMonth]);

  const reload = async () => {
    const range = monthRange(currentMonth);
    const [slotsRes, bookingsRes] = await Promise.all([
      fetchScheduleSlots(range),
      fetchAdminBookings(range),
    ]);
    setSlots(slotsRes);
    setBookings(bookingsRes);
  };

  const slotsByDate = useMemo(() => {
    const map = {};
    for (const s of slots) (map[s.slot_date] ||= []).push(s);
    return map;
  }, [slots]);

  // Satu slot bisa berisi beberapa pesanan (tim berbeda, tempat berbeda).
  const bookingsBySlot = useMemo(() => {
    const map = {};
    for (const b of bookings) if (b.slot_id && ACTIVE_BOOKING.includes(b.status)) {
      for (const id of b.slot_ids?.length ? b.slot_ids : [b.slot_id]) (map[id] ||= []).push(b); // paket panjang memakai beberapa slot
    }
    return map;
  }, [bookings]);

  const stats = useMemo(() => {
    const c = { total: slots.length, available: 0, held: 0, booked: 0, closed: 0 };
    for (const s of slots) if (c[s.status] !== undefined) c[s.status] += 1;
    const open = c.total - c.closed;
    c.places = open * capacity;
    c.used = slots.reduce((n, s) => n + (s.status === "closed" ? 0 : bookingsBySlot[s.id]?.length || 0), 0);
    c.fill = c.places ? Math.round((c.used / c.places) * 100) : 0;
    c.revenue = bookings
      .filter((b) => ["confirmed", "paid", "completed"].includes(b.status))
      .reduce((sum, b) => sum + Number(b.total_price || 0), 0);
    return c;
  }, [slots, bookings, bookingsBySlot, capacity]);

  const countByStatus = (list) => {
    const c = { available: 0, held: 0, booked: 0, closed: 0 };
    for (const s of list) if (c[s.status] !== undefined) c[s.status] += 1;
    return c;
  };

  const handleGenerateSlots = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const created = await createScheduleSlots(generateForm);
      await reload();
      setShowGenerateModal(false);
      setNotice(created ? `${created} slot baru dibuat.` : "Tidak ada slot baru (semua sudah ada).");
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const setSlotStatus = async (slot, status) => {
    const saved = await updateScheduleSlot(slot.id, { status }); // status akhir dihitung server (bisa langsung "penuh")
    setSlots((prev) => prev.map((s) => (s.id === slot.id ? { ...s, ...saved } : s)));
  };

  const handleToggleSlot = async (slot) => {
    setError("");
    try {
      await setSlotStatus(slot, slot.status === "closed" ? "available" : "closed");
    } catch (err) {
      setError(err.message);
    }
  };

  const handleCapacity = async (value) => {
    setSaving(true);
    setError("");
    try {
      await saveSettings({ slot_capacity: value });
      setCapacityDraft(value);
      await reload();
      setNotice(`Kapasitas diubah: ${value} pesanan per jam. Berlaku untuk semua jadwal mendatang.`);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleBulk = async (list, to) => {
    const targets = list.filter((s) => (s.status === "closed") !== (to === "closed"));
    if (!targets.length) return;
    setSaving(true);
    setError("");
    try {
      for (const s of targets) await setSlotStatus(s, to);
      setNotice(`${targets.length} slot ${to === "closed" ? "ditutup" : "dibuka"}.`);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteSlot = async (slot) => {
    if (!window.confirm(`Hapus slot ${hhmm(slot.start_time)}–${hhmm(slot.end_time)}? Slot yang dihapus tidak bisa dikembalikan.`)) return;
    setError("");
    try {
      await deleteScheduleSlot(slot.id);
      setSlots((prev) => prev.filter((s) => s.id !== slot.id));
    } catch (err) {
      setError(err.message);
    }
  };

  const handleOpenReschedule = (booking) => {
    if (["completed", "cancelled", "expired"].includes(booking.status)) {
      setError("Pesanan tidak dapat dijadwal ulang");
      return;
    }
    setNewSlotId("");
    setRescheduleBookingData(booking);
    setShowRescheduleModal(true);
  };

  const closeReschedule = () => {
    setShowRescheduleModal(false);
    setRescheduleBookingData(null);
  };

  const openSlots = slots.filter((s) => s.status === "available" && s.slot_date >= today);
  const newDate = openSlots.find((s) => s.id === newSlotId)?.slot_date;
  const newMinutes = rescheduleBookingData?.package?.duration_minutes;
  const newFit = fitStart(openSlots, newDate, newTime, newMinutes);

  const handleReschedule = async (e) => {
    e.preventDefault();
    if (!rescheduleBookingData) return;
    setSaving(true);
    setError("");
    try {
      await rescheduleBooking(rescheduleBookingData.id, newFit.id, newTime);
      closeReschedule();
      setNotice("Jadwal pesanan berhasil dipindah.");
      await reload();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  if (isCustomer) {
    return <div>Akses ditolak</div>;
  }

  if (loading) {
    return (
      <div className="loading-screen">
        <Loader2 size={32} className="spinner" />
        <p>Memuat jadwal...</p>
      </div>
    );
  }

  const year = currentMonth.getFullYear();
  const month = currentMonth.getMonth();
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const monthName = currentMonth.toLocaleDateString("id-ID", { month: "long", year: "numeric" });
  const shiftMonth = (n) => { setCurrentMonth(new Date(year, month + n, 1)); setSelectedDate(null); };

  const daySlots = selectedDate ? slotsByDate[selectedDate] || [] : [];
  const dayCount = countByStatus(daySlots);
  const dayIsPast = selectedDate && selectedDate < today;

  const statCards = [
    ["total", "Total slot", stats.total, `${monthName}`],
    ["available", "Tersedia", stats.available, SLOT_HINT.available],
    ["booked", "Penuh", stats.booked + stats.held, SLOT_HINT.booked],
    ["closed", "Ditutup", stats.closed, SLOT_HINT.closed],
    ["fill", "Keterisian", `${stats.fill}%`, `${stats.used} dari ${stats.places} tempat · ${rupiah(stats.revenue)}`],
  ];

  return (
    <div className="admin-schedule">
      <div className="dashboard-section">
        <div className="section-header sch-head">
          <div>
            <div className="sch-nav">
              <button className="btn-icon" onClick={() => shiftMonth(-1)} aria-label="Bulan sebelumnya">
                <ChevronLeft size={20} />
              </button>
              <h2>{monthName}</h2>
              <button className="btn-icon" onClick={() => shiftMonth(1)} aria-label="Bulan berikutnya">
                <ChevronRight size={20} />
              </button>
              <button className="btn-secondary small" onClick={() => { setCurrentMonth(new Date()); setSelectedDate(today); }}>
                <CalendarDays size={16} /> Hari ini
              </button>
            </div>
            <p className="sch-sub">Klik tanggal untuk melihat detail slot dan pesanan.</p>
          </div>
          <div className="sch-tools">
            <label className="sch-cap">
              <Users size={16} /> Kapasitas per jam
              <select className="adm-input" value={capacity} onChange={(e) => handleCapacity(e.target.value)} disabled={saving}>
                {Array.from({ length: 10 }, (_, i) => <option key={i + 1} value={i + 1}>{i + 1} tim</option>)}
              </select>
            </label>
            <button className="btn-primary" onClick={() => setShowGenerateModal(true)}>
              <Plus size={18} />
              Generate Slot
            </button>
          </div>
        </div>

        {notice && (
          <div className="auth-alert success" role="status">
            <span>{notice}</span>
            <button onClick={() => setNotice("")} aria-label="Tutup">
              <X size={16} />
            </button>
          </div>
        )}

        {error && (
          <div className="auth-alert" role="alert">
            <span>{error}</span>
            <button onClick={() => setError("")} aria-label="Tutup">
              <X size={16} />
            </button>
          </div>
        )}

        {/* Ringkasan bulan */}
        <div className="sch-stats">
          {statCards.map(([key, label, value, hint]) => (
            <div key={key} className={`sch-stat ${key}`}>
              <span className="sch-stat-label"><i />{label}</span>
              <b>{value}</b>
              <small>{hint}</small>
              {key === "fill" && (
                <div className="sch-bar"><span style={{ width: `${stats.fill}%` }} /></div>
              )}
            </div>
          ))}
        </div>

        {stats.total === 0 && (
          <div className="sch-empty">
            <CalendarClock size={28} />
            <p>Belum ada slot di {monthName}.</p>
            <button className="btn-primary" onClick={() => setShowGenerateModal(true)}>
              <Plus size={16} /> Buat slot bulan ini
            </button>
          </div>
        )}

        {/* Kalender */}
        <div className="calendar-grid">
          <div className="calendar-header">
            {WEEKDAYS.map((d, i) => (
              <div key={d} className={`calendar-day-header ${i === 0 ? "sun" : ""}`}>{d}</div>
            ))}
          </div>
          <div className="calendar-body">
            {Array.from({ length: firstDay }).map((_, i) => (
              <div key={"empty-" + i} className="calendar-day empty" />
            ))}
            {Array.from({ length: daysInMonth }).map((_, i) => {
              const day = i + 1;
              const dateStr = `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
              const list = slotsByDate[dateStr] || [];
              const c = countByStatus(list);
              const cls = [
                "calendar-day",
                dateStr === today && "today",
                dateStr < today && "past",
                dateStr === selectedDate && "selected",
                !list.length && "no-slots",
              ].filter(Boolean).join(" ");

              return (
                <button key={day} type="button" className={cls} onClick={() => setSelectedDate(dateStr)}>
                  <div className="calendar-day-top">
                    <span className="calendar-day-number">{day}</span>
                    <span className="sch-wd">{WEEKDAYS[(firstDay + i) % 7]}</span>
                    {dateStr === today && <span className="sch-today">Hari ini</span>}
                    {list.length > 0 && (
                      <span className="sch-free" title={`${c.available} dari ${list.length} slot masih bisa dipesan`}>
                        {c.available ? `${c.available} buka` : c.closed === list.length ? "Ditutup" : "Penuh"}
                      </span>
                    )}
                  </div>

                  {list.length > 0 ? (
                    <>
                      <div className="sch-seg" aria-hidden="true">
                        {list.map((s) => <span key={s.id} className={s.status} />)}
                      </div>
                      <ul className="calendar-slots">
                        {list.map((slot) => {
                          const list = bookingsBySlot[slot.id] || [];
                          return (
                            <li key={slot.id} className={`slot-chip ${slot.status}`}>
                              <span className="slot-time">{hhmm(slot.start_time)}</span>
                              <span className="slot-label">
                                {teamLabel(slot, list.length, capacity)}
                              </span>
                              {list.some(needsCrew) && <span className="slot-warn" title="Ada pesanan yang belum punya tim"><AlertTriangle size={11} aria-label="Ada pesanan yang belum punya tim" /></span>}
                            </li>
                          );
                        })}
                      </ul>
                    </>
                  ) : (
                    <span className="sch-none">Tidak ada slot</span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        <div className="calendar-legend">
          {Object.entries(SLOT_STATUS).map(([k, v]) => (
            <div key={k} className={`legend-item ${k}`}><span></span>{v} — {SLOT_HINT[k].toLowerCase()}</div>
          ))}
        </div>
      </div>

      {/* Panel detail hari */}
      {selectedDate && (
        <div className="adm-modal" role="dialog" aria-label={`Jadwal ${fmtDate(selectedDate)}`} onClick={() => setSelectedDate(null)}>
          <div className="adm-panel sch-panel" onClick={(e) => e.stopPropagation()}>
            <button className="adm-x" onClick={() => setSelectedDate(null)} aria-label="Tutup"><X size={18} /></button>
            <p className="sch-panel-kicker">{dayIsPast ? "Tanggal sudah lewat" : selectedDate === today ? "Hari ini" : "Jadwal"}</p>
            <h2>{new Date(selectedDate + "T00:00:00").toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</h2>

            <div className="sch-panel-stats">
              {Object.entries(SLOT_STATUS).map(([k, v]) => (
                <span key={k} className={`sch-pill ${k}`}><i />{dayCount[k]} {v.toLowerCase()}</span>
              ))}
            </div>

            {daySlots.length > 0 && !dayIsPast && (
              <div className="adm-actions">
                <button className="btn-secondary small" disabled={saving || dayCount.closed === daySlots.length} onClick={() => handleBulk(daySlots, "closed")}>
                  <Lock size={14} /> Tutup hari ini untuk pesanan baru
                </button>
                <button className="btn-secondary small" disabled={saving || !dayCount.closed} onClick={() => handleBulk(daySlots, "available")}>
                  <Unlock size={14} /> Buka semua slot tutup
                </button>
              </div>
            )}

            {daySlots.length === 0 ? (
              <div className="sch-empty small">
                <CalendarClock size={24} />
                <p>Belum ada slot di tanggal ini.</p>
                {!dayIsPast && (
                  <button
                    className="btn-primary"
                    onClick={() => {
                      setGenerateForm({ ...generateForm, from: selectedDate, to: selectedDate });
                      setShowGenerateModal(true);
                    }}
                  >
                    <Plus size={16} /> Buat slot tanggal ini
                  </button>
                )}
              </div>
            ) : (
              <ul className="sch-list">
                {daySlots.map((slot) => {
                  const list = bookingsBySlot[slot.id] || [];
                  return (
                    <li key={slot.id} className={`sch-item ${slot.status}`}>
                      <div className="sch-item-head">
                        <span className="sch-item-time"><Clock size={14} />{hhmm(slot.start_time)} – {hhmm(slot.end_time)} WIB</span>
                        <span className={`sch-pill ${slot.status}`}><i />{list.length > 0 && slot.status !== "closed" ? `${list.length} pesanan · ` : ""}{teamLabel(slot, list.length, capacity)}</span>
                      </div>

                      {list.length ? list.map((booking) => (
                        <div className="sch-booking" key={booking.id}>
                          <div className="sch-booking-top">
                            <b>{booking.customer_name}</b>
                            <span className={`status-badge status-${booking.status}`}>{STATUS_LABEL[booking.status] || booking.status}</span>
                          </div>
                          <dl>
                            <dt>Sesi</dt><dd>{sessionTime(booking)} WIB</dd>
                            <dt>Kode</dt><dd>{booking.booking_code}</dd>
                            <dt><Package size={12} /> Paket</dt><dd>{booking.package?.name || "-"} · {rupiah(booking.total_price)}</dd>
                            <dt>Bayar</dt><dd>{PAY_LABEL[booking.payment_status] || booking.payment_status || "-"}{booking.payment_scheme === "dp" ? " · skema DP 50%" : ""}</dd>
                            {booking.location && <><dt><MapPin size={12} /> Lokasi</dt><dd>{booking.location}</dd></>}
                            {booking.notes && <><dt>Catatan</dt><dd>{booking.notes}</dd></>}
                          </dl>
                          <CrewPicker booking={booking} onSaved={reload} />
                          <div className="adm-actions">
                            {booking.customer_phone && (
                              <a className="btn-secondary small" href={waLink(booking.customer_phone, `Halo ${booking.customer_name}, terkait pesanan ${booking.booking_code} di titiknol creative.`)} target="_blank" rel="noreferrer">
                                <MessageCircle size={14} /> WhatsApp
                              </a>
                            )}
                            {!dayIsPast && (
                              <button className="btn-secondary small" onClick={() => handleOpenReschedule(booking)}>
                                <CalendarClock size={14} /> Jadwal ulang
                              </button>
                            )}
                          </div>
                        </div>
                      )) : (
                        <p className="sch-item-hint">
                          {dayIsPast && slot.status === "available" ? "Tidak terpakai" : SLOT_HINT[slot.status]}
                        </p>
                      )}

                      {!dayIsPast && (
                        <div className="adm-actions">
                          <button className="btn-secondary small" onClick={() => handleToggleSlot(slot)}>
                            {slot.status === "closed" ? <><Unlock size={14} /> Buka slot</> : <><Lock size={14} /> Tutup slot</>}
                          </button>
                          {!list.length && (
                            <button className="btn-secondary small danger" onClick={() => handleDeleteSlot(slot)}>
                              <Trash2 size={14} /> Hapus
                            </button>
                          )}
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      )}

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
                <p className="sch-sub">Slot yang sudah ada tidak akan dibuat ulang.</p>
                <div className="form-row">
                  <div className="form-group">
                    <label htmlFor="from">Dari Tanggal *</label>
                    <input
                      id="from"
                      name="from"
                      type="date"
                      value={generateForm.from}
                      min={today}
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
                      min={generateForm.from || today}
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
                  <label htmlFor="interval_minutes">Durasi per slot *</label>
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
                    <option value={120}>120 menit (standar)</option>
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
        <div className="modal-overlay" onClick={closeReschedule}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Jadwal Ulang Pesanan</h3>
              <button className="btn-icon" onClick={closeReschedule} aria-label="Tutup">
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
                  <p>{fmtDate(rescheduleBookingData.booking_date)}, {sessionTime(rescheduleBookingData)}</p>
                </div>
                <div className="form-group">
                  <label htmlFor="new_slot">Pilih Slot Baru *</label>
                  <select
                    id="new_slot"
                    value={newSlotId}
                    onChange={(e) => { setNewSlotId(e.target.value); setNewTime(hhmm(openSlots.find((s) => s.id === e.target.value)?.start_time)); }}
                    className="form-input"
                    required
                    disabled={saving}
                  >
                    <option value="">Pilih slot</option>
                    {startOptions(openSlots, newMinutes)
                      .map((slot) => (
                        <option key={slot.id} value={slot.id}>
                          {fmtDate(slot.slot_date)} - {hhmm(slot.start_time)} - {hhmm(slot.end_time)}
                        </option>
                      ))}
                  </select>
                </div>
                {newSlotId && (
                  <div className="form-group">
                    <label>Jam mulai</label>
                    <StartTime slots={openSlots} date={newDate} minutes={newMinutes} value={newTime} onChange={setNewTime} disabled={saving} />
                  </div>
                )}
              </div>
              <div className="modal-footer">
                <button type="button" className="btn-secondary" onClick={closeReschedule} disabled={saving}>
                  Batal
                </button>
                <button type="submit" className="btn-primary" disabled={saving || !newFit}>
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
