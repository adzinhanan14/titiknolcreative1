import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Eye, EyeOff, Loader2, Mail, Lock, User, AlertCircle, CheckCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import GoogleButton from '../components/GoogleButton';

export default function Register() {
  const navigate = useNavigate();
  const { signUp, error: authError, setError } = useAuth();
  const [formData, setFormData] = useState({
    fullName: '',
    email: '',
    password: '',
    confirmPassword: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [formError, setFormError] = useState('');
  const [passwordStrength, setPasswordStrength] = useState(0);
  const [agreed, setAgreed] = useState(false);

  const validateForm = () => {
    if (!formData.fullName.trim()) {
      setFormError('Nama lengkap wajib diisi');
      return false;
    }
    if (!formData.email.trim()) {
      setFormError('Email wajib diisi');
      return false;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      setFormError('Masukkan alamat email yang valid');
      return false;
    }
    if (formData.password.length < 8) {
      setFormError('Kata sandi minimal 8 karakter');
      return false;
    }
    if (formData.password !== formData.confirmPassword) {
      setFormError('Kata sandi tidak sama');
      return false;
    }
    if (!agreed) {
      setFormError('Centang persetujuan ketentuan layanan terlebih dahulu');
      return false;
    }
    return true;
  };

  const calculatePasswordStrength = (password) => {
    let strength = 0;
    if (password.length >= 8) strength++;
    if (password.length >= 12) strength++;
    if (/[A-Z]/.test(password)) strength++;
    if (/[a-z]/.test(password)) strength++;
    if (/[0-9]/.test(password)) strength++;
    if (/[^A-Za-z0-9]/.test(password)) strength++;
    return Math.min(strength, 4);
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
    if (name === 'password') {
      setPasswordStrength(calculatePasswordStrength(value));
    }
    if (formError) setFormError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) return;

    setLoading(true);
    setFormError('');

    const { error } = await signUp(formData.email, formData.password, formData.fullName);
    if (error) {
      setFormError(error.message);
    } else {
      navigate('/auth/verify-email', { state: { email: formData.email } });
    }
    setLoading(false);
  };

  const passwordRequirements = [
    { label: 'Minimal 8 karakter', test: formData.password.length >= 8 },
    { label: 'Satu huruf besar', test: /[A-Z]/.test(formData.password) },
    { label: 'Satu huruf kecil', test: /[a-z]/.test(formData.password) },
    { label: 'Satu angka', test: /[0-9]/.test(formData.password) },
  ];

  return (
    <div className="auth-page">
      <div className="auth-container">
        <div className="auth-header">
          <Link to="/" className="brand" aria-label="Kembali ke beranda">
            <img className="auth-logo" src="/landing/logo.png" alt="titiknol creative" width="1200" height="222" />
          </Link>
          <h1>Buat akun</h1>
          <p>Daftar untuk memesan sesi foto dan memantau pesananmu</p>
        </div>

        {(authError || formError) && (
          <div className="auth-alert" role="alert">
            <AlertCircle size={18} />
            <span>{formError || authError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="auth-form" noValidate>
          <div className="form-group">
            <label htmlFor="fullName">Nama lengkap</label>
            <div className="input-wrapper">
              <User size={18} className="input-icon" />
              <input
                id="fullName"
                name="fullName"
                type="text"
                value={formData.fullName}
                onChange={handleChange}
                placeholder="Nama lengkap"
                required
                autoComplete="name"
                disabled={loading}
              />
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="email">Email</label>
            <div className="input-wrapper">
              <Mail size={18} className="input-icon" />
              <input
                id="email"
                name="email"
                type="email"
                value={formData.email}
                onChange={handleChange}
                placeholder="kamu@contoh.com"
                required
                autoComplete="email"
                disabled={loading}
              />
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="password">Kata sandi</label>
            <div className="input-wrapper">
              <Lock size={18} className="input-icon" />
              <input
                id="password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                value={formData.password}
                onChange={handleChange}
                placeholder="••••••••"
                required
                autoComplete="new-password"
                disabled={loading}
              />
              <button
                type="button"
                className="toggle-password"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
            <div className="password-strength">
              <div className="strength-bar">
                {[1, 2, 3, 4].map((level) => (
                  <div
                    key={level}
                    className={`strength-segment ${level <= passwordStrength ? `strength-${level}` : ''}`}
                  />
                ))}
              </div>
              <span className="strength-text">
                {formData.password ? ['Sangat lemah', 'Lemah', 'Cukup', 'Kuat', 'Sangat kuat'][passwordStrength] : 'Masukkan kata sandi'}
              </span>
            </div>
            <ul className="password-requirements">
              {passwordRequirements.map((req, i) => (
                <li key={i} className={req.test ? 'met' : ''}>
                  <CheckCircle size={14} />
                  {req.label}
                </li>
              ))}
            </ul>
          </div>

          <div className="form-group">
            <label htmlFor="confirmPassword">Ulangi kata sandi</label>
            <div className="input-wrapper">
              <Lock size={18} className="input-icon" />
              <input
                id="confirmPassword"
                name="confirmPassword"
                type={showPassword ? 'text' : 'password'}
                value={formData.confirmPassword}
                onChange={handleChange}
                placeholder="••••••••"
                required
                autoComplete="new-password"
                disabled={loading}
              />
            </div>
          </div>

          <div className="form-options">
            <label className="checkbox-wrapper">
              <input
                type="checkbox"
                checked={agreed}
                onChange={(e) => { setAgreed(e.target.checked); if (formError) setFormError(''); }}
                required
                disabled={loading}
              />
              <span>
                Saya setuju dengan <Link to="/ketentuan" target="_blank">Syarat &amp; Ketentuan</Link> dan <Link to="/privasi" target="_blank">Kebijakan Privasi</Link>
              </span>
            </label>
          </div>

          <button type="submit" className="auth-submit" disabled={loading}>
            {loading ? (
              <>
                <Loader2 size={18} className="spinner" />
                Membuat akun...
              </>
            ) : (
              'Daftar'
            )}
          </button>
        </form>

        <div className="auth-divider"><span>atau daftar cepat</span></div>
        <GoogleButton label="Daftar dengan Google" onError={setFormError} />
        <p className="auth-legal">Dengan mendaftar lewat Google, kamu menyetujui <Link to="/ketentuan" target="_blank">Syarat &amp; Ketentuan</Link> dan <Link to="/privasi" target="_blank">Kebijakan Privasi</Link>.</p>

        <p className="auth-footer">
          Sudah punya akun? <Link to="/login">Masuk</Link>
        </p>
      </div>
    </div>
  );
}