import { lazy, Suspense } from 'react';
import { Loader2 } from 'lucide-react';
import { BrowserRouter, Routes, Route, Navigate, Outlet } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ProtectedRoute, PublicRoute } from './components/ProtectedRoute';
import Home from './pages/Home';
import Login from './pages/Login';
import Register from './pages/Register';
import VerifyEmail from './pages/VerifyEmail';
import AuthCallback from './pages/AuthCallback';
import ForgotPassword from './pages/ForgotPassword';
import ResetPassword from './pages/ResetPassword';
import Unauthorized from './pages/Unauthorized';
import NotFound from './pages/NotFound';
import About from './pages/About';
import Portfolio from './pages/Portfolio';
import Services from './pages/Services';
import Contact from './pages/Contact';
import AdminLayout from './components/AdminLayout';
import AppShell from './components/AppShell';
import Seo from './components/Seo';
import './styles.css';
import './app.css';
import './theme.css';
import './ui.css';

// Halaman dashboard & admin dimuat terpisah (code-splitting) agar beranda lebih cepat.
const Terms = lazy(() => import('./pages/Legal').then((m) => ({ default: m.Terms })));
const Privacy = lazy(() => import('./pages/Legal').then((m) => ({ default: m.Privacy })));
const CustomerDashboard = lazy(() => import('./pages/CustomerDashboard'));
const AdminDashboard = lazy(() => import('./pages/AdminDashboard'));
const NewBooking = lazy(() => import('./pages/NewBooking'));
const BookingDetail = lazy(() => import('./pages/BookingDetail'));
const Invoice = lazy(() => import('./pages/Invoice'));
const AdminBookings = lazy(() => import('./pages/AdminBookings'));
const AdminSchedule = lazy(() => import('./pages/AdminSchedule'));
const AdminServices = lazy(() => import('./pages/AdminServices'));
const AdminPayments = lazy(() => import('./pages/AdminPayments'));
const AdminCustomers = lazy(() => import('./pages/AdminCustomers'));
const AdminContent = lazy(() => import('./pages/AdminContent'));
const AdminTeam = lazy(() => import('./pages/AdminTeam'));
const AdminReports = lazy(() => import('./pages/AdminReports'));

function PageLoading() {
  return <div className="loading-screen" role="status"><Loader2 size={32} className="spinner" /><p>Memuat halaman...</p></div>;
}

// Layout route harus merender <Outlet /> agar halaman anaknya tampil.
function PublicLayout() {
  return <PublicRoute><Outlet /></PublicRoute>;
}
function PrivateLayout({ allowedRoles }) {
  return <ProtectedRoute allowedRoles={allowedRoles}><Outlet /></ProtectedRoute>;
}

export default function App() {
  return (
    <BrowserRouter>
      <Seo />
      <AuthProvider>
        <Suspense fallback={<PageLoading />}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/tentang" element={<About />} />
          <Route path="/portofolio" element={<Portfolio />} />
          <Route path="/harga" element={<Navigate to="/layanan" replace />} />
          <Route path="/kontak" element={<Contact />} />
          <Route path="/ketentuan" element={<Terms />} />
          <Route path="/privasi" element={<Privacy />} />
          <Route path="/layanan" element={<Services />} />
          <Route path="/layanan/:id" element={<Services />} />

          <Route element={<PublicLayout />}>
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
          </Route>

          {/* Halaman ini justru dibuka SAAT link email membuat sesi login,
              jadi tidak boleh dibungkus PublicRoute (yang mengalihkan user login ke /dashboard). */}
          <Route path="/auth/verify-email" element={<VerifyEmail />} />
          <Route path="/auth/callback" element={<AuthCallback />} />
          <Route path="/auth/reset-password" element={<ResetPassword />} />

          <Route element={<PrivateLayout allowedRoles={['customer']} />}>
            <Route element={<AppShell />}>
              <Route path="/dashboard" element={<CustomerDashboard />} />
              <Route path="/book/new" element={<NewBooking />} />
              <Route path="/booking/:id" element={<BookingDetail />} />
            </Route>
            <Route path="/booking/:id/invoice" element={<Invoice />} />
          </Route>

          <Route element={<PrivateLayout allowedRoles={['admin']} />}>
            <Route element={<AdminLayout />}>
              <Route path="/admin" element={<AdminDashboard />} />
              <Route path="/admin/pesanan" element={<AdminBookings />} />
              <Route path="/admin/jadwal" element={<AdminSchedule />} />
              <Route path="/admin/tim" element={<AdminTeam />} />
              <Route path="/admin/layanan" element={<AdminServices />} />
              <Route path="/admin/pembayaran" element={<AdminPayments />} />
              <Route path="/admin/pelanggan" element={<AdminCustomers />} />
              <Route path="/admin/konten" element={<AdminContent />} />
              <Route path="/admin/laporan" element={<AdminReports />} />
            </Route>
          </Route>

          <Route path="/unauthorized" element={<Unauthorized />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
        </Suspense>
      </AuthProvider>
    </BrowserRouter>
  );
}
