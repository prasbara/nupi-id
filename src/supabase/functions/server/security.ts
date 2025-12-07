/**
 * Security Middleware & Utilities
 * Provides rate limiting, input sanitization, and security headers
 */

import { Context, Next } from "npm:hono";
import { logger } from "./logger.ts";

// ============================================
// RATE LIMITING
// ============================================

interface RateLimitStore {
  [key: string]: {
    count: number;
    resetAt: number;
  };
}

const rateLimitStore: RateLimitStore = {};

// Clean up expired entries every 5 minutes
setInterval(() => {
  const now = Date.now();
  for (const key in rateLimitStore) {
    if (rateLimitStore[key].resetAt < now) {
      delete rateLimitStore[key];
    }
  }
}, 5 * 60 * 1000);

export interface RateLimitOptions {
  windowMs: number; // Time window in milliseconds
  maxRequests: number; // Max requests per window
  keyGenerator?: (c: Context) => string; // Custom key generator
}

/**
 * Rate limiting middleware
 * Default: 100 requests per 15 minutes per IP
 */
export function rateLimit(options?: Partial<RateLimitOptions>) {
  const config: RateLimitOptions = {
    windowMs: options?.windowMs || 15 * 60 * 1000, // 15 minutes
    maxRequests: options?.maxRequests || 100,
    keyGenerator: options?.keyGenerator || ((c: Context) => {
      // Get IP from headers (behind proxy) or connection
      return c.req.header('x-forwarded-for') || 
             c.req.header('x-real-ip') || 
             'unknown';
    }),
  };

  return async (c: Context, next: Next) => {
    const key = config.keyGenerator!(c);
    const now = Date.now();
    
    if (!rateLimitStore[key] || rateLimitStore[key].resetAt < now) {
      rateLimitStore[key] = {
        count: 1,
        resetAt: now + config.windowMs,
      };
    } else {
      rateLimitStore[key].count++;
    }

    const { count, resetAt } = rateLimitStore[key];

    // Set rate limit headers
    c.header('X-RateLimit-Limit', config.maxRequests.toString());
    c.header('X-RateLimit-Remaining', Math.max(0, config.maxRequests - count).toString());
    c.header('X-RateLimit-Reset', new Date(resetAt).toISOString());

    if (count > config.maxRequests) {
      logger.warn('Rate limit exceeded', { key, count, limit: config.maxRequests });
      return c.json({
        success: false,
        error: 'Terlalu banyak permintaan. Silakan coba lagi nanti.',
      }, 429);
    }

    await next();
  };
}

/**
 * Strict rate limit for sensitive endpoints (auth, etc)
 * 10 requests per 15 minutes
 */
export const strictRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  maxRequests: 10,
});

/**
 * Auth rate limit - per email
 * 5 attempts per 15 minutes
 */
export function authRateLimit() {
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    maxRequests: 5,
    keyGenerator: async (c: Context) => {
      try {
        const body = await c.req.json();
        return `auth:${body.email || 'unknown'}`;
      } catch {
        return 'auth:unknown';
      }
    },
  });
}

// ============================================
// INPUT SANITIZATION
// ============================================

/**
 * Sanitize string input - remove dangerous characters
 */
export function sanitizeString(input: string): string {
  if (typeof input !== 'string') return '';
  
  return input
    .trim()
    // Remove null bytes
    .replace(/\0/g, '')
    // Remove control characters except newline, tab, carriage return
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '')
    // Limit length
    .slice(0, 10000);
}

/**
 * Sanitize email input
 */
export function sanitizeEmail(email: string): string {
  if (typeof email !== 'string') return '';
  
  return email
    .trim()
    .toLowerCase()
    .slice(0, 255);
}

/**
 * Validate and sanitize integer
 */
export function sanitizeInteger(value: any, defaultValue: number = 0, min?: number, max?: number): number {
  const num = parseInt(value);
  
  if (isNaN(num)) return defaultValue;
  if (min !== undefined && num < min) return min;
  if (max !== undefined && num > max) return max;
  
  return num;
}

/**
 * Sanitize object - recursively sanitize all string values
 */
export function sanitizeObject(obj: any): any {
  if (typeof obj !== 'object' || obj === null) return obj;
  
  if (Array.isArray(obj)) {
    return obj.map(item => sanitizeObject(item));
  }
  
  const sanitized: any = {};
  for (const key in obj) {
    const value = obj[key];
    if (typeof value === 'string') {
      sanitized[key] = sanitizeString(value);
    } else if (typeof value === 'object') {
      sanitized[key] = sanitizeObject(value);
    } else {
      sanitized[key] = value;
    }
  }
  
  return sanitized;
}

