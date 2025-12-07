/**
 * Environment Configuration
 * Central config for all environment variables and feature flags
 * 
 * Environment variables are loaded from:
 * - .env.local (development)
 * - Railway/Platform environment variables (production)
 */

export const ENV = {
  // Supabase Configuration
  SUPABASE_URL: import.meta.env.VITE_SUPABASE_URL || 'https://bntmnuhnednvsttmolwq.supabase.co',
  SUPABASE_ANON_KEY: import.meta.env.VITE_SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJudG1udWhuZWRudnN0dG1vbHdxIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjQ5Mzk0ODYsImV4cCI6MjA4MDUxNTQ4Nn0.iVxFQq8RIHpceZ40E7ER4NFP1iNXuWA9OZgxm0KxR4g',
  
  // AI Service Configuration (Groq for production)
  GROQ_API_KEY: import.meta.env.VITE_GROQ_API_KEY || '',
};

// App Configuration
export const APP_NAME = 'Nupi.id';
export const APP_VERSION = '1.0.0';

// Feature Flags
export const FEATURES = {
  USE_SUPABASE: ENV.SUPABASE_URL && ENV.SUPABASE_ANON_KEY,
  USE_GROQ_AI: !!ENV.GROQ_API_KEY,
  ENABLE_MOCK_MODE: !ENV.SUPABASE_URL || !ENV.SUPABASE_ANON_KEY, // Mock mode if Supabase not configured
};

// Validation
export function validateConfig(): { 
  valid: boolean; 
  errors: string[];
  warnings: string[];
} {
  const errors: string[] = [];
  const warnings: string[] = [];
  
  // Critical errors (prevent production mode)
  if (!ENV.SUPABASE_URL) {
    errors.push('VITE_SUPABASE_URL is not configured');
  }
  
  if (!ENV.SUPABASE_ANON_KEY) {
    errors.push('VITE_SUPABASE_ANON_KEY is not configured');
  }
  
  // Optional warnings (features still work without these)
  if (!ENV.GROQ_API_KEY) {
    warnings.push('VITE_GROQ_API_KEY is not configured (AI features will be limited)');
  }
  
  return {
    valid: errors.length === 0,
    errors,
    warnings
  };
}

// Log configuration status (only in development and only once)
if (typeof window !== 'undefined' && import.meta.env?.MODE !== 'production') {
  const hasLoggedConfig = sessionStorage.getItem('config_logged');
  
  if (!hasLoggedConfig) {
    const config = validateConfig();
    
    if (FEATURES.USE_SUPABASE) {
      console.log(
        '%c✅ Nupi.id - Production Mode',
        'background: #10B981; color: white; font-weight: bold; padding: 4px 8px; border-radius: 4px;'
      );
      console.log('  🗄️  Database: Supabase Connected');
      console.log('  🔐 Auth: Enabled');
      console.log('  🤖 AI:', FEATURES.USE_GROQ_AI ? 'Groq AI Active' : 'Not configured');
    } else {
      console.log(
        '%c🎯 Nupi.id - Demo Mode',
        'background: #3B82F6; color: white; font-weight: bold; padding: 4px 8px; border-radius: 4px;'
      );
      console.log('  💾 Storage: Browser localStorage');
      console.log('  ⚡ Status: Ready to use!');
      console.log('  💡 Upgrade: See banner at top or SETUP_NOW.md');
    }
    
    sessionStorage.setItem('config_logged', 'true');
  }
}