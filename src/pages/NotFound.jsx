import { Link } from 'react-router-dom';
import { SearchX, Home, ArrowLeft } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function NotFound() {
  const { isAdmin, isCustomer } = useAuth();
  return (
    <div className="auth-page">
      <div className="auth-container unauthorized">
        <div className="unauthorized-icon"><SearchX size={64} /></div>
        <h1>Halaman tidak ditemukan</h1>
        <p>Alamat yang kamu buka tidak ada atau sudah dipindahkan.</p>
        <div className="unauthorized-actions">
          <Link to="/" className="btn-primary"><Home size={18} /> Ke beranda</Link>
          {(isAdmin || isCustomer) && (
            <Link to={isAdmin ? '/admin' : '/dashboard'} className="btn-secondary"><ArrowLeft size={18} /> Ke dashboard</Link>
          )}
        </div>
      </div>
    </div>
  );
}
