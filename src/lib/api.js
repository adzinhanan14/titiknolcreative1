import { supabase, isSupabaseConfigured } from "./supabase";
import { friendlyError } from "./rules";

export * from "./rules";

// Aktif otomatis bila client key Midtrans diisi di .env (VITE_MIDTRANS_CLIENT_KEY).
export const PAYMENT_ENABLED = Boolean(import.meta.env.VITE_MIDTRANS_CLIENT_KEY);
export const TZ = "Asia/Jakarta";
export const todayJakarta = (offsetDays = 0) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date(Date.now() + offsetDays * 864e5));
export const waLink = (number, text) =>
  `https://wa.me/${String(number || "").replace(/\D/g, "")}${text ? `?text=${encodeURIComponent(text)}` : ""}`;

export const rupiah = (n) => "Rp" + Number(n || 0).toLocaleString("id-ID");
// Harga normal hanya ditampilkan (dicoret) bila lebih tinggi dari harga promo.
export const wasPrice = (p) => (Number(p?.original_price) > Number(p?.price) ? rupiah(p.original_price) : null);
export const hhmm = (t) => (t || "").slice(0, 5);
// Menerima tanggal ("2026-12-31") maupun timestamp lengkap ("2026-12-31T08:15:00+00:00").
export const fmtDate = (d, opts = { weekday: "long", day: "numeric", month: "long", year: "numeric" }) => {
  if (!d) return "-";
  const s = String(d);
  const isDateOnly = /^\d{4}-\d{2}-\d{2}$/.test(s);
  const date = isDateOnly ? new Date(s + "T00:00:00") : new Date(s);
  if (Number.isNaN(date.getTime())) return "-";
  return date.toLocaleDateString("id-ID", isDateOnly ? opts : { ...opts, timeZone: TZ });
};

export const STATUS_LABEL = {
  pending: "Menunggu pembayaran",
  confirmed: "Dikonfirmasi (DP)",
  paid: "Lunas",
  completed: "Selesai",
  expired: "Kedaluwarsa",
  cancelled: "Dibatalkan",
};

