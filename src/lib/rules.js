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
/**
 * Jam mulai yang bisa dipilih untuk paket berdurasi `minutes`: paket panjang butuh beberapa slot kosong
 * yang bersambung (aturan yang sama dengan claim_slots di server). `slots` = slot kosong saja.
 */
export function startOptions(slots, minutes) {
  const need = Number(minutes) || 0;
  const at = new Map(slots.map((s) => [`${s.slot_date}|${hhmm(s.start_time)}`, s]));
  return slots.flatMap((first) => {
    let last = first, got = toMin(first.end_time) - toMin(first.start_time), count = 1;
    while (got < need) {
      last = at.get(`${last.slot_date}|${hhmm(last.end_time)}`);
      if (!last) return [];
      got += toMin(last.end_time) - toMin(last.start_time);
      count += 1;
    }
    return [{ ...first, end_time: count === 1 ? first.end_time : fromMin(toMin(first.start_time) + need) }];
  });
}
// Sesi dianggap lewat setelah jam selesainya (WIB). Tanpa durasi dipakai 2 jam.
export const isPastSession = (b) =>
  new Date(`${b.booking_date}T${b.start_time}+07:00`).getTime() + (Number(b.package?.duration_minutes) || 120) * 60000 < Date.now();
