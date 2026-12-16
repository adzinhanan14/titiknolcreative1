import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';

// Cek sekali apakah provider Google aktif di Supabase (Auth → Providers).
let googleEnabled;
function checkGoogle() {
  if (!googleEnabled) {
    const url = import.meta.env.VITE_SUPABASE_URL, key = import.meta.env.VITE_SUPABASE_ANON_KEY;
    googleEnabled = fetch(`${url}/auth/v1/settings`, { headers: { apikey: key } })
      .then((r) => r.json()).then((j) => Boolean(j?.external?.google)).catch(() => true);
  }
  return googleEnabled;
}

export default function GoogleButton({ next, label = 'Lanjutkan dengan Google', onError }) {
  const { signInWithGoogle } = useAuth();
  const [busy, setBusy] = useState(false);
  const [enabled, setEnabled] = useState(null);
  useEffect(() => { let on = true; checkGoogle().then((v) => on && setEnabled(v)); return () => { on = false; }; }, []);
  const click = async () => {
    setBusy(true);
    const { error } = await signInWithGoogle(next);
    if (error) { setBusy(false); onError?.(error.message); } // jika sukses, browser pindah ke Google
  };
  if (!enabled) return null;
  return (
    <button type="button" className="auth-social" onClick={click} disabled={busy}>
      <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
        <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z"/>
        <path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.5 5.8c4.4-4.1 7.1-10.1 7.1-17.5z"/>
        <path fill="#FBBC05" d="M10.5 28.7A14.5 14.5 0 0 1 9.5 24c0-1.6.3-3.2.8-4.7l-7.9-6.1A24 24 0 0 0 0 24c0 3.9.9 7.5 2.6 10.8l7.9-6.1z"/>
        <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.5-5.8c-2.1 1.4-4.9 2.3-8.4 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z"/>
      </svg>
      <span>{busy ? 'Mengarahkan ke Google…' : label}</span>
    </button>
  );
}
