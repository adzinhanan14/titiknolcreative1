import { NavLink, Outlet, Link } from 'react-router-dom';
import { LogOut, Globe } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import '../app.css';

const LINKS = [
  ['/admin', 'Ringkasan', true], ['/admin/pesanan', 'Pesanan'], ['/admin/jadwal', 'Jadwal'], ['/admin/tim', 'Tim'],
  ['/admin/layanan', 'Layanan & Paket'], ['/admin/pembayaran', 'Pembayaran'],
  ['/admin/pelanggan', 'Pelanggan'], ['/admin/konten', 'Konten'], ['/admin/laporan', 'Laporan'],
];

export default function AdminLayout() {
  const { profile, user, signOut } = useAuth();
  return (
    <div className="dashboard admin-dashboard">
      <header className="dashboard-header">
        <div className="header-left"><h1>Admin</h1><span className="role-badge admin">Administrator</span></div>
        <div className="header-right">
          <Link to="/" className="btn-secondary small"><Globe size={14} /> Lihat situs</Link>
          <span className="user-name">{profile?.full_name || user?.email}</span>
          <button className="btn-icon" onClick={signOut} aria-label="Keluar"><LogOut size={20} /></button>
        </div>
      </header>
      <nav className="adm-nav" aria-label="Menu admin">
        {LINKS.map(([to, label, end]) => <NavLink key={to} to={to} end={end} className={({ isActive }) => (isActive ? 'on' : '')}>{label}</NavLink>)}
      </nav>
      <main className="dashboard-main"><Outlet /></main>
    </div>
  );
}
