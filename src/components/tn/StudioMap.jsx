/** Peta Google Maps tanpa kunci API. `query` = nama tempat/alamat dari Pengaturan (maps_query). */
export const mapsLink = (query) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;

export default function StudioMap({ query }) {
  if (!query) return null;
  return (
    <div className="tn-map">
      <iframe
        title="Peta lokasi studio di Google Maps"
        src={`https://www.google.com/maps?q=${encodeURIComponent(query)}&hl=id&z=16&output=embed`}
        loading="lazy"
        referrerPolicy="no-referrer-when-downgrade"
        allowFullScreen
      />
    </div>
  );
}
