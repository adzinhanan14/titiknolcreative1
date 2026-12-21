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
        <h1>Akses ditolak</h1>
        <p>Akunmu tidak punya izin untuk membuka halaman ini.</p>
        <p className="unauthorized-hint">
          Peranmu saat ini: <strong>{isAdmin ? 'Admin' : isCustomer ? 'Pelanggan' : 'Tamu'}</strong>
        </p>
        <div className="unauthorized-actions">
          <Link to={isAdmin ? '/admin' : isCustomer ? '/dashboard' : '/'} className="btn-primary">
            <Home size={18} />
            Ke dashboard
          </Link>
          <Link to="/" className="btn-secondary">
            <ArrowLeft size={18} />
            Kembali ke beranda
          </Link>
          {isAdmin || isCustomer ? (
            <button onClick={signOut} className="btn-ghost">
              Keluar dan ganti akun
            </button>
          ) : (
            <Link to="/login" className="btn-ghost">
              Masuk dengan akun lain
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}