import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Mail, Loader2, CheckCircle, AlertCircle, RotateCcw } from 'lucide-react';
import { supabase, isSupabaseConfigured } from '../lib/supabase';

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/auth/reset-password`,
      });
      if (error) throw error;
      setSent(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    setError('');
    setInfo('');
    setLoading(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/auth/reset-password`,
      });
      if (error) throw error;
      setInfo('Email reset sudah dikirim ulang.');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-container">
        <div className="auth-header">
          <Link to="/" className="brand" aria-label="Kembali ke beranda">
            <img className="auth-logo" src="/landing/logo.png" alt="titiknol creative" width="1200" height="222" />
          </Link>
          <h1>{sent ? 'Cek email kamu' : 'Lupa kata sandi?'}</h1>
          <p>
            {sent
              ? <>Link reset kata sandi sudah dikirim ke <strong>{email}</strong></>
              : 'Masukkan email akunmu, kami kirimkan link untuk mengatur ulang kata sandi'}
          </p>
        </div>

        {sent ? (
          <div className="auth-success" role="status">
            <div className="success-icon">
              <CheckCircle size={48} />
            </div>
            <h2>Email terkirim!</h2>
            <p>Cek kotak masuk (dan folder spam) untuk link reset kata sandi.</p>
            <p className="form-hint">Demi keamanan, link berlaku 1 jam.</p>
            {info && <p className="form-hint" role="status">{info}</p>}
            {error && <p className="form-hint" role="alert">{error}</p>}

            <button
              className="auth-secondary"
              onClick={handleResend}
              disabled={loading}
            >
              {loading ? (
                <>
                  <Loader2 size={18} className="spinner" />
                  Mengirim...
                </>
              ) : (
                <>
                  <RotateCcw size={18} />
                  Kirim ulang email
                </>
              )}
            </button>

            <p className="auth-footer">
              <Link to="/login">Kembali ke halaman masuk</Link>
            </p>
          </div>
        ) : (
          <>
            {error && (
              <div className="auth-alert" role="alert">
                <AlertCircle size={18} />
                <span>{error}</span>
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

              <button type="submit" className="auth-submit" disabled={loading}>
                {loading ? (
                  <>
                    <Loader2 size={18} className="spinner" />
                    Mengirim...
                  </>
                ) : (
                  'Kirim link reset'
                )}
              </button>
            </form>

            <p className="auth-footer">
              Ingat kata sandimu? <Link to="/login">Masuk</Link>
            </p>
          </>
        )}
      </div>
    </div>
  );
}