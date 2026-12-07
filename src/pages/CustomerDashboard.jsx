import { useState, useEffect } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { Calendar, Package, CreditCard, Settings, LogOut, ChevronRight, Star, Image, Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { STATUS_LABEL } from '../lib/api';

export default function CustomerDashboard() {
  const { user, profile, signOut, isAdmin } = useAuth();
  const [bookings, setBookings] = useState([]);
  const [packages, setPackages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('bookings');

  useEffect(() => {
    const fetchData = async () => {
      if (!isSupabaseConfigured || !user) return;
      try {
        const [bookingsRes, packagesRes] = await Promise.all([
          supabase
            .from('bookings')
            .select(`
              *,
              package:service_packages(name, price, duration_minutes)
            `)
            .eq('customer_id', user.id)
            .order('created_at', { ascending: false }),
          supabase
            .from('service_packages')
            .select('*')
            .eq('is_active', true)
            .order('created_at', { ascending: false }),
        ]);
        if (bookingsRes.data) setBookings(bookingsRes.data);
        if (packagesRes.data) setPackages(packagesRes.data);
      } catch (err) {
        console.error('Error fetching data:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [user, profile]);

  const handleSignOut = async () => {
    await signOut();
  };

  const getStatusColor = (status) => {
    const colors = {
      pending: 'status-pending',
      confirmed: 'status-confirmed',
      completed: 'status-completed',
      cancelled: 'status-cancelled',
      paid: 'status-paid',
      expired: 'status-expired',
    };
    return colors[status] || 'status-pending';
  };

  const getPaymentStatusColor = (status) => {
    const colors = {
      unpaid: 'status-unpaid',
      dp_paid: 'status-dp_paid',
      paid: 'status-paid',
      failed: 'status-failed',
      refunded: 'status-refunded',
    };
    return colors[status] || 'status-unpaid';
  };

  const formatDate = (dateStr) => {
    return new Date(dateStr).toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  };

  if (isAdmin) {
    return <Navigate to="/admin" replace />;
  }

  return (
    <div className="dashboard">
      <header className="dashboard-header">
        <div className="header-left">
          <h1>Dashboard</h1>
          <span className="role-badge customer">Customer</span>
        </div>
        <div className="header-right">
          <span className="user-name">{profile?.full_name || user?.email}</span>
          <button className="btn-icon" onClick={handleSignOut} aria-label="Sign out">
            <LogOut size={20} />
          </button>
        </div>
      </header>

      <nav className="dashboard-nav" role="tablist" aria-label="Dashboard sections">
        <button
          role="tab"
          aria-selected={activeTab === 'bookings'}
          onClick={() => setActiveTab('bookings')}
          className={activeTab === 'bookings' ? 'active' : ''}
        >
          <Calendar size={20} />
          <span>My Bookings</span>
        </button>
        <button
          role="tab"
          aria-selected={activeTab === 'packages'}
          onClick={() => setActiveTab('packages')}
          className={activeTab === 'packages' ? 'active' : ''}
        >
          <Package size={20} />
          <span>Services</span>
        </button>
        <button
          role="tab"
          aria-selected={activeTab === 'payments'}
          onClick={() => setActiveTab('payments')}
          className={activeTab === 'payments' ? 'active' : ''}
        >
          <CreditCard size={20} />
          <span>Payments</span>
        </button>
        <button
          role="tab"
          aria-selected={activeTab === 'settings'}
          onClick={() => setActiveTab('settings')}
          className={activeTab === 'settings' ? 'active' : ''}
        >
          <Settings size={20} />
          <span>Settings</span>
        </button>
      </nav>

      <main className="dashboard-main" role="tabpanel">
        {loading ? (
          <div className="loading-state">
            <Loader2 size={32} className="spinner" />
            <p>Loading your data...</p>
          </div>
        ) : activeTab === 'bookings' ? (
          <div className="dashboard-section">
            <div className="section-header">
              <h2>My Bookings</h2>
              <Link to="/book/new" className="btn-primary">
                <Calendar size={18} />
                New Booking
              </Link>
            </div>
            {bookings.length === 0 ? (
              <div className="empty-state">
                <Calendar size={48} />
                <h3>No bookings yet</h3>
                <p>Book your first session with us</p>
                <Link to="/book/new" className="btn-primary">
                  Book Now
                </Link>
              </div>
            ) : (
              <div className="bookings-list">
                {bookings.map(booking => (
                  <article key={booking.id} className="booking-card">
                    <div className="booking-image">
                      {booking.package && (
                        <div className="package-icon">
                          <Image size={24} />
                        </div>
                      )}
                    </div>
                    <div className="booking-details">
                      <div className="booking-title-row">
                        <h3>{booking.package?.name || 'Custom Package'}</h3>
                        <span className={`status-badge ${getStatusColor(booking.status)}`}>
                          {STATUS_LABEL[booking.status] || booking.status}
                        </span>
                      </div>
                      <p className="booking-date">
                        <Calendar size={16} />
                        {formatDate(booking.booking_date)} at {booking.start_time}
                      </p>
                      <p className="booking-price">
                        Total: Rp {booking.total_price.toLocaleString('id-ID')}
                        <span className="dp-info">(DP: Rp {booking.dp_amount.toLocaleString('id-ID')})</span>
                      </p>
                      <div className="booking-status-row">
                        <span className={`payment-status ${getPaymentStatusColor(booking.payment_status)}`}>
                          Payment: {booking.payment_status.replace('_', ' ')}
                        </span>
                        <Link to={`/booking/${booking.id}`} className="btn-secondary small">
                          Lihat detail
                        </Link>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        ) : activeTab === 'packages' ? (
          <div className="dashboard-section">
            <h2>Our Services</h2>
            <div className="packages-grid">
              {packages.map(pkg => (
                <article key={pkg.id} className="package-card">
                  <div className="package-header">
                    <h3>{pkg.name}</h3>
                    <span className="package-price">Rp {pkg.price.toLocaleString('id-ID')}</span>
                  </div>
                  <p className="package-description">{pkg.description}</p>
                  {pkg.duration_minutes && (
                    <p className="package-duration">
                      <Star size={16} /> {pkg.duration_minutes} minutes
                    </p>
                  )}
                  <Link to={`/book/new?package=${pkg.id}`} className="btn-primary">
                    Book This Package
                  </Link>
                </article>
              ))}
            </div>
          </div>
        ) : activeTab === 'payments' ? (
          <div className="dashboard-section">
            <h2>Payment History</h2>
            {bookings.length === 0 ? (
              <div className="empty-state">
                <CreditCard size={48} />
                <h3>No payments yet</h3>
                <p>Your payment history will appear here</p>
              </div>
            ) : (
              <div className="payments-table-container">
                <table className="payments-table">
                  <thead>
                    <tr>
                      <th>Booking</th>
                      <th>Date</th>
                      <th>Amount</th>
                      <th>Type</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {bookings.flatMap(booking =>
                      booking.payments?.map(payment => (
                        <tr key={payment.id}>
                          <td>{booking.package?.name || 'Custom'}</td>
                          <td>{formatDate(payment.paid_at || payment.created_at)}</td>
                          <td>Rp {payment.amount.toLocaleString('id-ID')}</td>
                          <td>{payment.payment_type}</td>
                          <td>
                            <span className={`status-badge ${getPaymentStatusColor(payment.status)}`}>
                              {payment.status}
                            </span>
                          </td>
                        </tr>
                      )) || []
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        ) : (
          <div className="dashboard-section">
            <h2>Account Settings</h2>
            <div className="settings-form">
              <div className="settings-section">
                <h3>Profile Information</h3>
                <div className="form-group">
                  <label htmlFor="fullName">Full Name</label>
                  <input
                    id="fullName"
                    type="text"
                    defaultValue={profile?.full_name || ''}
                    className="form-input"
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="email">Email</label>
                  <input
                    id="email"
                    type="email"
                    defaultValue={user?.email || ''}
                    className="form-input"
                    disabled
                  />
                  <small className="form-hint">Email cannot be changed</small>
                </div>
                <div className="form-group">
                  <label htmlFor="phone">Phone Number</label>
                  <input
                    id="phone"
                    type="tel"
                    defaultValue={profile?.phone || ''}
                    className="form-input"
                  />
                </div>
                <button className="btn-primary">Save Changes</button>
              </div>

              <div className="settings-section">
                <h3>Change Password</h3>
                <p className="form-hint">Password changes are handled through Supabase Auth</p>
                <button className="btn-secondary" onClick={() => alert('Redirect to Supabase password reset')}>
                  Update Password
                </button>
              </div>

              <div className="settings-section danger-zone">
                <h3>Danger Zone</h3>
                <p className="form-hint">Once deleted, your account and all data cannot be recovered</p>
                <button className="btn-danger">Delete Account</button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

