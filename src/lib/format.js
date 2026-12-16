// "facilities" bisa berisi satu fasilitas per baris, atau dipisah ; / ,
export const splitList = (t) => {
  if (!t) return [];
  const parts = t.includes('\n') ? t.split('\n') : t.includes(';') ? t.split(';') : t.split(',');
  return parts.map((x) => x.trim()).filter(Boolean);
};
export const TONES = [['#3b2f22', '#7a5a38'], ['#2a2f2c', '#5f6e63'], ['#2d2a33', '#6b6180'], ['#33262a', '#80525e'], ['#222b33', '#4f6c80']];
export const tone = (i) => ({ '--c1': TONES[i % TONES.length][0], '--c2': TONES[i % TONES.length][1] });
