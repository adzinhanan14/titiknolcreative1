import { startRanges } from '../lib/rules';

const pad = (n) => String(n).padStart(2, '0');
const min = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
const dot = (t) => t.replace(':', '.');

/** Jam mulai bebas (langkah 5 menit). Hanya jam yang muat untuk durasi paket yang bisa dipilih. */
export default function StartTime({ slots, date, minutes, value, onChange, disabled }) {
  const ranges = startRanges(slots, date, minutes);
  const times = ranges.flatMap((r) => {
    const out = [];
    for (let t = min(r.from); t <= min(r.to); t += 5) out.push(`${pad(Math.floor(t / 60))}:${pad(t % 60)}`);
    return out;
  });
  if (!times.length) return null;
  const hours = [...new Set(times.map((t) => t.slice(0, 2)))];
  const hour = value.slice(0, 2);
  const mins = times.filter((t) => t.startsWith(`${hour}:`)).map((t) => t.slice(3));
  // Ganti jam: pertahankan menitnya bila masih muat
  const pickHour = (h) => onChange(times.includes(`${h}:${value.slice(3)}`) ? `${h}:${value.slice(3)}` : times.find((t) => t.startsWith(`${h}:`)) || '');

  return (
    <div className="bk-time">
      <div className="bk-time-row">
        <label>Jam
          <select value={hour} disabled={disabled} onChange={(e) => pickHour(e.target.value)}>
            <option value="" disabled>--</option>
            {hours.map((h) => <option key={h}>{h}</option>)}
          </select>
        </label>
        <label>Menit
          <select value={value.slice(3)} disabled={disabled || !hour} onChange={(e) => onChange(`${hour}:${e.target.value}`)}>
            <option value="" disabled>--</option>
            {mins.map((m) => <option key={m}>{m}</option>)}
          </select>
        </label>
      </div>
      <small>Bisa mulai pukul {ranges.map((r) => (r.from === r.to ? dot(r.from) : `${dot(r.from)}–${dot(r.to)}`)).join(' atau ')} WIB.</small>
    </div>
  );
}
