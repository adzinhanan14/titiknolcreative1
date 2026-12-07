import { supabase, isSupabaseConfigured } from "./supabase";

// Ubah ke true setelah Edge Function pembayaran (Midtrans/Xendit) dipasang.
export const PAYMENT_ENABLED = false;

export const rupiah = (n) => "Rp" + Number(n || 0).toLocaleString("id-ID");
export const hhmm = (t) => (t || "").slice(0, 5);
export const fmtDate = (d, opts = { weekday: "long", day: "numeric", month: "long", year: "numeric" }) =>
  new Date(d + "T00:00:00").toLocaleDateString("id-ID", opts);

export const STATUS_LABEL = {
  pending: "Menunggu pembayaran",
  confirmed: "Dikonfirmasi (DP)",
  paid: "Lunas",
  completed: "Selesai",
  expired: "Kedaluwarsa",
  cancelled: "Dibatalkan",
};

const need = () => {
  if (!isSupabaseConfigured) throw new Error("Supabase belum dikonfigurasi. Isi VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY di .env");
};

export async function fetchPackages() {
  need();
  const { data, error } = await supabase
    .from("service_packages")
    .select("id,name,price,duration_minutes,facilities,description")
    .eq("is_active", true)
    .order("price");
  if (error) throw error;
  return data || [];
}

export async function fetchOpenSlots(days = 60) {
  need();
  await supabase.rpc("release_expired_bookings");
  const today = new Date();
  const from = today.toISOString().slice(0, 10);
  const to = new Date(today.getTime() + days * 864e5).toISOString().slice(0, 10);
  const { data, error } = await supabase
    .from("schedule_slots")
    .select("id,slot_date,start_time,end_time")
    .eq("status", "available")
    .gte("slot_date", from)
    .lte("slot_date", to)
    .order("slot_date")
    .order("start_time");
  if (error) throw error;
  const now = Date.now();
  return (data || []).filter((s) => new Date(s.slot_date + "T" + s.start_time).getTime() > now);
}

export async function createBooking({ packageId, slotId, location, notes, scheme }) {
  need();
  const { data, error } = await supabase.rpc("create_booking", {
    p_package_id: packageId,
    p_slot_id: slotId,
    p_location: location || null,
    p_notes: notes || null,
    p_scheme: scheme,
  });
  if (error) throw error;
  return data;
}

export async function fetchBooking(id) {
  need();
  await supabase.rpc("release_expired_bookings");
  const { data, error } = await supabase
    .from("bookings")
    .select("*, package:service_packages(name,price,duration_minutes,facilities), payments(*)")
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
    .select("id,name,price,duration_minutes,facilities,description,service:services(name),is_active")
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
  const { data, error } = await supabase
    .from("service_packages")
    .update(pkg)
    .eq("id", id)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function deletePackage(id) {
  need();
  const { error } = await supabase
    .from("service_packages")
    .delete()
    .eq("id", id);
  if (error) throw error;
  return true;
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
      package:service_packages(name, price),
      payments(*)
    `)
    .order("created_at", { ascending: false });

  if (filters.status) query = query.eq("status", filters.status);
  if (filters.payment_status) query = query.eq("payment_status", filters.payment_status);
  if (filters.date_from) query = query.gte("booking_date", filters.date_from);
  if (filters.date_to) query = query.lte("booking_date", filters.date_to);
  if (filters.search) {
    query = query.or(`customer_name.ilike.%${filters.search}%,customer_phone.ilike.%${filters.search}%,booking_code.ilike.%${filters.search}%`);
  }

  const { data, error } = await query;
  if (error) throw error;
  return data || [];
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
    query = query.or(`full_name.ilike.%${filters.search}%,email.ilike.%${filters.search}%,phone.ilike.%${filters.search}%`);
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
        customer_name,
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
    .select("*, booking:bookings(id, booking_code, customer_name, status)")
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

export async function rescheduleBooking(bookingId, newSlotId) {
  need();
  const { data, error } = await supabase.rpc("reschedule_booking", {
    p_booking_id: bookingId,
    p_new_slot_id: newSlotId,
  });
  if (error) throw error;
  return data;
}

export async function fetchAdminStats() {
  need();
  const [bookingsRes, paymentsRes, usersRes, slotsRes] = await Promise.all([
    supabase.from("bookings").select("status", { count: "exact" }),
    supabase.from("payments").select("amount", { count: "exact" }).eq("status", "paid"),
    supabase.from("profiles").select("id", { count: "exact" }).eq("role", "customer"),
    supabase.from("schedule_slots").select("id", { count: "exact" }).eq("status", "booked").gte("slot_date", new Date().toISOString().slice(0, 10)),
  ]);

  const revenue = paymentsRes.data?.reduce((sum, p) => sum + Number(p.amount), 0) || 0;
  const pendingBookings = bookingsRes.data?.filter(b => b.status === "pending").length || 0;
  const confirmedBookings = bookingsRes.data?.filter(b => b.status === "confirmed").length || 0;
  const completedBookings = bookingsRes.data?.filter(b => b.status === "completed").length || 0;
  const upcomingSlots = slotsRes.count || 0;

  return {
    totalBookings: bookingsRes.count || 0,
    pendingBookings,
    confirmedBookings,
    completedBookings,
    totalRevenue: revenue,
    totalCustomers: usersRes.count || 0,
    upcomingSessions: upcomingSlots,
  };
}

export async function fetchMonthlyReport(month, year) {
  need();
  const startDate = year + "-" + String(month).padStart(2, "0") + "-01";
  const endDate = year + "-" + String(month).padStart(2, "0") + "-" + new Date(year, month, 0).getDate();

  const [bookingsRes, paymentsRes] = await Promise.all([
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
        booking:bookings(booking_code, booking_date)
      `)
      .eq("status", "paid")
      .gte("paid_at", startDate)
      .lte("paid_at", endDate)
      .order("paid_at"),
  ]);

  return {
    bookings: bookingsRes.data || [],
    payments: paymentsRes.data || [],
  };
}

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