/**
 * SQL Injection prevention - escape special characters
 */
export function escapeSqlLike(input: string): string {
  return input.replace(/[%_\\]/g, '\\$&');
}

// ============================================
// VALIDATION
// ============================================

/**
 * Validate email format
 */
export function isValidEmail(email: string): boolean {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email) && email.length <= 255;
}

/**
 * Validate password strength
 */
export function isValidPassword(password: string): { valid: boolean; message?: string } {
  if (password.length < 8) {
    return { valid: false, message: 'Password minimal 8 karakter' };
  }
  
  if (password.length > 72) { // bcrypt limitation
    return { valid: false, message: 'Password maksimal 72 karakter' };
  }
  
  // Check for at least one letter and one number
  if (!/[a-zA-Z]/.test(password) || !/[0-9]/.test(password)) {
    return { valid: false, message: 'Password harus mengandung huruf dan angka' };
  }
  
  return { valid: true };
}

/**
 * Validate UUID format
 */
export function isValidUUID(uuid: string): boolean {
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  return uuidRegex.test(uuid);
}

// ============================================
// SECURITY HEADERS
// ============================================

/**
 * Add security headers middleware
 */
export async function securityHeaders(c: Context, next: Next) {
  await next();
  
  // Prevent clickjacking
  c.header('X-Frame-Options', 'DENY');
  
  // Prevent MIME type sniffing
  c.header('X-Content-Type-Options', 'nosniff');
  
  // XSS Protection
  c.header('X-XSS-Protection', '1; mode=block');
  
  // Referrer Policy
  c.header('Referrer-Policy', 'strict-origin-when-cross-origin');
  
  // Content Security Policy
  c.header('Content-Security-Policy', "default-src 'self'; frame-ancestors 'none'");
  
  // Remove powered by header
  c.header('X-Powered-By', '');
}

// ============================================
// REQUEST SIZE LIMITING
// ============================================

/**
 * Limit request body size
 * Default: 1MB
 */
export function bodyLimit(maxSizeInBytes: number = 1024 * 1024) {
  return async (c: Context, next: Next) => {
    const contentLength = c.req.header('content-length');
    
    if (contentLength && parseInt(contentLength) > maxSizeInBytes) {
      logger.warn('Request body too large', { 
        size: contentLength, 
        limit: maxSizeInBytes 
      });
      
      return c.json({
        success: false,
        error: 'Request body terlalu besar',
      }, 413);
    }
    
    await next();
  };
}

// ============================================
// TIMEOUT MIDDLEWARE
// ============================================

/**
 * Request timeout middleware
 * Default: 30 seconds
 */
export function timeout(ms: number = 30000) {
  return async (c: Context, next: Next) => {
    const timeoutPromise = new Promise((_, reject) => {
      setTimeout(() => reject(new Error('Request timeout')), ms);
    });
    
    try {
      await Promise.race([next(), timeoutPromise]);
    } catch (error: any) {
      if (error.message === 'Request timeout') {
        logger.warn('Request timeout', { path: c.req.path });
        return c.json({
          success: false,
          error: 'Request timeout',
        }, 408);
      }
      throw error;
    }
  };
}

// ============================================
// AUTHORIZATION
// ============================================

/**
 * Extract and validate auth token from header
 */
export function extractAuthToken(c: Context): string | null {
  const authHeader = c.req.header('Authorization');
  
  if (!authHeader) return null;
  
  const parts = authHeader.split(' ');
  if (parts.length !== 2 || parts[0] !== 'Bearer') {
    return null;
  }
  
  return parts[1];
}

/**
 * Verify Supabase auth token
 */
export async function verifyAuthToken(token: string, supabase: any): Promise<{ user: any; error: any }> {
  try {
    const { data: { user }, error } = await supabase.auth.getUser(token);
    return { user, error };
  } catch (error) {
    return { user: null, error };
  }
}

// ============================================
// ERROR SANITIZATION
// ============================================

/**
 * Sanitize error message for production
 * Remove sensitive information from error messages
 */
export function sanitizeError(error: any, isDevelopment: boolean = false): string {
  if (isDevelopment) {
    return error?.message || 'Unknown error';
  }
  
  // Generic error message for production
  // Never expose internal error details
  return 'Terjadi kesalahan pada server';
}

/**
 * Check if error is a known safe error that can be shown to user
 */
export function isSafeError(error: any): boolean {
  const safeErrors = [
    'Validation error',
    'Not found',
    'Unauthorized',
    'Forbidden',
    'Rate limit exceeded',
  ];
  
  return safeErrors.some(safe => error?.message?.includes(safe));
}
