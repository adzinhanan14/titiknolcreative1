import { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Loader2, Mail, CheckCircle, AlertCircle, RefreshCw } from 'lucide-react';
import { supabase, isSupabaseConfigured } from '../lib/supabase';

export default function VerifyEmail() {
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState(location.state?.email || '');
  const [loading, setLoading] = useState(false);
  const [verified, setVerified] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [resendLoading, setResendLoading] = useState(false);

  useEffect(() => {
    if (!email && isSupabaseConfigured) {
      supabase.auth.getSession().then(({ data: { session } }) => {
        if (session?.user?.email) {
          setEmail(session.user.email);
        }
      });
    }
  }, [email]);

  const checkVerification = async () => {
    if (!isSupabaseConfigured) return;
    setLoading(true);
    setError('');
    setInfo('');
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.user) {
        // Setelah daftar dengan konfirmasi email, belum ada sesi di tab ini.
        // Link di email langsung memasukkan pengguna; bila dibuka di tempat lain, cukup masuk manual.
        setInfo('Sudah klik link di email? Silakan masuk dengan email dan kata sandimu.');
        return;
      }
      await supabase.auth.refreshSession();
      const { data: { user } } = await supabase.auth.getUser();
      if (user?.email_confirmed_at) {
        setVerified(true);
        setTimeout(() => navigate('/dashboard'), 1500);
      } else {
        setError('Email belum terverifikasi. Cek kotak masuk emailmu.');
      }
    } catch {
      setError('Gagal memeriksa status verifikasi. Coba lagi.');
    } finally {
      setLoading(false);
    }
  };

  const resendEmail = async () => {
    if (!email) return;
    setResendLoading(true);
    setError('');
    setInfo('');
    try {
      const { error } = await supabase.auth.resend({
        type: 'signup',
        email,
        options: { emailRedirectTo: `${window.location.origin}/auth/callback` },
      });
      if (error) throw error;
      setInfo('Email verifikasi sudah dikirim ulang. Cek kotak masukmu.');
    } catch (err) {
      setError(err.message);
    }
    setResendLoading(false);
  };

  return (
    <div className="auth-page">
      <div className="auth-container">
        <div className="auth-header">
          <h1>Verifikasi emailmu</h1>
          <p>
            Kami sudah mengirim link verifikasi ke{' '}
            <strong>{email || 'emailmu'}</strong>
          </p>
        </div>

        {verified && (
          <div className="auth-success" role="status">
            <div className="success-icon">
              <CheckCircle size={48} />
            </div>
            <h2>Email terverifikasi!</h2>
            <p>Mengalihkan ke dashboard...</p>
            <Loader2 size={24} className="spinner" />
          </div>
        )}

        {!verified && (
          <>
            {error && (
              <div className="auth-alert" role="alert">
                <AlertCircle size={18} />
                <span>{error}</span>
              </div>
            )}
            {info && (
              <div className="auth-alert" role="status">
                <Mail size={18} />
                <span>{info}</span>
              </div>
            )}

            <div className="verify-content">
              <div className="verify-icon">
                <Mail size={48} />
              </div>

              <div className="verify-steps">
                <h3>Langkah berikutnya</h3>
                <ol>
                  <li>Buka kotak masuk emailmu (cek juga folder Spam)</li>
                  <li>Klik link verifikasi di email tersebut</li>
                  <li>Kamu akan otomatis masuk ke dashboard</li>
                </ol>
              </div>

              <button
                className="auth-submit"
                onClick={checkVerification}
                disabled={loading}
              >
                {loading ? (
                  <>
                    <Loader2 size={18} className="spinner" />
                    Memeriksa...
                  </>
                ) : (
                  'Saya sudah verifikasi'
                )}
              </button>

              <button
                className="auth-secondary"
                onClick={resendEmail}
                disabled={resendLoading || !email}
              >
                {resendLoading ? (
                  <>
                    <Loader2 size={18} className="spinner" />
                    Mengirim...
                  </>
                ) : (
                  <>
                    <RefreshCw size={18} />
                    Kirim ulang email
                  </>
                )}
              </button>

              <p className="verify-note">
                Tidak menerima email? Cek folder Spam atau{' '}
                <button onClick={resendEmail} disabled={resendLoading || !email} className="link-button">
                  minta link baru
                </button>
              </p>
            </div>
          </>
        )}

        <p className="auth-footer">
          <button onClick={() => navigate('/login')} className="link-button">
            Kembali ke halaman masuk
          </button>
        </p>
      </div>
    </div>
  );
}