// Teks pencarian dimasukkan ke filter .or() PostgREST: buang karakter yang punya arti di sintaks filter
// (koma, kurung, titik dua, backslash, wildcard) agar query tidak rusak atau bisa dibelokkan.
const searchTerm = (t) => String(t || "").replace(/[,():\\%*"]/g, " ").trim();

const need = () => {
  if (!isSupabaseConfigured) throw new Error("Supabase belum dikonfigurasi. Isi VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY di .env");
};

// Subscribe once per mounted view and always remove the channel on cleanup.
// `tables` accepts table names or { table, filter } entries.
export function subscribeToTables(tables, onChange, { channelName = "app-realtime", onStatus } = {}) {
  if (!isSupabaseConfigured || !Array.isArray(tables) || typeof onChange !== "function") return () => {};
  const channel = supabase.channel(`${channelName}-${crypto.randomUUID()}`);
  tables.forEach((entry) => {
    const table = typeof entry === "string" ? entry : entry?.table;
    const filter = typeof entry === "string" ? undefined : entry?.filter;
    if (!table) return;
    channel.on("postgres_changes", { event: "*", schema: "public", table, ...(filter ? { filter } : {}) }, onChange);
  });
  channel.subscribe((status, error) => onStatus?.(status, error));
  return () => { void supabase.removeChannel(channel); };
}

export async function fetchPackages() {
  need();
  const { data, error } = await supabase
    .from("service_packages")
    .select("id,name,price,original_price,duration_minutes,facilities,description,image_url")
    .eq("is_active", true)
    .order("price");
  if (error) throw error;
  return data || [];
}

// walkIn: admin boleh mencatat sesi yang segera atau sedang berjalan.
export async function fetchOpenSlots(days = 60, { walkIn = false } = {}) {
  need();
  await supabase.rpc("release_expired_bookings");
  const from = todayJakarta();
  const to = todayJakarta(days);
  const { data, error } = await supabase
    .from("schedule_slots")
    .select("*") // booked_count = jumlah tim yang sudah terpakai
    .eq("status", "available")
    .gte("slot_date", from)
    .lte("slot_date", to)
    .order("slot_date")
    .order("start_time");
  if (error) throw error;
  const minStart = Date.now() + 60 * 60 * 1000; // sama dengan aturan server: minimal 1 jam dari sekarang
  return (data || []).filter((s) => (walkIn
    ? new Date(`${s.slot_date}T${s.end_time}+07:00`).getTime() > Date.now()
    : new Date(`${s.slot_date}T${s.start_time}+07:00`).getTime() > minStart));
}

export async function createBooking({ packageId, slotId, startTime, location, notes, scheme }) {
  need();
  const { data, error } = await supabase.rpc("create_booking", {
    p_package_id: packageId,
    p_slot_id: slotId,
    p_location: location || null,
    p_notes: notes || null,
    p_scheme: scheme,
    p_start_time: startTime,
  });
  if (error) throw error;
  return data;
}

// Admin: pesanan tanpa akun pelanggan. pay: 'none' | 'dp' | 'full'.
export async function createManualBooking({ name, phone, packageId, slotId, startTime, location, notes, price, pay, method }) {
  need();
  const { data, error } = await supabase.rpc("create_manual_booking", {
    p_name: name, p_phone: phone, p_package_id: packageId, p_slot_id: slotId, p_start_time: startTime, p_location: location,
    p_notes: notes || null, p_price: price, p_pay: pay, p_method: pay === "none" ? null : method,
  });
  if (error) throw error;
  return data;
}

// Admin: uang yang diterima langsung. kind: 'dp' | 'full' | 'settlement'; method: 'cash' | 'transfer'.
export async function recordManualPayment(bookingId, kind, method) {
  need();
  const { data, error } = await supabase.rpc("record_manual_payment", { p_booking_id: bookingId, p_kind: kind, p_method: method });
  if (error) throw error;
  return data;
}

export async function fetchBooking(id) {
  need();
  await supabase.rpc("release_expired_bookings");
  const { data, error } = await supabase
    .from("bookings")
    .select("*, package:service_packages(name,price,duration_minutes,facilities), payments(*), review:testimonials(rating,quote,is_published)")
    .eq("id", id)
    .single();
  if (error) throw error;
  return data;
}

export async function cancelBooking(id) {
  need();
  const { data, error } = await supabase.rpc("cancel_booking", { p_booking_id: id });
  if (error) throw error;
  return data;
}

export async function savePhone(userId, phone) {
  need();
  const { error } = await supabase.from("profiles").update({ phone }).eq("id", userId);
  if (error) throw error;
}

export async function fetchServices() {
  need();
  const { data, error } = await supabase
    .from("services")
    .select("id,name,description,sample_photo_url")
    .eq("is_active", true)
    .order("created_at");
  if (error) throw error;
  return data || [];
}

// Admin: semua layanan (aktif & nonaktif) beserta statusnya.
export async function fetchAllServices() {
  need();
  const { data, error } = await supabase
    .from("services")
    .select("id,name,description,sample_photo_url,is_active")
    .order("is_active", { ascending: false })
    .order("created_at");
  if (error) throw error;
  return data || [];
}

export async function fetchService(id) {
  need();
  const { data, error } = await supabase
    .from("services")
    .select("id,name,description,sample_photo_url")
    .eq("id", id)
    .eq("is_active", true)
    .single();
  if (error) throw error;
  return data;
}

export async function fetchPackagesWithCategory() {
  need();
  const { data, error } = await supabase
    .from("service_packages")
    .select("id,name,price,original_price,duration_minutes,facilities,description,service_id,image_url,service:services(name),is_active")
    .order("service_id")
    .order("price");
  if (error) throw error;
  return data || [];
}

export async function createService(service) {
  need();
  const { data, error } = await supabase
    .from("services")
    .insert(service)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function updateService(id, service) {
  need();
  const { data, error } = await supabase
    .from("services")
    .update(service)
    .eq("id", id)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function deleteService(id) {
  need();
  const { error } = await supabase
    .from("services")
    .delete()
    .eq("id", id);
  if (error) throw error;
  return true;
}

export async function createPackage(pkg) {
  need();
  const { data, error } = await supabase
    .from("service_packages")
    .insert(pkg)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function updatePackage(id, pkg) {
  need();
  const old = "image_url" in pkg ? (await supabase.from("service_packages").select("image_url").eq("id", id).maybeSingle()).data?.image_url : null;
  const { data, error } = await supabase
    .from("service_packages")
    .update(pkg)
    .eq("id", id)
    .select()
    .single();
  if (error) throw error;
  if (old && old !== pkg.image_url) await dropPackageImage(old); // gambar diganti/dihapus → hapus file lama
  return data;
}

export async function deletePackage(id) {
  need();
  const old = (await supabase.from("service_packages").select("image_url").eq("id", id).maybeSingle()).data?.image_url;
  const { error } = await supabase
    .from("service_packages")
    .delete()
    .eq("id", id);
  if (error) throw error;
  if (old) await dropPackageImage(old);
  return true;
}

/** Unggah foto paket ke bucket package-images. Mengembalikan URL publik. */
export async function uploadPackagePhoto(file) {
  need();
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) throw new Error("Format harus JPG, PNG, atau WebP");
  if (file.size > IMAGE_MAX_BYTES) throw new Error("Ukuran foto maksimal 5 MB");
  const path = `${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
  const { error } = await supabase.storage.from("package-images").upload(path, file, { contentType: file.type });
  if (error) throw error;
  return supabase.storage.from("package-images").getPublicUrl(path).data.publicUrl;
}
// Hanya file di bucket package-images yang dihapus; gambar bawaan (/landing/...) dibiarkan.
async function dropPackageImage(url) {
  const m = String(url || "").match(/\/object\/public\/package-images\/(.+)$/);
  if (m) await supabase.storage.from("package-images").remove([decodeURIComponent(m[1])]).catch(() => {});
}

export async function uploadPackageImage(file, path) {
  need();
  const { data, error } = await supabase.storage
    .from("package-images")
    .upload(path, file);
  if (error) throw error;
  return data;
}

export async function getPackageImageUrl(path) {
  need();
  const { data } = supabase.storage
    .from("package-images")
    .getPublicUrl(path);
  return data.publicUrl;
}

export async function fetchAdminBookings(filters = {}) {
  need();
  let query = supabase
    .from("bookings")
    .select(`
      *,
      customer:profiles(full_name, email, phone),
      package:service_packages(name, price, duration_minutes),
      payments(*),
      crew:crew_members(id, name, role, phone, is_active)
    `)
    .order("created_at", { ascending: false });

  if (filters.status) query = query.eq("status", filters.status);
  if (filters.payment_status) query = query.eq("payment_status", filters.payment_status);
  if (filters.date_from) query = query.gte("booking_date", filters.date_from);
  if (filters.date_to) query = query.lte("booking_date", filters.date_to);
  if (filters.search) {
    const q = searchTerm(filters.search);
    if (q) query = query.or(`customer_name.ilike.%${q}%,customer_phone.ilike.%${q}%,booking_code.ilike.%${q}%`);
  }

  const { data, error } = await query;
  if (error) throw error;
  return data || [];
}

export async function fetchCrew() {
  need();
  const { data, error } = await supabase
    .from("crew_members")
    .select("*, bookings(id, booking_code, booking_date, start_time, status, location, customer_name, package:service_packages(duration_minutes))")
    .order("is_active", { ascending: false })
    .order("name");
  if (error) throw error;
  return data || [];
}

export async function saveCrew({ id, name, role, phone, is_active }) {
  need();
  const row = { name: name.trim(), role: role.trim(), phone: phone.trim() || null, is_active };
  const { error } = await (id ? supabase.from("crew_members").update(row).eq("id", id) : supabase.from("crew_members").insert(row));
  if (error) throw error;
}

export async function deleteCrew(id) {
  need();
  const { error } = await supabase.from("crew_members").delete().eq("id", id);
  if (error?.code === "23503") throw new Error("Kru ini punya riwayat tugas, jadi tidak bisa dihapus. Nonaktifkan saja.");
  if (error) throw error;
}

// Server menolak bila ada kru yang jam tugasnya bertabrakan.
export async function setBookingCrew(bookingId, crewIds) {
  need();
  const { error } = await supabase.rpc("set_booking_crew", { p_booking_id: bookingId, p_crew_ids: crewIds });
  if (error) throw error;
}

// Admin: link folder hasil foto (null = hapus). Hanya untuk pesanan yang sudah lunas atau selesai.
export async function savePhotoLink(bookingId, url) {
  need();
  const { data, error } = await supabase.from("bookings").update({ photo_url: url })
    .eq("id", bookingId).in("status", ["paid", "completed"]).select("id");
  if (error) throw error;
  if (!data?.length) throw new Error("Link foto hanya bisa diisi untuk pesanan yang sudah lunas. Muat ulang halaman.");
}

export async function updateBookingStatus(bookingId, status) {
  need();
  const { data, error } = await supabase
    .from("bookings")
    .update({ status })
    .eq("id", bookingId)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function fetchAdminCustomers(filters = {}) {
  need();
  let query = supabase
    .from("profiles")
    .select("*")
    .order("created_at", { ascending: false });

  if (filters.search) {
    const q = searchTerm(filters.search);
    if (q) query = query.or(`full_name.ilike.%${q}%,email.ilike.%${q}%,phone.ilike.%${q}%`);
  }
  if (filters.role) query = query.eq("role", filters.role);
  if (filters.is_active !== undefined) query = query.eq("is_active", filters.is_active);

  const { data, error } = await query;
  if (error) throw error;
  return data || [];
}

export async function updateCustomer(id, updates) {
  need();
  const { data, error } = await supabase
    .from("profiles")
    .update(updates)
    .eq("id", id)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function fetchAdminPayments(filters = {}) {
  need();
  let query = supabase
    .from("payments")
    .select(`
      *,
      booking:bookings(
        id,
        booking_code,
        booking_date,
        start_time,
        customer_name,
        customer_phone,
        status,
        total_price,
        package:service_packages(name)
      )
    `)
    .order("created_at", { ascending: false });

  if (filters.status) query = query.eq("status", filters.status);
  if (filters.payment_type) query = query.eq("payment_type", filters.payment_type);
  if (filters.date_from) query = query.gte("created_at", filters.date_from);
  if (filters.date_to) query = query.lte("created_at", filters.date_to);

  const { data, error } = await query;
  if (error) throw error;
  return data || [];
}

export async function fetchScheduleSlots(filters = {}) {
  need();
  let query = supabase
    .from("schedule_slots")
    .select("*")
    .order("slot_date")
    .order("start_time");

  if (filters.status) query = query.eq("status", filters.status);
  if (filters.date_from) query = query.gte("slot_date", filters.date_from);
  if (filters.date_to) query = query.lte("slot_date", filters.date_to);

  const { data, error } = await query;
  if (error) throw error;
  return data || [];
}

export async function createScheduleSlots({ from, to, open_time, close_time, interval_minutes }) {
  need();
  const { data, error } = await supabase.rpc("generate_slots", {
    p_from: from,
    p_to: to,
    p_open: open_time,
    p_close: close_time,
    p_minutes: interval_minutes,
  });
  if (error) throw error;
  return data;
}

export async function updateScheduleSlot(id, updates) {
  need();
  const { data, error } = await supabase
    .from("schedule_slots")
    .update(updates)
    .eq("id", id)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function deleteScheduleSlot(id) {
  need();
  const { error } = await supabase
    .from("schedule_slots")
    .delete()
    .eq("id", id);
  if (error) throw error;
  return true;
}

export async function rescheduleBooking(bookingId, newSlotId, startTime) {
  need();
  const { data, error } = await supabase.rpc("reschedule_booking", {
    p_booking_id: bookingId,
    p_new_slot_id: newSlotId,
    p_start_time: startTime,
  });
  if (error) throw error;
  return data;
}

export async function fetchAdminStats() {
  need();
  const [bookingsRes, paymentsRes, usersRes, upcomingRes] = await Promise.all([
    supabase.from("bookings").select("status", { count: "exact" }),
    supabase.from("payments").select("amount", { count: "exact" }).eq("status", "paid"),
    supabase.from("profiles").select("id", { count: "exact" }).eq("role", "customer"),
    supabase.from("bookings").select("id", { count: "exact", head: true }).in("status", ["confirmed", "paid"]).gte("booking_date", todayJakarta()),
  ]);

  const revenue = paymentsRes.data?.reduce((sum, p) => sum + Number(p.amount), 0) || 0;
  const pendingBookings = bookingsRes.data?.filter(b => b.status === "pending").length || 0;
  const confirmedBookings = bookingsRes.data?.filter(b => b.status === "confirmed").length || 0;
  const completedBookings = bookingsRes.data?.filter(b => b.status === "completed").length || 0;
  const upcomingSessions = upcomingRes.count || 0;

  return {
    totalBookings: bookingsRes.count || 0,
    pendingBookings,
    confirmedBookings,
    completedBookings,
    totalRevenue: revenue,
    totalCustomers: usersRes.count || 0,
    upcomingSessions,
  };
}

export async function fetchMonthlyReport(month, year) {
  need();
  const mm = String(month).padStart(2, "0");
  const startDate = `${year}-${mm}-01`;
  const endDate = `${year}-${mm}-${new Date(year, month, 0).getDate()}`;
  // paid_at adalah timestamp: pakai batas [awal bulan, awal bulan berikutnya) dalam WIB,
  // supaya pembayaran di hari terakhir bulan ikut terhitung.
  const nextMonth = month === 12 ? `${Number(year) + 1}-01-01` : `${year}-${String(Number(month) + 1).padStart(2, "0")}-01`;
  const paidFrom = `${startDate}T00:00:00+07:00`;
  const paidTo = `${nextMonth}T00:00:00+07:00`;

  const [bookingsRes, paymentsRes, slotsRes] = await Promise.all([
    supabase
      .from("bookings")
      .select(`
        *,
        package:service_packages(name, price),
        customer:profiles(full_name, email, phone)
      `)
      .gte("booking_date", startDate)
      .lte("booking_date", endDate)
      .order("booking_date"),
    supabase
      .from("payments")
      .select(`
        *,
        booking:bookings(booking_code, booking_date, customer_name, package:service_packages(name))
      `)
      .eq("status", "paid")
      .gte("paid_at", paidFrom)
      .lt("paid_at", paidTo)
      .order("paid_at"),
    supabase.from("schedule_slots").select("*").gte("slot_date", startDate).lte("slot_date", endDate),
  ]);
  if (bookingsRes.error) throw bookingsRes.error;
  if (paymentsRes.error) throw paymentsRes.error;

  return {
    bookings: bookingsRes.data || [],
    payments: paymentsRes.data || [],
    slots: slotsRes.data || [],
  };
}

export const REFUND_LABEL = {
  none: "-",
  requested: "Menunggu diproses",
  processed: "Sudah direfund",
  manual_needed: "Perlu transfer manual",
};

export const PAYMENT_STATUS_LABEL = {
  pending: "Menunggu",
  paid: "Berhasil",
  failed: "Gagal",
  expired: "Kedaluwarsa",
  refunded: "Dikembalikan",
};

export const BOOKING_STATUS_LABEL = {
  pending: "Menunggu Pembayaran",
  confirmed: "Dikonfirmasi (DP)",
  paid: "Lunas",
  completed: "Selesai",
  cancelled: "Dibatalkan",
  expired: "Kedaluwarsa",
};

/* ================= Konten publik ================= */
export async function fetchSettings() {
  if (!isSupabaseConfigured) return {};
  const { data } = await supabase.from("site_settings").select("key,value");
  return Object.fromEntries((data || []).map((r) => [r.key, r.value]));
}
export async function submitReview(bookingId, rating, quote) {
  need();
  const { error } = await supabase.rpc("submit_review", { p_booking_id: bookingId, p_rating: rating, p_quote: quote });
  if (error) throw error;
}
export async function fetchTestimonials() {
  need();
  const { data, error } = await supabase.from("testimonials").select("id,customer_name,role_label,quote,rating").eq("is_published", true).order("sort_order").order("created_at");
  if (error) throw error;
  return data || [];
}
export async function fetchPortfolio({ featured = false, limit } = {}) {
  need();
  let q = supabase.from("portfolio_items").select("id,title,category,image_url,description,is_featured").eq("is_published", true).order("sort_order").order("created_at", { ascending: false });
  if (featured) q = q.eq("is_featured", true);
  if (limit) q = q.limit(limit);
  const { data, error } = await q;
  if (error) throw error;
  return data || [];
}

/* ================= Pembatalan, refund, jadwal ================= */
export async function requestCancellation(id, reason) {
  need();
  const { data, error } = await supabase.rpc("request_cancellation", { p_booking_id: id, p_reason: reason || null });
  if (error) throw error;
  return data;
}
export async function adminCancelBooking(id, reason, percent) {
  need();
  const { data, error } = await supabase.rpc("admin_cancel_booking", { p_booking_id: id, p_reason: reason || null, p_refund_percent: percent ?? null });
  if (error) throw error;
  return data;
}
export async function markRefundManualDone(paymentId) {
  need();
  const { error } = await supabase.rpc("mark_refund_manual_done", { p_payment_id: paymentId });
  if (error) throw error;
}
export async function processRefund(bookingId) {
  need();
  const { data, error } = await supabase.functions.invoke("refund-payment", { body: { booking_id: bookingId } });
  if (error) throw new Error(await fnError(error));
  return data;
}
export async function setDateClosed(date, closed) {
  need();
  const { data, error } = await supabase.rpc("set_date_closed", { p_date: date, p_closed: closed });
  if (error) throw error;
  return data;
}
export async function fnError(error) {
  try { const j = await error.context.json(); return j.error || friendlyError(error); } catch { return friendlyError(error); }
}

/* ================= Admin: konten ================= */
export async function adminList(table) {
  need();
  const { data, error } = await supabase.from(table).select("*").order("sort_order").order("created_at", { ascending: false });
  if (error) throw error;
  return data || [];
}
export async function adminUpsert(table, row) {
  need();
  const { id, created_at, updated_at, ...rest } = row; // eslint-disable-line no-unused-vars
  let old = null;
  if (id && IMAGE_TABLES.includes(table)) old = (await supabase.from(table).select("image_url").eq("id", id).maybeSingle()).data?.image_url;
  const q = id ? supabase.from(table).update(rest).eq("id", id) : supabase.from(table).insert(rest);
  const { data, error } = await q.select().single();
  if (error) throw error;
  if (old && rest.image_url && old !== rest.image_url) await dropImage(old); // foto diganti → hapus file lama
  return data;
}
const IMAGE_TABLES = ["portfolio_items", "site_images"];
const storagePath = (url) => { const m = String(url || "").match(/\/object\/public\/portfolio\/(.+)$/); return m ? decodeURIComponent(m[1]) : null; };
export async function discardUpload(url) { await dropImage(url); }
async function dropImage(url) { const p = storagePath(url); if (p) await supabase.storage.from("portfolio").remove([p]).catch(() => {}); }

export async function adminRemove(table, id) {
  need();
  let old = null;
  if (IMAGE_TABLES.includes(table)) old = (await supabase.from(table).select("image_url").eq("id", id).maybeSingle()).data?.image_url;
  const { error } = await supabase.from(table).delete().eq("id", id);
  if (error) throw error;
  if (old) await dropImage(old);
}
export async function adminSettings() {
  need();
  const { data, error } = await supabase.from("site_settings").select("key,value").order("key");
  if (error) throw error;
  return data || [];
}
export async function saveSettings(obj) {
  need();
  const rows = Object.entries(obj).map(([key, value]) => ({ key, value: String(value ?? "") }));
  const { error } = await supabase.from("site_settings").upsert(rows, { onConflict: "key" });
  if (error) throw error;
}
export const IMAGE_MAX_BYTES = 5 * 1024 * 1024;
export async function uploadPortfolioImage(file) {
  need();
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) throw new Error("Format harus JPG, PNG, atau WebP");
  if (file.size > IMAGE_MAX_BYTES) throw new Error("Ukuran foto maksimal 5 MB");
  const path = `${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
  const { error } = await supabase.storage.from("portfolio").upload(path, file, { contentType: file.type });
  if (error) throw error;
  return supabase.storage.from("portfolio").getPublicUrl(path).data.publicUrl;
}

/* ================= Admin: ringkasan "perlu tindakan" ================= */
export async function fetchAdminOverview() {
  need();
  const today = todayJakarta(), week = todayJakarta(7);
  const [cancelReq, refunds, overdue, unfinished, upcoming, failedMail] = await Promise.all([
    supabase.from("bookings").select("id,booking_code,customer_name,cancel_reason,booking_date").not("cancel_requested_at", "is", null).in("status", ["confirmed", "paid"]),
    supabase.from("payments").select("id,booking_id,amount,refund_amount,refund_status,booking:bookings(booking_code,customer_name)").in("refund_status", ["requested", "manual_needed"]),
    supabase.from("bookings").select("id,booking_code,customer_name,settlement_due_at").eq("status", "confirmed").lt("settlement_due_at", new Date().toISOString()),
    supabase.from("bookings").select("id,booking_code,customer_name,booking_date").eq("status", "paid").lt("booking_date", today).order("booking_date"),
    supabase.from("bookings").select("id,booking_code,customer_name,customer_phone,booking_date,start_time,status,package:service_packages(name)").in("status", ["confirmed", "paid"]).gte("booking_date", today).lte("booking_date", week).order("booking_date").order("start_time"),
    supabase.from("notifications").select("id", { count: "exact", head: true }).eq("send_status", "failed").gt("attempts", 0).gte("created_at", new Date(Date.now() - 7 * 864e5).toISOString()),
  ]);
  return {
    cancelReq: cancelReq.data || [], refunds: refunds.data || [], overdue: overdue.data || [], unfinished: unfinished.data || [],
    upcoming: upcoming.data || [],
    failedMail: failedMail.count || 0, // attempts = 0 berarti sengaja dilewati, bukan gagal kirim
  };
}
export const waPhone = (p) => String(p || "").replace(/\D/g, "").replace(/^0/, "62");

export async function fetchPackagesFull() {
  need();
  const { data, error } = await supabase
    .from("service_packages")
    .select("id,name,price,original_price,duration_minutes,facilities,description,service_id,image_url,is_active")
    .eq("is_active", true)
    .order("price");
  if (error) throw error;
  return data || [];
}
// Paket tanpa service_id berlaku untuk semua layanan.
export const packagesForService = (pkgs, serviceId) => pkgs.filter((p) => !p.service_id || p.service_id === serviceId);

/* ================= Gambar landing & grafik pendapatan ================= */
export async function fetchSiteImages(section) {
  if (!isSupabaseConfigured) return [];
  let q = supabase.from("site_images").select("id,section,sort_order,title,description,image_url").eq("is_published", true);
  if (section) q = q.eq("section", section);
  const { data } = await q.order("sort_order").order("created_at");
  return data || [];
}
// group: 'day' | 'week' | 'month'. Mengembalikan baris yang ada; pengisi bucket kosong dilakukan di UI.
export async function fetchRevenue(group, fromDate) {
  need();
  const { data, error } = await supabase.rpc("admin_revenue", { p_group: group, p_from: fromDate });
  if (error) throw error;
  return (data || []).map((r) => ({ ...r, net: Number(r.net), dp: Number(r.dp), settlement: Number(r.settlement), full_paid: Number(r.full_paid), refunded: Number(r.refunded), trx: Number(r.trx) }));
}
