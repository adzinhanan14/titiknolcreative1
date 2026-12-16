import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Mail, Loader2, CheckCircle, AlertCircle, RotateCcw } from 'lucide-react';
import { supabase, isSupabaseConfigured } from '../lib/supabase';

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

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
    setLoading(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/auth/reset-password`,
      });
      if (error) throw error;
      setError('Reset email sent again!');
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
          <Link to="/" className="brand" aria-label="Back to home">
            <img className="auth-logo" src="/landing/logo.png" alt="titiknol creative" width="1200" height="222" />
          </Link>
          <h1>{sent ? 'Check your email' : 'Forgot password?'}</h1>
          <p>
            {sent
              ? `We've sent a password reset link to <strong>${email}</strong>`
              : "Enter your email and we'll send you a link to reset your password"}
          </p>
        </div>

        {sent ? (
          <div className="auth-success" role="status">
            <div className="success-icon">
              <CheckCircle size={48} />
            </div>
            <h2>Email sent!</h2>
            <p>Check your inbox for the password reset link.</p>
            <p className="form-hint">The link expires in 1 hour for security.</p>

            <button
              className="auth-secondary"
              onClick={handleResend}
              disabled={loading}
            >
              {loading ? (
                <>
                  <Loader2 size={18} className="spinner" />
                  Sending...
                </>
              ) : (
                <>
                  <RotateCcw size={18} />
                  Resend email
                </>
              )}
            </button>

            <p className="auth-footer">
              <Link to="/login">Back to sign in</Link>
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
                    placeholder="you@example.com"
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
                    Sending...
                  </>
                ) : (
                  'Send reset link'
                )}
              </button>
            </form>

            <p className="auth-footer">
              Remember your password? <Link to="/login">Sign in</Link>
            </p>
          </>
        )}
      </div>
    </div>
  );
}