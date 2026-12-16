import { useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Loader2, CheckCircle, AlertCircle } from 'lucide-react';
import { supabase, isSupabaseConfigured } from '../lib/supabase';

export default function AuthCallback() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  useEffect(() => {
    const handleCallback = async () => {
      if (!isSupabaseConfigured) {
        navigate('/login');
        return;
      }

      const error = searchParams.get('error');
      const errorDescription = searchParams.get('error_description');

      if (error) {
        console.error('Auth error:', error, errorDescription);
        navigate(`/login?error=${encodeURIComponent(errorDescription || error)}`);
        return;
      }

      const code = searchParams.get('code');
      const type = searchParams.get('type');

      if (code) {
        const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
        if (exchangeError) {
          navigate(`/login?error=${encodeURIComponent(exchangeError.message)}`);
          return;
        }
      }

      const { data: { session } } = await supabase.auth.getSession();
      if (session?.user) {
        const { data: profile } = await supabase
          .from('profiles')
          .select('role')
          .eq('id', session.user.id)
          .single();

        if (type === 'signup' || type === 'email_change') {
          navigate('/auth/verify-email');
        } else if (profile?.role === 'admin') {
          navigate('/admin');
        } else {
          const next = sessionStorage.getItem('auth_next');
          sessionStorage.removeItem('auth_next');
          navigate(next && next.startsWith('/') ? next : '/dashboard');
        }
      } else {
        navigate('/login');
      }
    };

    handleCallback();
  }, [navigate, searchParams]);

  return (
    <div className="auth-page">
      <div className="auth-container callback">
        <Loader2 size={40} className="spinner large" />
        <h2>Menyelesaikan proses masuk...</h2>
        <p>Mohon tunggu, kami sedang memverifikasi akunmu</p>
      </div>
    </div>
  );
}