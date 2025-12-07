import { useState, useEffect, lazy, Suspense, startTransition } from 'react';
import { Toaster, toast } from 'sonner@2.0.3';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { DistributorApp } from './components/DistributorApp';
import { ConfigBanner } from './components/common/ConfigBanner';
import { WelcomeModal } from './components/common/WelcomeModal';
import { LandingPage } from './components/pages/LandingPage';
import { LoginPage } from './components/auth/LoginPage';
import { RegisterPage } from './components/auth/RegisterPage';
import { Sidebar, MainMenuType } from './components/layout/Sidebar';
import { SubMenu, SubMenuType } from './components/layout/SubMenu';
import { TopBar } from './components/layout/TopBar';
import { Dashboard } from './components/pages/Dashboard';
import { redirectToDashboard, isCorrectDashboard } from './utils/auth/roleGuard';

// CODE SPLITTING: Lazy load heavy pages for better performance
const FinancePage = lazy(() => import('./components/pages/FinancePage'));
const InventoryPage = lazy(() => import('./components/pages/InventoryPage'));
const TrendPage = lazy(() => import('./components/pages/TrendPage'));
const SocialMediaPage = lazy(() => import('./components/pages/SocialMediaPage'));
const LegalitasPage = lazy(() => import('./components/pages/LegalitasPage'));
const AssistantPage = lazy(() => import('./components/pages/AssistantPage'));
const SettingsPage = lazy(() => import('./components/pages/SettingsPage'));
const TrustSecurityPage = lazy(() => import('./components/pages/TrustSecurityPage'));

// Loading fallback component
function PageLoadingFallback() {
  return (
    <div className="flex items-center justify-center h-full min-h-screen bg-gray-50">
      <div className="text-center">
        <div className="w-16 h-16 bg-gradient-to-br from-blue-600 to-purple-600 rounded-2xl flex items-center justify-center mx-auto mb-4 animate-pulse">
          <svg width="32" height="32" viewBox="0 0 24 24" fill="none" className="text-white">
            <path d="M12 2L2 7L12 12L22 7L12 2Z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
            <path d="M2 17L12 22L22 17" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
            <path d="M2 12L12 17L22 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
        </div>
        <p className="text-gray-600">Memuat halaman...</p>
      </div>
    </div>
  );
}

type AuthState = 'landing' | 'login' | 'register' | 'authenticated';

// Check if we're on distributor route
function isDistributorRoute() {
  return window.location.pathname.startsWith('/distributor');
}

