import { Star } from 'lucide-react';

/** Bintang 1–5, hanya tampilan. */
export default function Stars({ value, size = 14 }) {
  return (
    <span className="stars" role="img" aria-label={`${value} dari 5 bintang`}>
      {[1, 2, 3, 4, 5].map((n) => <Star key={n} size={size} fill={n <= value ? 'currentColor' : 'none'} aria-hidden="true" />)}
    </span>
  );
}
