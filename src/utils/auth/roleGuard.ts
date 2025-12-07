/**
 * Role Guard Utility
 * Handles role-based navigation and access control
 */

import { Profile } from '../supabase';

export type UserRole = 'umkm' | 'distributor';

/**
 * Get the correct dashboard path for a user role
 */
export function getDashboardPath(role: UserRole): string {
  switch (role) {
    case 'distributor':
      return '/distributor/dashboard';
    case 'umkm':
    default:
      return '/dashboard';
  }
}

/**
 * Check if current path matches user's role
 */
export function isCorrectDashboard(role: UserRole, currentPath: string): boolean {
  const isDistributorPath = currentPath.startsWith('/distributor');
  
  if (role === 'distributor') {
    return isDistributorPath;
  } else {
    return !isDistributorPath;
  }
}

/**
 * Redirect to correct dashboard based on role
 */
export function redirectToDashboard(profile: Profile): void {
  const role = profile.business_type as UserRole;
  const correctPath = getDashboardPath(role);
  const currentPath = window.location.pathname;
  
  // Only redirect if not already on correct path
  if (!isCorrectDashboard(role, currentPath)) {
    console.log(`[ROLE GUARD] Redirecting ${role} from ${currentPath} to ${correctPath}`);
    window.location.href = correctPath;
  }
}

/**
 * Validate if user has access to current route
 */
export function canAccessRoute(profile: Profile | null, path: string): boolean {
  if (!profile) {
    // No profile = can only access public routes
    return path === '/' || path.startsWith('/login') || path.startsWith('/register');
  }
  
  const role = profile.business_type as UserRole;
  const isDistributorPath = path.startsWith('/distributor');
  
  if (role === 'distributor') {
    // Distributor can only access /distributor/* routes
    return isDistributorPath;
  } else {
    // UMKM can only access non-distributor routes
    return !isDistributorPath;
  }
}

/**
 * Get user-friendly role name
 */
export function getRoleName(role: UserRole): string {
  switch (role) {
    case 'distributor':
      return 'Distributor';
    case 'umkm':
      return 'UMKM';
    default:
      return 'User';
  }
}

/**
 * Check if email is a demo account
 */
export function isDemoAccount(email: string): boolean {
  return email === 'umkm.demo@nupi.id' || email === 'distributor.demo@nupi.id';
}

/**
 * Get demo account credentials info
 */
export function getDemoAccountInfo(email: string): { role: UserRole; name: string } | null {
  if (email === 'umkm.demo@nupi.id') {
    return {
      role: 'umkm',
      name: 'UMKM Demo'
    };
  }
  
  if (email === 'distributor.demo@nupi.id') {
    return {
      role: 'distributor',
      name: 'Distributor Demo'
    };
  }
  
  return null;
}
