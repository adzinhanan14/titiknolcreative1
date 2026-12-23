// Aturan murni (tanpa Supabase) yang dipakai halaman pemesanan; diuji di tests/rules.test.mjs.
const hhmm = (t) => (t || "").slice(0, 5);

// Durasi paket untuk ditampilkan: "30 menit", "90 menit", "2 jam", "8 jam".
export const durationLabel = (m) => (!m ? "" : m >= 120 && m % 60 === 0 ? `${m / 60} jam` : `${m} menit`);

// Nomor WhatsApp Indonesia. Aturannya sama dengan waNumber() di supabase/functions/_shared/whatsapp.ts.
export const isValidPhone = (raw) => {
  let d = String(raw || "").replace(/\D/g, "");
  if (d.startsWith("0")) d = "62" + d.slice(1);
  else if (d.startsWith("8")) d = "62" + d;
  return /^62\d{8,13}$/.test(d);
};
export const PHONE_HINT = "Isi nomor WhatsApp yang aktif, contoh 081234567890.";

// Pesan teknis dari Supabase/browser diganti kalimat yang bisa dipahami pelanggan.
export const friendlyError = (e) => {
  const msg = String(e?.message || e || "");
  if (e?.code === "PGRST116" || e?.code === "22P02" || /coerce the result to a single JSON/i.test(msg)) return "Data tidak ditemukan. Periksa kembali tautannya.";
  if (/failed to (send a request|fetch)|networkerror|load failed/i.test(msg)) return "Tidak bisa terhubung ke server. Periksa koneksi internet, lalu coba lagi.";
  if (/non-2xx status code/i.test(msg)) return "Server sedang bermasalah. Coba lagi beberapa saat lagi.";
  return msg || "Terjadi kesalahan. Coba lagi.";
};

const toMin = (t) => { const [h, m] = String(t).split(":").map(Number); return h * 60 + m; };
const fromMin = (n) => `${String(Math.floor(n / 60)).padStart(2, "0")}:${String(n % 60).padStart(2, "0")}:00`;
// Slot kosong satu tanggal, digabung menjadi rangkaian yang bersambung tanpa jeda.
const chains = (slots, date) =>
  slots.filter((s) => s.slot_date === date).sort((x, y) => toMin(x.start_time) - toMin(y.start_time)).reduce((out, s) => {
    const last = out.at(-1);
    if (last && toMin(last.at(-1).end_time) === toMin(s.start_time)) last.push(s); else out.push([s]);
    return out;
  }, []);
// Paket tanpa durasi memakai satu slot penuh.
const needOf = (slot, minutes) => Number(minutes) || toMin(slot.end_time) - toMin(slot.start_time);

/** Rentang jam mulai yang muat pada tanggal itu, mis. [{ from: "08:00", to: "12:00" }]. `slots` = slot kosong saja. */
export const startRanges = (slots, date, minutes) =>
  chains(slots, date).flatMap((c) => {
    const from = toMin(c[0].start_time), to = toMin(c.at(-1).end_time) - needOf(c[0], minutes);
    return to >= from ? [{ from: hhmm(fromMin(from)), to: hhmm(fromMin(to)) }] : [];
  });

/**
 * Cocokkan jam mulai bebas dengan slot kosong (aturan yang sama dengan claim_slots di server).
 * Hasil: slot yang memuat jam mulai, dengan start_time/end_time sesi sebenarnya; null bila tidak muat.
 */
export const fitStart = (slots, date, time, minutes) => {
  if (!time) return null;
  const t = toMin(time);
  for (const c of chains(slots, date)) {
    const slot = c.find((s) => toMin(s.start_time) <= t && t < toMin(s.end_time));
    if (!slot) continue;
    const end = t + needOf(slot, minutes);
    return end <= toMin(c.at(-1).end_time) ? { ...slot, start_time: fromMin(t), end_time: fromMin(end) } : null;
  }
  return null;
};

