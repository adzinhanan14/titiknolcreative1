import { Link } from 'react-router-dom';
import { Lock, Home, ArrowLeft } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function Unauthorized() {
  const { isAdmin, isCustomer, signOut } = useAuth();

  return (
    <div className="auth-page">
      <div className="auth-container unauthorized">
        <div className="unauthorized-icon">
          <Lock size={64} />
        </div>
        <h1>Access Denied</h1>
        <p>You don't have permission to access this page.</p>
        <p className="unauthorized-hint">
          Your current role: <strong>{isAdmin ? 'Administrator' : isCustomer ? 'Customer' : 'Guest'}</strong>
        </p>
        <div className="unauthorized-actions">
          <Link to={isAdmin ? '/admin' : isCustomer ? '/dashboard' : '/'} className="btn-primary">
            <Home size={18} />
            Go to Dashboard
          </Link>
          <Link to="/" className="btn-secondary">
            <ArrowLeft size={18} />
            Back to Home
          </Link>
          {isAdmin || isCustomer ? (
            <button onClick={signOut} className="btn-ghost">
              Sign out and switch account
            </button>
          ) : (
            <Link to="/login" className="btn-ghost">
              Sign in with different account
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}