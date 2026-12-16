import { Fragment } from 'react';

/** Teks dipecah per huruf (dalam pembungkus kata) untuk animasi blur huruf demi huruf. */
export function Chars({ lines, text }) {
  const rows = lines || [text];
  const full = rows.join(' ');
  return (
    <>
      <span className="tn-sr">{full}</span>
      <span aria-hidden="true">
        {rows.map((row, r) => (
          <span className="tn-line" key={r}>
            {String(row).split(' ').map((w, i, arr) => (
              <Fragment key={i}>
                <span className="tn-w">{Array.from(w).map((c, j) => <span className="tn-c" key={j}>{c}</span>)}</span>
                {i < arr.length - 1 ? ' ' : ''}
              </Fragment>
            ))}
          </span>
        ))}
      </span>
    </>
  );
}

/** Teks dipecah per kata (untuk kalimat yang menyala bertahap). */
export function Words({ text }) {
  const words = String(text).split(/\s+/);
  return (
    <>
      <span className="tn-sr">{text}</span>
      <span aria-hidden="true">{words.map((w, i) => <Fragment key={i}><span className="tn-wd">{w}</span>{i < words.length - 1 ? ' ' : ''}</Fragment>)}</span>
    </>
  );
}
