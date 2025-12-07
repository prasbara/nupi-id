import { useEffect, useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { canAccessRoute, redirectToDashboard } from '../../utils/auth/roleGuard';

interface ProtectedRouteProps {
  children: React.ReactNode;
  requireAuth?: boolean;
  allowedRoles?: ('umkm' | 'distributor')[];
}

export function ProtectedRoute({ 
  children, 
  requireAuth = true,
  allowedRoles 
}: ProtectedRouteProps) {
  const { user, profile, loading } = useAuth();
  const [isValidating, setIsValidating] = useState(true);
  
  useEffect(() => {
    if (loading) return;
    
    const validateAccess = async () => {
      const currentPath = window.location.pathname;
      
      // If auth is required but no user, redirect to landing
      if (requireAuth && !user) {
        console.log('[PROTECTED ROUTE] No user, redirecting to landing');
        window.location.href = '/';
        return;
      }
      
      // If user exists but no profile yet, wait
      if (user && !profile) {
        console.log('[PROTECTED ROUTE] Waiting for profile to load...');
        return;
      }
      
      // If profile exists, validate role-based access
      if (profile) {
        // Check if user has access to current route
        if (!canAccessRoute(profile, currentPath)) {
          console.log('[PROTECTED ROUTE] Access denied, redirecting to correct dashboard');
          redirectToDashboard(profile);
          return;
        }
        
        // If specific roles are required, check them
        if (allowedRoles && allowedRoles.length > 0) {
          const userRole = profile.business_type as 'umkm' | 'distributor';
          if (!allowedRoles.includes(userRole)) {
            console.log(`[PROTECTED ROUTE] Role ${userRole} not in allowed roles, redirecting`);
            redirectToDashboard(profile);
            return;
          }
        }
      }
      
      // All checks passed
      setIsValidating(false);
    };
    
    validateAccess();
  }, [user, profile, loading, requireAuth, allowedRoles]);
  
  // Show loading while validating
  if (loading || isValidating) {
    return (
      <div className="flex items-center justify-center h-screen bg-gray-50">
        <div className="text-center">
          <div className="w-16 h-16 bg-gradient-to-br from-blue-600 to-purple-600 rounded-2xl flex items-center justify-center mx-auto mb-4 animate-pulse">
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" className="text-white">
              <path d="M12 2L2 7L12 12L22 7L12 2Z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
              <path d="M2 17L12 22L22 17" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
              <path d="M2 12L12 17L22 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </div>
          <p className="text-gray-600">Validating access...</p>
        </div>
      </div>
    );
  }
  
  return <>{children}</>;
}
