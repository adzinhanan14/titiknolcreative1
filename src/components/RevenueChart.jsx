import { useState } from 'react';
import { rupiah } from '../lib/api';

const compact = (n) => (n >= 1e9 ? `${+(n / 1e9).toFixed(1)} M` : n >= 1e6 ? `${+(n / 1e6).toFixed(1)} jt` : n >= 1e3 ? `${Math.round(n / 1e3)} rb` : String(n));

/** Grafik batang pendapatan (SVG, tanpa library). data: [{label, value, detail}] */
export default function RevenueChart({ data, height = 240 }) {
  const [hover, setHover] = useState(null);
  const W = 720, H = height, L = 46, B = 28, T = 12, R = 8;
  const max = Math.max(1, ...data.map((d) => d.value));
  const step = 10 ** Math.floor(Math.log10(max));
  const top = Math.ceil(max / step) * step;
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => top * t);
  const bw = (W - L - R) / Math.max(1, data.length);
  const y = (v) => T + (H - T - B) * (1 - v / top);
  const every = Math.ceil(data.length / 12);

  return (
    <div className="rev-chart">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Grafik pendapatan">
        {ticks.map((t) => (
          <g key={t}><line x1={L} x2={W - R} y1={y(t)} y2={y(t)} stroke="#ffffff14" /><text x={L - 6} y={y(t) + 4} textAnchor="end" fontSize="10" fill="#aaa69d">{compact(t)}</text></g>
        ))}
        {data.map((d, i) => {
          const x = L + i * bw + bw * 0.15, w = bw * 0.7, h = Math.max(d.value > 0 ? 2 : 0, H - B - y(d.value));
          return (
            <g key={d.key ?? i} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} onFocus={() => setHover(i)} onBlur={() => setHover(null)} tabIndex={0}>
              <rect x={L + i * bw} y={T} width={bw} height={H - T - B} fill="transparent" />
              <rect x={x} y={H - B - h} width={w} height={h} rx="3" fill={hover === i ? '#f3e2c0' : '#c9a36e'} />
              {i % every === 0 && <text x={x + w / 2} y={H - 10} textAnchor="middle" fontSize="10" fill="#aaa69d">{d.label}</text>}
            </g>
          );
        })}
      </svg>
      <div className="rev-tip" aria-live="polite">
        {hover !== null ? <><b>{data[hover].full}</b> — {rupiah(data[hover].value)}{data[hover].detail ? <small> {data[hover].detail}</small> : null}</> : <small>Arahkan kursor ke batang untuk melihat detail.</small>}
      </div>
    </div>
  );
}