/** Pilihan cepat: jam mulai tepat di awal slot yang muat untuk paket. */
export const startOptions = (slots, minutes) => slots.map((s) => fitStart(slots, s.slot_date, s.start_time, minutes)).filter(Boolean);

/** Jumlah tim (pesanan) yang bisa jalan bersamaan di satu jam. Batasnya sama dengan slot_capacity() di server. */
export const DEFAULT_CAPACITY = 4;
export const slotCapacity = (settings) => {
  const n = parseInt(settings?.slot_capacity, 10);
  return Number.isNaN(n) ? DEFAULT_CAPACITY : Math.min(10, Math.max(1, n));
};

/** Sisa tim untuk satu sesi: sisa terkecil dari semua slot yang disentuhnya. null = sisa tidak diketahui. */
export const teamsLeft = (slots, session, capacity) => {
  if (!session) return null;
  const from = toMin(session.start_time), to = toMin(session.end_time);
  const used = slots
    .filter((s) => s.slot_date === session.slot_date && toMin(s.start_time) < to && toMin(s.end_time) > from)
    .map((s) => s.booked_count);
  return !used.length || used.some((n) => n == null) ? null : Math.max(0, capacity - Math.max(...used));
};

// "09:30 – 17:30" bila durasi paket diketahui, selain itu jam mulai saja.
export const sessionTime = (b) => {
  const d = Number(b.package?.duration_minutes) || 0;
  return d ? `${hhmm(b.start_time)} – ${hhmm(fromMin(toMin(b.start_time) + d))}` : hhmm(b.start_time);
};

// Menit mulai dan selesai sesi pada harinya. Tanpa durasi dipakai 2 jam (server memakai akhir slot dan yang menentukan).
const span = (b) => { const from = toMin(b.start_time); return [from, from + (Number(b.package?.duration_minutes) || 120)]; };
const ACTIVE = ["pending", "confirmed", "paid", "completed"];
/** Pesanan aktif lain milik kru ini yang jamnya bertabrakan dengan `booking`; null bila kru bebas. */
export const crewBusy = (member, booking) => {
  const [from, to] = span(booking);
  return (member.bookings || []).find((o) => {
    const [f, t] = span(o);
    return o.id !== booking.id && ACTIVE.includes(o.status) && o.booking_date === booking.booking_date && f < to && t > from;
  }) || null;
};
/** Tugas kru yang belum lewat, urut dari yang terdekat. */
export const upcomingJobs = (member) =>
  (member.bookings || []).filter((b) => ["pending", "confirmed", "paid"].includes(b.status) && !isPastSession(b))
    .sort((a, b) => (a.booking_date + a.start_time).localeCompare(b.booking_date + b.start_time));
/** Sesi yang sudah dibayar, belum lewat, dan belum punya tim. */
export const needsCrew = (b) => ["confirmed", "paid"].includes(b.status) && !(b.crew || []).length && !isPastSession(b);

/** Sesi sudah lewat dan lunas, tetapi link hasil fotonya belum diisi. */
export const needsPhotos = (b) => ["paid", "completed"].includes(b.status) && !b.photo_url && isPastSession(b);
/** Pelanggan boleh memberi ulasan: sesi selesai dan belum pernah diulas. */
export const canReview = (b) => !b.testimonial_id && (b.status === "completed" || (b.status === "paid" && isPastSession(b)));
/** Link https yang rapi, atau "" bila tidak valid (aturan yang sama dijaga database). */
export const photoLink = (raw) => {
  try {
    const u = new URL(String(raw || "").trim());
    return u.protocol === "https:" && u.hostname.includes(".") ? u.href : "";
  } catch { return ""; }
};

// Sesi dianggap lewat setelah jam selesainya (WIB). Tanpa durasi dipakai 2 jam.
export const isPastSession = (b) =>
  new Date(`${b.booking_date}T${b.start_time}+07:00`).getTime() + (Number(b.package?.duration_minutes) || 120) * 60000 < Date.now();
