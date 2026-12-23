import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Loader2 } from 'lucide-react';

export function ProtectedRoute({ children, allowedRoles = ['customer', 'admin'] }) {
  const { user, loading, isAdmin, isCustomer, signedOut } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="loading-screen" role="status" aria-label="Memeriksa sesi login">
        <Loader2 size={32} className="spinner" />
        <p>Memeriksa sesi login...</p>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={signedOut ? null : { from: location }} replace />;
  }

  const hasAccess = allowedRoles.some(role => {
    if (role === 'admin') return isAdmin;
    if (role === 'customer') return isCustomer;
    return false;
  });

  if (!hasAccess) {
    return <Navigate to="/unauthorized" replace />;
  }

  return children;
}

export function PublicRoute({ children }) {
  const { user, loading, isAdmin } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="loading-screen" role="status" aria-label="Memeriksa sesi login">
        <Loader2 size={32} className="spinner" />
        <p>Memuat...</p>
      </div>
    );
  }

  if (user) {
    const f = location.state?.from;
    const back = f ? `${f.pathname}${f.search || ''}` : null;
    return <Navigate to={isAdmin ? '/admin' : back || '/dashboard'} replace />;
  }

  return children;
}