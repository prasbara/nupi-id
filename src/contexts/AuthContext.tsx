import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { User, Session } from '@supabase/supabase-js';
import { supabase, getProfile, Profile } from '../utils/supabase';
import { redirectToDashboard } from '../utils/auth/roleGuard';

interface AuthContextType {
  user: User | null;
  profile: Profile | null;
  session: Session | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string, userData: {
    name: string;
    business_name: string;
    business_type: string;
  }) => Promise<void>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    initializeAuth();

    // Listen for auth changes
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (_event, session) => {
      setSession(session);
      setUser(session?.user ?? null);
      
      if (session?.user) {
        await loadProfile(session.user.id);
      } else {
        setProfile(null);
        setLoading(false);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  const initializeAuth = async () => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      
      setSession(session);
      setUser(session?.user ?? null);
      
      if (session?.user) {
        await loadProfile(session.user.id);
      } else {
        setLoading(false);
      }
    } catch (error) {
      console.error('[AUTH] Init error:', error);
      setLoading(false);
    }
  };

  const loadProfile = async (userId: string) => {
    try {
      const profileData = await getProfile(userId);
      if (profileData) {
        setProfile(profileData);
      }
    } catch (error) {
      console.error('[AUTH] Load profile error:', error);
    } finally {
      setLoading(false);
    }
  };

  const refreshProfile = async () => {
    if (user) {
      await loadProfile(user.id);
    }
  };

  const handleSignIn = async (email: string, password: string) => {
    setLoading(true);
    try {
      console.log('[AUTH UMKM] 🔐 Signing in:', email);

      // Step 1: Authenticate with Supabase
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      
      if (error) {
        console.error('[AUTH UMKM] ❌ Sign in error:', error);
        
        if (error.message.includes('Invalid login credentials')) {
          throw new Error('Email atau password salah. Pastikan Anda sudah mendaftar.');
        }
        throw error;
      }
      
      if (!data.user) {
        throw new Error('Login gagal. Silakan coba lagi.');
      }

      console.log('[AUTH UMKM] ✅ Auth success:', data.user.email);

      // Step 2: Validate user is UMKM (not distributor) using SQL function
      const { data: validation, error: validationError } = await supabase
        .rpc('validate_umkm_login', { user_email: email });

      if (validationError) {
        console.error('[AUTH UMKM] ❌ Validation error:', validationError);
        // Sign out if validation fails
        await supabase.auth.signOut();
        throw new Error('Gagal memvalidasi akun UMKM');
      }

      console.log('[AUTH UMKM] 📋 Validation result:', validation);

      // Check if validation result is array (from RPC) or single object
      const validationResult = Array.isArray(validation) ? validation[0] : validation;

      if (!validationResult || !validationResult.is_valid) {
        console.error('[AUTH UMKM] ❌ Not a UMKM account');
        // Sign out if distributor
        await supabase.auth.signOut();
        const errorMsg = validationResult?.error_message || 'Akun ini adalah akun distributor. Silakan login di portal distributor.';
        throw new Error(errorMsg);
      }

      console.log('[AUTH UMKM] ✅ UMKM validated:', {
        name: validationResult.name,
        business: validationResult.business_name
      });
      
      // Step 3: Load profile
      await loadProfile(data.user.id);
      
      console.log('[AUTH UMKM] ✅ Sign in complete - profile loaded, waiting for redirect...');
      
    } catch (error: any) {
      console.error('[AUTH UMKM] ❌ Sign in error:', error);
      throw new Error(error.message || 'Gagal login');
    } finally {
      setLoading(false);
    }
  };

  const handleSignUp = async (
    email: string,
    password: string,
    userData: {
      name: string;
      business_name: string;
      business_type: string;
    }
  ) => {
    setLoading(true);
    try {
      console.log('[AUTH] Signing up:', email);
      throw new Error('Please use the registration with email verification option');
    } catch (error: any) {
      console.error('[AUTH] Sign up error:', error);
      throw new Error(error.message || 'Gagal mendaftar');
    } finally {
      setLoading(false);
    }
  };

  const handleSignOut = async () => {
    setLoading(true);
    try {
      console.log('[AUTH] Signing out');
      
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
      
      setUser(null);
      setSession(null);
      setProfile(null);
    } catch (error: any) {
      console.error('[AUTH] Sign out error:', error);
      throw new Error(error.message || 'Gagal logout');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        session,
        loading,
        signIn: handleSignIn,
        signUp: handleSignUp,
        signOut: handleSignOut,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}