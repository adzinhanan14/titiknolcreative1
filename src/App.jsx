import { BrowserRouter, Routes, Route, Navigate, Outlet } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ProtectedRoute, PublicRoute } from './components/ProtectedRoute';
import Home from './pages/Home';
import ServicesCatalog from './pages/ServicesCatalog';
import ServiceDetail from './pages/ServiceDetail';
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
import './styles.css';

// Layout route harus merender <Outlet /> agar halaman anaknya tampil.
function PublicLayout() {
  return <PublicRoute><Outlet /></PublicRoute>;
}
function PrivateLayout({ allowedRoles }) {
  return <ProtectedRoute allowedRoles={allowedRoles}><Outlet /></ProtectedRoute>;
}

const Placeholder = ({ children }) => <div className="page-placeholder">{children}</div>;

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/layanan" element={<ServicesCatalog />} />
          <Route path="/layanan/:id" element={<ServiceDetail />} />

          <Route element={<PublicLayout />}>
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/auth/verify-email" element={<VerifyEmail />} />
            <Route path="/auth/callback" element={<AuthCallback />} />
            <Route path="/auth/reset-password" element={<ResetPassword />} />
          </Route>

          <Route element={<PrivateLayout allowedRoles={['customer']} />}>
            <Route path="/dashboard" element={<CustomerDashboard />} />
            <Route path="/book/new" element={<NewBooking />} />
            <Route path="/booking/:id" element={<BookingDetail />} />
          </Route>

          <Route element={<PrivateLayout allowedRoles={['admin']} />}>
            <Route path="/admin" element={<AdminDashboard />} />
            <Route path="/admin/bookings" element={<Placeholder>Admin Bookings Page</Placeholder>} />
            <Route path="/admin/packages" element={<Placeholder>Admin Packages Page</Placeholder>} />
            <Route path="/admin/users" element={<Placeholder>Admin Users Page</Placeholder>} />
            <Route path="/admin/payments" element={<Placeholder>Admin Payments Page</Placeholder>} />
          </Route>

          <Route path="/unauthorized" element={<Unauthorized />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
