import { createContext, useContext, useEffect, useState } from 'react';
import { supabase, isSupabaseConfigured } from '../lib/supabase';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  // id user yang profilnya sudah selesai dimuat. Selama belum cocok dengan user aktif,
  // role belum diketahui → dianggap masih loading (mencegah redirect salah ke /unauthorized).
  const [profileFor, setProfileFor] = useState(null);
  // Keluar lewat tombol: login berikutnya (bisa akun lain) tidak dikembalikan ke halaman akun sebelumnya.
  const [signedOut, setSignedOut] = useState(false);

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }

    const loadProfile = async (userId) => {
      try {
        const { data, error } = await supabase.from('profiles').select('*').eq('id', userId).single();
        if (error && error.code !== 'PGRST116') throw error;
        setProfile(data);
      } catch (err) {
        console.error('Error fetching profile:', err);
        setProfile(null);
      } finally {
        setProfileFor(userId);
      }
    };

    // 'loading' baru selesai setelah profil (dan role) tersedia, agar tidak ada redirect salah ke /unauthorized.
    supabase.auth.getSession().then(async ({ data: { session } }) => {
      if (session?.user) {
        setUser(session.user);
        await loadProfile(session.user.id);
      }
      setLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (session?.user) {
        setSignedOut(false);
        setUser(session.user);
        // jangan await panggilan Supabase langsung di dalam callback ini (bisa deadlock)
        setTimeout(async () => { await loadProfile(session.user.id); setLoading(false); }, 0);
      } else {
        setUser(null);
        setProfile(null);
        setLoading(false);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  const signUp = async (email, password, fullName, extra = {}) => {
    setError(null);
    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { full_name: fullName, ...extra },
          emailRedirectTo: `${window.location.origin}/auth/callback`,
        },
      });
      if (error) throw error;
      // Email yang sudah terdaftar tidak menghasilkan error (perlindungan enumerasi Supabase):
      // user kembali dengan identities kosong dan email konfirmasi tidak dikirim.
      if (data?.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
        throw new Error('Email ini sudah terdaftar. Silakan masuk, atau pakai "Lupa kata sandi" bila lupa.');
      }
      return { data, error: null };
    } catch (err) {
      setError(err.message);
      return { data: null, error: err };
    }
  };

  const signIn = async (email, password) => {
    setError(null);
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      if (error) throw error;
      // ambil role agar pemanggil bisa mengarahkan admin ke /admin dan pelanggan ke /dashboard
      const { data: prof } = await supabase.from('profiles').select('role,is_active').eq('id', data.user.id).single();
      if (prof && prof.is_active === false) {
        await supabase.auth.signOut();
        throw new Error('Akun dinonaktifkan. Hubungi admin studio.');
      }
      return { data, role: prof?.role || 'customer', error: null };
    } catch (err) {
      setError(err.message);
      return { data: null, error: err };
    }
  };

  const signInWithGoogle = async (next) => {
    try {
      setError(null);
      if (next) sessionStorage.setItem('auth_next', next); else sessionStorage.removeItem('auth_next');
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: `${window.location.origin}/auth/callback`, queryParams: { prompt: 'select_account' } },
      });
      if (error) throw error;
      return { error: null };
    } catch (err) {
      setError(err.message);
      return { error: err };
    }
  };

  const signOut = async () => {
    setSignedOut(true);
    const { error } = await supabase.auth.signOut();
    if (error) { setSignedOut(false); throw error; }
    setUser(null);
    setProfile(null);
    setProfileFor(null);
  };

  const authLoading = loading || (Boolean(user) && profileFor !== user.id);
  const isAdmin = profile?.role === 'admin';
  const isCustomer = profile?.role === 'customer';

  return (
    <AuthContext.Provider value={{
      user,
      profile,
      loading: authLoading,
      signedOut,
      error,
      signUp,
      signIn,
      signOut,
      signInWithGoogle,
      isAdmin,
      isCustomer,
      setError,
      setProfile,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}