import { useState, useEffect } from 'react';
import { Toaster, toast } from 'sonner@2.0.3';
import { DistributorLoginPage } from './auth/DistributorLoginPage';
import { DistributorRegisterPage } from './auth/DistributorRegisterPage';
import { DistributorDashboard } from './pages/DistributorDashboard';
import { supabase } from '../utils/supabase';

type DistributorRoute = 'login' | 'register' | 'dashboard';

export function DistributorApp() {
  const [route, setRoute] = useState<DistributorRoute>('login');
  const [loading, setLoading] = useState(true);
  const [userId, setUserId] = useState<string | null>(null);

  useEffect(() => {
    // Check URL path
    const path = window.location.pathname;
    if (path.includes('/register')) {
      setRoute('register');
      setLoading(false);
    } else {
      checkAuth();
    }
  }, []);

  const checkAuth = async () => {
    try {
      console.log('[DISTRIBUTOR APP] 🔍 Checking auth...');
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      
      if (userError) {
        console.error('[DISTRIBUTOR APP] ❌ User error:', userError);
        setRoute('login');
        setLoading(false);
        return;
      }
      
      if (user) {
        console.log('[DISTRIBUTOR APP] ✅ User found:', user.email);
        
        // Check if user is distributor
        const { data: profile, error } = await supabase
          .from('profiles')
          .select('business_type, user_role')
          .eq('id', user.id)
          .single();

        if (error) {
          console.error('[DISTRIBUTOR APP] ❌ Profile fetch error:', error);
          setRoute('login');
          setLoading(false);
          return;
        }

        console.log('[DISTRIBUTOR APP] 📋 Profile:', {
          business_type: profile?.business_type,
          user_role: profile?.user_role
        });

        if (profile?.business_type === 'distributor' || profile?.user_role === 'distributor') {
          console.log('[DISTRIBUTOR APP] ✅ Distributor verified, showing dashboard');
          setUserId(user.id);
          setRoute('dashboard');
        } else {
          console.log('[DISTRIBUTOR APP] ⚠️ Not a distributor, redirecting to UMKM dashboard');
          console.log('[DISTRIBUTOR APP] 🔄 Redirecting to /dashboard in 1 second...');
          // Redirect UMKM users to their dashboard
          setTimeout(() => {
            window.location.href = '/dashboard';
          }, 1000);
          return;
        }
      } else {
        console.log('[DISTRIBUTOR APP] ⚠️ No user, showing login');
        setRoute('login');
      }
    } catch (error) {
      console.error('[DISTRIBUTOR APP] ❌ Auth check error:', error);
      setRoute('login');
    } finally {
      setLoading(false);
    }
  };

  const handleLoginSuccess = async () => {
    console.log('[DISTRIBUTOR APP] 🎉 Login success callback triggered');
    
    // Re-check auth to ensure user is distributor
    const { data: { user }, error: userError } = await supabase.auth.getUser();
    
    if (userError) {
      console.error('[DISTRIBUTOR APP] ❌ Login success but user error:', userError);
      return;
    }
    
    if (user) {
      console.log('[DISTRIBUTOR APP] ✅ User verified:', user.email);
      
      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('business_type, user_role')
        .eq('id', user.id)
        .single();
        
      if (profileError) {
        console.error('[DISTRIBUTOR APP] ❌ Profile fetch error:', profileError);
        return;
      }
      
      console.log('[DISTRIBUTOR APP] 📋 Profile after login:', {
        business_type: profile?.business_type,
        user_role: profile?.user_role
      });
        
      if (profile?.business_type === 'distributor' || profile?.user_role === 'distributor') {
        console.log('[DISTRIBUTOR APP] ✅ Setting route to dashboard...');
        setUserId(user.id);
        setRoute('dashboard');
        toast.success('Selamat datang di Dashboard Distributor!');
      } else {
        console.error('[DISTRIBUTOR APP] ❌ Profile is NOT distributor!');
        toast.error('Akun bukan distributor. Mengarahkan ke dashboard UMKM...');
        setTimeout(() => {
          window.location.href = '/dashboard';
        }, 1500);
      }
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 bg-gradient-to-br from-blue-600 to-purple-600 rounded-2xl flex items-center justify-center mx-auto mb-4 animate-pulse">
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" className="text-white">
              <path d="M12 2L2 7L12 12L22 7L12 2Z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
              <path d="M2 17L12 22L22 17" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
              <path d="M2 12L12 17L22 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </div>
          <p className="text-gray-600">Memuat Distributor Platform...</p>
        </div>
      </div>
    );
  }

  return (
    <>
      <Toaster position="top-right" richColors closeButton />
      {route === 'register' ? (
        <DistributorRegisterPage onRegisterSuccess={handleLoginSuccess} />
      ) : route === 'login' ? (
        <DistributorLoginPage onLoginSuccess={handleLoginSuccess} />
      ) : (
        <DistributorDashboard userId={userId!} />
      )}
    </>
  );
}