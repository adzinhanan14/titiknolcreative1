import { useEffect, useState } from 'react';
import SiteLayout from '../components/SiteLayout';
import { isSupabaseConfigured } from '../lib/supabase';
import { fetchFaqs } from '../lib/api';

export default function Faq() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    if (!isSupabaseConfigured) { setLoading(false); return; }
    fetchFaqs().then(setItems).catch(() => {}).finally(() => setLoading(false));
  }, []);
  return (
    <SiteLayout>
      <section className="page-hero"><small>FAQ</small><h1>Pertanyaan <em>umum</em></h1></section>
      <section className="sec" style={{ paddingTop: 40 }}>
        {loading ? <p className="empty">Memuat…</p> : items.length ? (
          <div className="faq">{items.map((f) => <details key={f.id}><summary>{f.question}</summary><p>{f.answer}</p></details>)}</div>
        ) : <p className="empty">Belum ada FAQ.</p>}
      </section>
    </SiteLayout>
  );
}
