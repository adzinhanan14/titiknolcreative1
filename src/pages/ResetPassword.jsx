import { useState, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Eye, EyeOff, Loader2, Lock, CheckCircle, AlertCircle } from 'lucide-react';
import { supabase, isSupabaseConfigured } from '../lib/supabase';

export default function ResetPassword() {
  const [searchParams] = useSearchParams();
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [validToken, setValidToken] = useState(null);

  // Link reset dari Supabase bisa datang dalam 3 bentuk:
  //  1) ?token_hash=...&type=recovery (template email kustom)  → verifyOtp
  //  2) ?code=...                     (alur PKCE)               → exchangeCodeForSession
  //  3) #access_token=...&type=recovery (alur implicit, bawaan) → sesi dibuat otomatis oleh supabase-js
  useEffect(() => {
    if (!isSupabaseConfigured) { setValidToken(false); setError('Supabase belum dikonfigurasi.'); return; }
    let done = false;
    const ok = () => { if (!done) { done = true; setValidToken(true); } };
    const fail = () => { if (!done) { done = true; setValidToken(false); setError('Link reset tidak valid atau sudah kedaluwarsa. Silakan minta link baru.'); } };

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY' && session) ok();
    });

    (async () => {
      const tokenHash = searchParams.get('token_hash');
      const code = searchParams.get('code');
      if (tokenHash) {
        const { data, error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type: 'recovery' });
        return error || !data.user ? fail() : ok();
      }
      if (code) {
        const { error } = await supabase.auth.exchangeCodeForSession(code);
        if (!error) return ok();
        // supabase-js mungkin sudah menukar kode ini otomatis; cek sesinya
      }
      // beri waktu supabase-js membaca token dari URL (#access_token)
      for (let i = 0; i < 10 && !done; i++) {
        const { data: { session } } = await supabase.auth.getSession();
        if (session) return ok();
        await new Promise((r) => setTimeout(r, 300));
      }
      fail();
    })();

    return () => { done = true; subscription.unsubscribe(); };
  }, [searchParams]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (password.length < 8) {
      setError('Kata sandi minimal 8 karakter');
      return;
    }
    if (password !== confirmPassword) {
      setError('Konfirmasi kata sandi tidak sama');
      return;
    }

    setLoading(true);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      await supabase.auth.signOut(); // minta masuk ulang dengan kata sandi baru
      setSuccess(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  if (validToken === false) {
    return (
      <div className="auth-page">
        <div className="auth-container">
          <div className="auth-header">
            <Link to="/" className="brand">
              <img className="auth-logo" src="/landing/logo.png" alt="titiknol creative" width="1200" height="222" />
            </Link>
            <h1>Link tidak valid</h1>
          </div>
          <div className="auth-alert" role="alert">
            <AlertCircle size={18} />
            <span>{error}</span>
          </div>
          <p className="auth-footer">
            <Link to="/forgot-password">Minta link reset baru</Link>
          </p>
        </div>
      </div>
    );
  }

  if (validToken === null) {
    return (
      <div className="auth-page">
        <div className="auth-container callback">
          <Loader2 size={40} className="spinner large" />
          <h2>Memeriksa link reset...</h2>
        </div>
      </div>
    );
  }

  if (success) {
    return (
      <div className="auth-page">
        <div className="auth-container">
          <div className="auth-header">
            <Link to="/" className="brand">
              <img className="auth-logo" src="/landing/logo.png" alt="titiknol creative" width="1200" height="222" />
            </Link>
          </div>
          <div className="auth-success" role="status">
            <div className="success-icon">
              <CheckCircle size={48} />
            </div>
            <h2>Kata sandi diperbarui!</h2>
            <p>Kata sandimu berhasil diganti.</p>
            <Link to="/login" className="auth-submit">
              Masuk dengan kata sandi baru
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="auth-page">
      <div className="auth-container">
        <div className="auth-header">
          <Link to="/" className="brand" aria-label="Kembali ke beranda">
            <img className="auth-logo" src="/landing/logo.png" alt="titiknol creative" width="1200" height="222" />
          </Link>
          <h1>Atur ulang kata sandi</h1>
          <p>Masukkan kata sandi barumu di bawah ini</p>
        </div>

        {error && (
          <div className="auth-alert" role="alert">
            <AlertCircle size={18} />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="auth-form" noValidate>
          <div className="form-group">
            <label htmlFor="password">Kata sandi baru</label>
            <div className="input-wrapper">
              <Lock size={18} className="input-icon" />
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                required
                autoComplete="new-password"
                disabled={loading}
              />
              <button
                type="button"
                className="toggle-password"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="confirmPassword">Ulangi kata sandi baru</label>
            <div className="input-wrapper">
              <Lock size={18} className="input-icon" />
              <input
                id="confirmPassword"
                type={showPassword ? 'text' : 'password'}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="••••••••"
                required
                autoComplete="new-password"
                disabled={loading}
              />
            </div>
          </div>

          <button type="submit" className="auth-submit" disabled={loading}>
            {loading ? (
              <>
                <Loader2 size={18} className="spinner" />
                Menyimpan...
              </>
            ) : (
              'Simpan kata sandi'
            )}
          </button>
        </form>

        <p className="auth-footer">
          <Link to="/login">Kembali ke halaman masuk</Link>
        </p>
      </div>
    </div>
  );
}