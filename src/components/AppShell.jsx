import { Link, NavLink, Outlet } from 'react-router-dom';
import { LogOut } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const NAV = [['/dashboard', 'Pesanan saya'], ['/book/new', 'Pesan sesi'], ['/layanan', 'Layanan & harga']];

/** Kerangka halaman pelanggan: bar atas tipis (logo · navigasi · akun) + konten. */
export default function AppShell({ children }) {
  const { profile, user, signOut } = useAuth();
  const name = profile?.full_name || user?.email || '';
  const initial = (name.trim()[0] || '?').toUpperCase();
  return (
    <div className="app-shell">
      <header className="app-bar">
        <Link to="/" className="app-logo" aria-label="titiknol creative, beranda"><img src="/landing/logo.png" alt="" width="1200" height="222" /></Link>
        <nav className="app-nav" aria-label="Menu akun">
          {NAV.map(([to, label]) => <NavLink key={to} to={to} end className={({ isActive }) => (isActive ? 'on' : '')}>{label}</NavLink>)}
        </nav>
        <div className="app-user">
          <span className="app-avatar" aria-hidden="true">{initial}</span>
          <span className="app-user-name">{name}</span>
          <button type="button" className="app-logout" onClick={signOut} aria-label="Keluar"><LogOut size={16} /></button>
        </div>
      </header>
      <div className="app-body">{children ?? <Outlet />}</div>
    </div>
  );
}