function AppContent() {
  // If distributor route, render DistributorApp
  if (isDistributorRoute()) {
    return <DistributorApp />;
  }

  const { user, profile, loading, signIn, signOut } = useAuth();
  const [authState, setAuthState] = useState<AuthState>('landing');
  
  // Navigation state
  const [currentMenu, setCurrentMenu] = useState<MainMenuType>('dashboard');
  const [activeSubMenu, setActiveSubMenu] = useState<SubMenuType | null>(null);
  const [showSubMenu, setShowSubMenu] = useState(false);

  // ROBUST ROLE-BASED ROUTING - Check if user is logged in and redirect appropriately
  useEffect(() => {
    if (loading) {
      console.log('[APP] Auth loading...');
      return; // Don't do anything while loading
    }
    
    if (user && profile) {
      console.log('[APP] User authenticated:', {
        email: user.email,
        role: profile.business_type,
        currentPath: window.location.pathname
      });
      
      const userRole = profile.business_type as 'umkm' | 'distributor';
      const currentPath = window.location.pathname;
      
      // Check if user is on correct dashboard
      if (!isCorrectDashboard(userRole, currentPath)) {
        console.log(`[APP] Wrong dashboard detected for ${userRole}, redirecting...`);
        redirectToDashboard(profile);
        return; // Exit early, redirect will happen
      }
      
      // User is on correct dashboard
      if (authState !== 'authenticated') {
        console.log('[APP] Setting auth state to authenticated');
        setAuthState('authenticated');
      }
    } else if (!user && authState === 'authenticated') {
      // User logged out
      console.log('[APP] User logged out, returning to landing');
      setAuthState('landing');
    }
  }, [user, profile, loading]);

  const handleLogin = async (email: string, password: string) => {
    try {
      console.log('[APP] Handling login for:', email);
      await signIn(email, password);
      
      // Wait a bit for profile to load, then let the useEffect handle redirect
      toast.success('Login berhasil! Mengarahkan ke dashboard...');
      
      // Note: Redirect will be handled by useEffect above based on profile.business_type
    } catch (error: any) {
      console.error('[APP] Login error:', error);
      throw error;
    }
  };

  const handleLogout = async () => {
    try {
      await signOut();
      toast.info('Anda telah logout');
      setAuthState('landing');
      setCurrentMenu('dashboard');
      setActiveSubMenu(null);
      setShowSubMenu(false);
    } catch (error: any) {
      toast.error('Gagal logout');
    }
  };

  const handleMenuChange = (menu: MainMenuType) => {
    startTransition(() => {
      setCurrentMenu(menu);
      
      if (menu === 'operasional' || menu === 'ai-tools') {
        setShowSubMenu(true);
        if (menu === 'operasional') {
          setActiveSubMenu('finance');
        } else {
          setActiveSubMenu('socialmedia');
        }
      } else {
        setShowSubMenu(false);
        setActiveSubMenu(null);
      }
    });
  };

  const handleSubMenuSelect = (submenu: SubMenuType) => {
    startTransition(() => {
      setActiveSubMenu(submenu);
    });
  };

  const getPageInfo = () => {
    if (currentMenu === 'dashboard') {
      return {
        title: 'Dashboard',
        description: `Ringkasan bisnis ${profile?.business_name || 'Anda'}`
      };
    }

    if (currentMenu === 'settings') {
      return {
        title: 'Pengaturan Akun',
        description: 'Kelola preferensi dan informasi akun Anda'
      };
    }

    if (currentMenu === 'trust-security') {
      return {
        title: 'Trust & Security',
        description: 'Blockchain-powered transparency & fraud prevention'
      };
    }

    if (currentMenu === 'operasional') {
      const titles: Record<SubMenuType, { title: string; description: string }> = {
        finance: { title: 'Keuangan', description: `Kelola keuangan ${profile?.business_name || 'bisnis Anda'}` },
        inventory: { title: 'Inventory', description: `Manajemen stok ${profile?.business_name || 'bisnis Anda'}` },
        trend: { title: 'Trend Forecaster', description: `Prediksi penjualan ${profile?.business_name || 'bisnis Anda'}` },
        socialmedia: { title: '', description: '' },
        legalitas: { title: '', description: '' },
        assistant: { title: '', description: '' }
      };
      return activeSubMenu ? titles[activeSubMenu] : { title: 'Operasional', description: 'Pilih fitur' };
    }

    if (currentMenu === 'ai-tools') {
      const titles: Record<SubMenuType, { title: string; description: string }> = {
        socialmedia: { title: 'Social Media AI', description: `Tools untuk ${profile?.business_name || 'bisnis Anda'}` },
        legalitas: { title: 'Legalitas', description: `Status izin ${profile?.business_name || 'usaha Anda'}` },
        assistant: { title: 'AI Assistant', description: `AI helper khusus ${profile?.business_type || 'UMKM'}` },
        finance: { title: '', description: '' },
        inventory: { title: '', description: '' },
        trend: { title: '', description: '' }
      };
      return activeSubMenu ? titles[activeSubMenu] : { title: 'AI & Tools', description: 'Pilih tool' };
    }

    return { title: 'Nupi.id', description: 'Business intelligence platform' };
  };

  // Show loading state
  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-2xl flex items-center justify-center mx-auto mb-4 animate-pulse">
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" className="text-white">
              <path d="M12 2L2 7L12 12L22 7L12 2Z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
              <path d="M2 17L12 22L22 17" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
              <path d="M2 12L12 17L22 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </div>
          <p className="text-gray-600">Memuat Nupi.id...</p>
        </div>
      </div>
    );
  }

  // Render based on auth state
  if (authState === 'landing') {
    return (
      <LandingPage
        onLogin={() => setAuthState('login')}
        onRegister={() => setAuthState('register')}
      />
    );
  }

  if (authState === 'login') {
    return (
      <LoginPage
        onLogin={handleLogin}
        onBack={() => setAuthState('landing')}
        onRegister={() => setAuthState('register')}
      />
    );
  }

  if (authState === 'register') {
    return (
      <RegisterPage
        onBack={() => setAuthState('landing')}
        onLogin={() => setAuthState('login')}
      />
    );
  }

  // AUTHENTICATED - Show personalized dashboard
  const userData = profile ? {
    name: profile.name,
    email: user?.email || '',
    phone: profile.phone,
    businessName: profile.business_name,
    businessType: profile.business_type,
  } : null;

  const renderContent = () => {
    if (currentMenu === 'dashboard') {
      return <Dashboard userId={user?.id} profile={profile} />;
    }

    if (currentMenu === 'settings' && userData) {
      return <Suspense fallback={<PageLoadingFallback />}><SettingsPage user={userData} userId={user?.id} /></Suspense>;
    }

    if (currentMenu === 'trust-security') {
      return <Suspense fallback={<PageLoadingFallback />}><TrustSecurityPage /></Suspense>;
    }

    if (currentMenu === 'operasional') {
      switch (activeSubMenu) {
        case 'finance':
          return <Suspense fallback={<PageLoadingFallback />}><FinancePage userId={user?.id} profile={profile} /></Suspense>;
        case 'inventory':
          return <Suspense fallback={<PageLoadingFallback />}><InventoryPage userId={user?.id} profile={profile} /></Suspense>;
        case 'trend':
          return <Suspense fallback={<PageLoadingFallback />}><TrendPage userId={user?.id} profile={profile} /></Suspense>;
        default:
          return <Dashboard userId={user?.id} profile={profile} />;
      }
    }

    if (currentMenu === 'ai-tools') {
      switch (activeSubMenu) {
        case 'socialmedia':
          return <Suspense fallback={<PageLoadingFallback />}><SocialMediaPage userId={user?.id} profile={profile} /></Suspense>;
        case 'legalitas':
          return <Suspense fallback={<PageLoadingFallback />}><LegalitasPage businessType={userData?.businessType} userId={user?.id} /></Suspense>;
        case 'assistant':
          return <Suspense fallback={<PageLoadingFallback />}><AssistantPage userId={user?.id} profile={profile} /></Suspense>;
        default:
          return <Dashboard userId={user?.id} profile={profile} />;
      }
    }

    return <Dashboard userId={user?.id} profile={profile} />;
  };

  const pageInfo = getPageInfo();

  return (
    <div className="flex flex-col h-screen bg-gray-50 overflow-hidden">
      <Toaster position="top-right" richColors closeButton />
      <WelcomeModal userId={user?.id} />
      <ConfigBanner />
      
      <div className="flex flex-1 overflow-hidden">
        <Sidebar
          currentMenu={currentMenu}
          onNavigate={handleMenuChange}
          businessName={profile?.business_name}
        />

        {showSubMenu && (
          <SubMenu
            type={currentMenu as 'operasional' | 'ai-tools'}
            activeSubMenu={activeSubMenu}
            onSelectSubMenu={handleSubMenuSelect}
            onClose={() => setShowSubMenu(false)}
          />
        )}

        <div className="flex-1 flex flex-col overflow-hidden min-w-0">
          <TopBar 
            user={userData} 
            onLogout={handleLogout}
            currentTitle={pageInfo.title}
            currentDescription={pageInfo.description}
          />
          
          <main className="flex-1 overflow-y-auto">
            {renderContent()}
          </main>
        </div>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}