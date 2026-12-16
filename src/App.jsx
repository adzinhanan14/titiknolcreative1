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
import CustomerDashboard from './pages/CustomerDashboard';
import AdminDashboard from './pages/AdminDashboard';
import NewBooking from './pages/NewBooking';
import BookingDetail from './pages/BookingDetail';
import Unauthorized from './pages/Unauthorized';
import About from './pages/About';
import Portfolio from './pages/Portfolio';
import Services from './pages/Services';
import Contact from './pages/Contact';
import Invoice from './pages/Invoice';
import AdminLayout from './components/AdminLayout';
import AppShell from './components/AppShell';
import AdminBookings from './pages/AdminBookings';
import AdminSchedule from './pages/AdminSchedule';
import AdminServices from './pages/AdminServices';
import AdminPayments from './pages/AdminPayments';
import AdminCustomers from './pages/AdminCustomers';
import AdminContent from './pages/AdminContent';
import AdminReports from './pages/AdminReports';
import './styles.css';
import './app.css';
import './theme.css';
import './ui.css';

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
      <AuthProvider>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/tentang" element={<About />} />
          <Route path="/portofolio" element={<Portfolio />} />
          <Route path="/harga" element={<Navigate to="/layanan" replace />} />
          <Route path="/kontak" element={<Contact />} />
          <Route path="/layanan" element={<Services />} />
          <Route path="/layanan/:id" element={<Services />} />

          <Route element={<PublicLayout />}>
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/auth/verify-email" element={<VerifyEmail />} />
            <Route path="/auth/callback" element={<AuthCallback />} />
            <Route path="/auth/reset-password" element={<ResetPassword />} />
          </Route>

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
              <Route path="/admin/layanan" element={<AdminServices />} />
              <Route path="/admin/pembayaran" element={<AdminPayments />} />
              <Route path="/admin/pelanggan" element={<AdminCustomers />} />
              <Route path="/admin/konten" element={<AdminContent />} />
              <Route path="/admin/laporan" element={<AdminReports />} />
            </Route>
          </Route>

          <Route path="/unauthorized" element={<Unauthorized />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
