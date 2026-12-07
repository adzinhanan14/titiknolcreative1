import { useState, useEffect } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { Users, Calendar, Package, CreditCard, Settings, LogOut, TrendingUp, DollarSign, AlertTriangle, Image, Plus, Edit, Trash2, Eye, MoreVertical, Search, Filter, ChevronRight, Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { supabase, isSupabaseConfigured } from '../lib/supabase';

export default function AdminDashboard() {
  const { user, profile, signOut, isCustomer } = useAuth();
  const [stats, setStats] = useState({
    totalUsers: 0,
    totalBookings: 0,
    pendingBookings: 0,
    revenue: 0,
  });
  const [recentBookings, setRecentBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('overview');

  useEffect(() => {
    const fetchData = async () => {
      if (!isSupabaseConfigured) return;
      try {
        const [usersRes, bookingsRes, paymentsRes] = await Promise.all([
          supabase.from('profiles').select('id', { count: 'exact' }),
          supabase
            .from('bookings')
            .select(`
              *,
              customer:profiles(full_name, email),
              package:service_packages(name, price)
            `)
            .order('created_at', { ascending: false })
            .limit(10),
          supabase
            .from('payments')
            .select('amount')
            .eq('status', 'paid'),
        ]);

        if (usersRes.count !== null) setStats(s => ({ ...s, totalUsers: usersRes.count }));
        if (bookingsRes.data) {
          setRecentBookings(bookingsRes.data);
          setStats(s => ({
            ...s,
            totalBookings: bookingsRes.data.length,
            pendingBookings: bookingsRes.data.filter(b => b.status === 'pending').length,
          }));
        }
        if (paymentsRes.data) {
          const total = paymentsRes.data.reduce((sum, p) => sum + Number(p.amount), 0);
          setStats(s => ({ ...s, revenue: total }));
        }
      } catch (err) {
        console.error('Error fetching admin data:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  const handleSignOut = async () => {
    await signOut();
  };

  const getStatusColor = (status) => {
    const colors = {
      pending: 'status-pending',
      confirmed: 'status-confirmed',
      completed: 'status-completed',
      cancelled: 'status-cancelled',
    };
    return colors[status] || 'status-pending';
  };

  const formatDate = (dateStr) => {
    return new Date(dateStr).toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    });
  };

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 0,
    }).format(amount);
  };

  if (isCustomer) {
    return <Navigate to="/dashboard" replace />;
  }

  return (
    <div className="dashboard admin-dashboard">
      <header className="dashboard-header">
        <div className="header-left">
          <h1>Admin Dashboard</h1>
          <span className="role-badge admin">Administrator</span>
        </div>
        <div className="header-right">
          <span className="user-name">{profile?.full_name || user?.email}</span>
          <button className="btn-icon" onClick={handleSignOut} aria-label="Sign out">
            <LogOut size={20} />
          </button>
        </div>
      </header>

      <nav className="dashboard-nav" role="tablist" aria-label="Admin sections">
        <button
          role="tab"
          aria-selected={activeTab === 'overview'}
          onClick={() => setActiveTab('overview')}
          className={activeTab === 'overview' ? 'active' : ''}
        >
          <TrendingUp size={20} />
          <span>Overview</span>
        </button>
        <button
          role="tab"
          aria-selected={activeTab === 'bookings'}
          onClick={() => setActiveTab('bookings')}
          className={activeTab === 'bookings' ? 'active' : ''}
        >
          <Calendar size={20} />
          <span>Bookings</span>
        </button>
        <button
          role="tab"
          aria-selected={activeTab === 'packages'}
          onClick={() => setActiveTab('packages')}
          className={activeTab === 'packages' ? 'active' : ''}
        >
          <Package size={20} />
          <span>Packages</span>
        </button>
        <button
          role="tab"
          aria-selected={activeTab === 'users'}
          onClick={() => setActiveTab('users')}
          className={activeTab === 'users' ? 'active' : ''}
        >
          <Users size={20} />
          <span>Users</span>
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
      </nav>

      <main className="dashboard-main" role="tabpanel">
        {loading ? (
          <div className="loading-state">
            <Loader2 size={32} className="spinner" />
            <p>Loading dashboard...</p>
          </div>
        ) : activeTab === 'overview' ? (
          <div className="dashboard-section">
            <div className="stats-grid">
              <article className="stat-card">
                <div className="stat-icon users">
                  <Users size={24} />
                </div>
                <div className="stat-content">
                  <p className="stat-label">Total Users</p>
                  <p className="stat-value">{stats.totalUsers}</p>
                </div>
              </article>
              <article className="stat-card">
                <div className="stat-icon bookings">
                  <Calendar size={24} />
                </div>
                <div className="stat-content">
                  <p className="stat-label">Total Bookings</p>
                  <p className="stat-value">{stats.totalBookings}</p>
                </div>
              </article>
              <article className="stat-card">
                <div className="stat-icon pending">
                  <AlertTriangle size={24} />
                </div>
                <div className="stat-content">
                  <p className="stat-label">Pending Bookings</p>
                  <p className="stat-value">{stats.pendingBookings}</p>
                </div>
              </article>
              <article className="stat-card">
                <div className="stat-icon revenue">
                  <DollarSign size={24} />
                </div>
                <div className="stat-content">
                  <p className="stat-label">Total Revenue</p>
                  <p className="stat-value">{formatCurrency(stats.revenue)}</p>
                </div>
              </article>
            </div>

            <div className="recent-bookings">
              <div className="section-header">
                <h2>Recent Bookings</h2>
                <Link to="/admin/bookings" className="btn-secondary">
                  View All
                  <ChevronRight size={16} />
                </Link>
              </div>
              {recentBookings.length === 0 ? (
                <div className="empty-state">
                  <Calendar size={48} />
                  <h3>No bookings yet</h3>
                  <p>Bookings will appear here when customers book</p>
                </div>
              ) : (
                <div className="bookings-table-container">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>Customer</th>
                        <th>Package</th>
                        <th>Date</th>
                        <th>Time</th>
                        <th>Status</th>
                        <th>Payment</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {recentBookings.map(booking => (
                        <tr key={booking.id}>
                          <td>
                            <div className="customer-info">
                              <span className="customer-name">{booking.customer?.full_name || 'Unknown'}</span>
                              <span className="customer-email">{booking.customer?.email}</span>
                            </div>
                          </td>
                          <td>{booking.package?.name || 'Custom'}</td>
                          <td>{formatDate(booking.booking_date)}</td>
                          <td>{booking.start_time}</td>
                          <td>
                            <span className={`status-badge ${getStatusColor(booking.status)}`}>
                              {booking.status}
                            </span>
                          </td>
                          <td>
                            <span className={`status-badge ${getStatusColor(booking.payment_status)}`}>
                              {booking.payment_status.replace('_', ' ')}
                            </span>
                          </td>
                          <td>
                            <div className="action-menu">
                              <button className="btn-icon" aria-label="More actions">
                                <MoreVertical size={18} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        ) : activeTab === 'bookings' ? (
          <div className="dashboard-section">
            <div className="section-header">
              <h2>All Bookings</h2>
              <div className="header-actions">
                <button className="btn-secondary">
                  <Filter size={18} />
                  Filter
                </button>
                <button className="btn-primary">
                  <Plus size={18} />
                  Create Booking
                </button>
              </div>
            </div>
            <div className="table-toolbar">
              <div className="search-box">
                <Search size={18} />
                <input type="search" placeholder="Search bookings..." className="form-input" />
              </div>
            </div>
            <div className="bookings-table-container">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Customer</th>
                    <th>Package</th>
                    <th>Date</th>
                    <th>Time</th>
                    <th>Status</th>
                    <th>Payment</th>
                    <th>Total</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {recentBookings.map(booking => (
                    <tr key={booking.id}>
                      <td className="booking-id">#{booking.id.slice(0, 8)}</td>
                      <td>
                        <div className="customer-info">
                          <span className="customer-name">{booking.customer?.full_name || 'Unknown'}</span>
                          <span className="customer-email">{booking.customer?.email}</span>
                        </div>
                      </td>
                      <td>{booking.package?.name || 'Custom'}</td>
                      <td>{formatDate(booking.booking_date)}</td>
                      <td>{booking.start_time}</td>
                      <td>
                        <select
                          className={`status-select ${getStatusColor(booking.status)}`}
                          defaultValue={booking.status}
                        >
                          <option value="pending">Pending</option>
                          <option value="confirmed">Confirmed</option>
                          <option value="completed">Completed</option>
                          <option value="cancelled">Cancelled</option>
                        </select>
                      </td>
                      <td>
                        <span className={`status-badge ${getStatusColor(booking.payment_status)}`}>
                          {booking.payment_status.replace('_', ' ')}
                        </span>
                      </td>
                      <td>{formatCurrency(booking.total_price)}</td>
                      <td>
                        <div className="action-buttons">
                          <button className="btn-icon" aria-label="View">
                            <Eye size={16} />
                          </button>
                          <button className="btn-icon" aria-label="Edit">
                            <Edit size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : activeTab === 'packages' ? (
          <div className="dashboard-section">
            <div className="section-header">
              <h2>Service Packages</h2>
              <button className="btn-primary">
                <Plus size={18} />
                Add Package
              </button>
            </div>
            <div className="packages-grid admin">
              <article className="package-card admin">
                <div className="package-header">
                  <h3>Wedding & Engagement</h3>
                  <span className="package-price">Rp 5,000,000</span>
                </div>
                <p className="package-description">Momen sekali seumur hidup, diceritakan dengan jujur.</p>
                <div className="package-meta">
                  <span><Image size={16} /> 480 minutes</span>
                  <span className="package-active">Active</span>
                </div>
                <div className="package-actions">
                  <button className="btn-icon" aria-label="Edit"><Edit size={16} /></button>
                  <button className="btn-icon" aria-label="Delete"><Trash2 size={16} /></button>
                </div>
              </article>
              <article className="package-card admin">
                <div className="package-header">
                  <h3>Portrait & Graduation</h3>
                  <span className="package-price">Rp 2,500,000</span>
                </div>
                <p className="package-description">Potret personal untuk merayakan perjalananmu.</p>
                <div className="package-meta">
                  <span><Image size={16} /> 120 minutes</span>
                  <span className="package-active">Active</span>
                </div>
                <div className="package-actions">
                  <button className="btn-icon" aria-label="Edit"><Edit size={16} /></button>
                  <button className="btn-icon" aria-label="Delete"><Trash2 size={16} /></button>
                </div>
              </article>
              <article className="package-card admin">
                <div className="package-header">
                  <h3>Product & Commercial</h3>
                  <span className="package-price">Rp 3,500,000</span>
                </div>
                <p className="package-description">Visual yang membuat karakter brand lebih terasa.</p>
                <div className="package-meta">
                  <span><Image size={16} /> 240 minutes</span>
                  <span className="package-active">Active</span>
                </div>
                <div className="package-actions">
                  <button className="btn-icon" aria-label="Edit"><Edit size={16} /></button>
                  <button className="btn-icon" aria-label="Delete"><Trash2 size={16} /></button>
                </div>
              </article>
            </div>
          </div>
        ) : activeTab === 'users' ? (
          <div className="dashboard-section">
            <div className="section-header">
              <h2>User Management</h2>
            </div>
            <div className="table-toolbar">
              <div className="search-box">
                <Search size={18} />
                <input type="search" placeholder="Search users..." className="form-input" />
              </div>
              <select className="form-input filter-select" style={{width: 'auto'}}>
                <option value="">All Roles</option>
                <option value="customer">Customer</option>
                <option value="admin">Admin</option>
              </select>
            </div>
            <div className="bookings-table-container">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>User</th>
                    <th>Email</th>
                    <th>Role</th>
                    <th>Joined</th>
                    <th>Bookings</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>
                      <div className="customer-info">
                        <span className="customer-name">John Doe</span>
                        <span className="customer-email">john@example.com</span>
                      </div>
                    </td>
                    <td>john@example.com</td>
                    <td><span className="role-badge customer">Customer</span></td>
                    <td>Dec 2024</td>
                    <td>3</td>
                    <td>
                      <div className="action-buttons">
                        <button className="btn-icon" aria-label="View"><Eye size={16} /></button>
                        <button className="btn-icon" aria-label="Edit"><Edit size={16} /></button>
                      </div>
                    </td>
                  </tr>
                  <tr>
                    <td>
                      <div className="customer-info">
                        <span className="customer-name">Admin User</span>
                        <span className="customer-email">admin@example.com</span>
                      </div>
                    </td>
                    <td>admin@example.com</td>
                    <td><span className="role-badge admin">Admin</span></td>
                    <td>Nov 2024</td>
                    <td>0</td>
                    <td>
                      <div className="action-buttons">
                        <button className="btn-icon" aria-label="View"><Eye size={16} /></button>
                        <button className="btn-icon" aria-label="Edit"><Edit size={16} /></button>
                      </div>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="dashboard-section">
            <h2>Payment Management</h2>
            <div className="table-toolbar">
              <div className="search-box">
                <Search size={18} />
                <input type="search" placeholder="Search payments..." className="form-input" />
              </div>
            </div>
            <div className="bookings-table-container">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Booking</th>
                    <th>Customer</th>
                    <th>Amount</th>
                    <th>Type</th>
                    <th>Status</th>
                    <th>Date</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>#a1b2c3d4</td>
                    <td>Wedding & Engagement</td>
                    <td>John Doe</td>
                    <td>{formatCurrency(2500000)}</td>
                    <td>DP</td>
                    <td><span className="status-badge status-paid">Paid</span></td>
                    <td>Dec 1, 2024</td>
                    <td><button className="btn-icon" aria-label="View"><Eye size={16} /></button></td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
