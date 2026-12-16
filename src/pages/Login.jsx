import { useState } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { Eye, EyeOff, Loader2, Mail, Lock, AlertCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import GoogleButton from '../components/GoogleButton';
const fullPath = (l) => (l ? `${l.pathname}${l.search || ''}` : null);
// Pesan error Supabase Auth → Bahasa Indonesia
const loginMessage = (m = '') => {
  if (/invalid login credentials/i.test(m)) return 'Email atau kata sandi salah.';
  if (/email not confirmed/i.test(m)) return 'Email belum dikonfirmasi. Buka tautan verifikasi yang kami kirim ke emailmu.';
  if (/missing email|missing password/i.test(m)) return 'Isi email dan kata sandi terlebih dahulu.';
  if (/rate limit|too many/i.test(m)) return 'Terlalu banyak percobaan. Tunggu beberapa menit lalu coba lagi.';
  if (/failed to fetch|network/i.test(m)) return 'Tidak dapat terhubung ke server. Periksa koneksi internet.';
  return m;
};

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const { signIn, error: authError, setError } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [formError, setFormError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    setLoading(true);

    if (!email.trim() || !password) {
      setFormError('Isi email dan kata sandi terlebih dahulu.');
      setLoading(false);
      return;
    }
    const { error, role } = await signIn(email.trim(), password);
    if (error) {
      setFormError(loginMessage(error.message));
    } else {
      const back = fullPath(location.state?.from);
      navigate(role === 'admin' ? '/admin' : back || '/dashboard', { replace: true });
    }
    setLoading(false);
  };

  return (
    <div className="auth-page">
      <div className="auth-container">
        <div className="auth-header">
          <Link to="/" className="brand" aria-label="Kembali ke beranda">
            <img className="auth-logo" src="/landing/logo.png" alt="titiknol creative" width="1200" height="222" />
          </Link>
          <h1>Selamat datang kembali</h1>
          <p>Masuk untuk melanjutkan pemesanan dan memantau pesananmu</p>
        </div>

        {(authError || formError) && (
          <div className="auth-alert" role="alert">
            <AlertCircle size={18} />
            <span>{formError || authError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="auth-form" noValidate>
          <div className="form-group">
            <label htmlFor="email">Email</label>
            <div className="input-wrapper">
              <Mail size={18} className="input-icon" />
              <input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="kamu@contoh.com"
                required
                autoComplete="email"
                disabled={loading}
              />
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="password">Kata sandi</label>
            <div className="input-wrapper">
              <Lock size={18} className="input-icon" />
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                required
                autoComplete="current-password"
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

          <div className="form-options">
            <label className="checkbox-wrapper">
              <input type="checkbox" />
              <span>Ingat saya</span>
            </label>
            <Link to="/forgot-password" className="forgot-link">Lupa kata sandi?</Link>
          </div>

          <button type="submit" className="auth-submit" disabled={loading}>
            {loading ? (
              <>
                <Loader2 size={18} className="spinner" />
                Masuk...
              </>
            ) : (
              'Masuk'
            )}
          </button>
        </form>

        <div className="auth-divider">
          <span>atau</span>
        </div>

        <GoogleButton next={fullPath(location.state?.from)} label="Masuk dengan Google" onError={setFormError} />

        <p className="auth-footer">
          Belum punya akun? <Link to="/register">Daftar</Link>
        </p>
      </div>
    </div>
  );
}

import { supabase } from '../lib/supabase';