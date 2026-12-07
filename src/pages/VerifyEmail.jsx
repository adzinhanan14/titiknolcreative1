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
  const [resendLoading, setResendLoading] = useState(false);

  useEffect(() => {
    if (!email && isSupabaseConfigured) {
      supabase.auth.getSession().then(({ data: { session } }) => {
        if (session?.user?.email) {
          setEmail(session.user.email);
        }
      });
    }
  }, []);

  const checkVerification = async () => {
    if (!isSupabaseConfigured) return;
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.user) {
        await supabase.auth.refreshSession();
        const { data: { user } } = await supabase.auth.getUser();
        if (user?.email_confirmed_at) {
          setVerified(true);
          setTimeout(() => navigate('/dashboard'), 1500);
        } else {
          setError('Email not yet verified. Please check your inbox.');
        }
      }
    } catch (err) {
      setError('Failed to check verification status');
    }
  };

  const resendEmail = async () => {
    if (!email) return;
    setResendLoading(true);
    setError('');
    try {
      const { error } = await supabase.auth.resend({
        type: 'signup',
        email,
        options: { emailRedirectTo: `${window.location.origin}/auth/callback` },
      });
      if (error) throw error;
      setError('Verification email sent! Please check your inbox.');
    } catch (err) {
      setError(err.message);
    }
    setResendLoading(false);
  };

  return (
    <div className="auth-page">
      <div className="auth-container">
        <div className="auth-header">
          <h1>Verify your email</h1>
          <p>We've sent a verification link to <strong>{email}</strong></p>
        </div>

        {verified && (
          <div className="auth-success" role="status">
            <div className="success-icon">
              <CheckCircle size={48} />
            </div>
            <h2>Email verified!</h2>
            <p>Redirecting to dashboard...</p>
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

            <div className="verify-content">
              <div className="verify-icon">
                <Mail size={48} />
              </div>

              <div className="verify-steps">
                <h3>What's next?</h3>
                <ol>
                  <li>Check your inbox (and spam folder)</li>
                  <li>Click the verification link in the email</li>
                  <li>Return here and click "I've verified"</li>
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
                    Checking...
                  </>
                ) : (
                  "I've verified my email"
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
                    Sending...
                  </>
                ) : (
                  <>
                    <RefreshCw size={18} />
                    Resend email
                  </>
                )}
              </button>

              <p className="verify-note">
                Didn't receive the email? Check your spam folder or{' '}
                <button onClick={resendEmail} disabled={resendLoading} className="link-button">
                  request a new one
                </button>
              </p>
            </div>
          </>
        )}

        <p className="auth-footer">
          <button onClick={() => navigate('/login')} className="link-button">
            Back to sign in
          </button>
        </p>
      </div>
    </div>
  );
}