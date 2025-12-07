/**
 * System Routes
 * Handles health checks, status, auth, and stock alerts
 */

import { Hono } from "npm:hono@4";
import { createClient } from "npm:@supabase/supabase-js";
import * as emailService from "./emailService.tsx";
import { 
  sanitizeEmail, 
  sanitizeString, 
  isValidEmail, 
  isValidPassword,
  sanitizeError 
} from "./security.ts";

export const systemRoutes = new Hono();

const BASE = "/make-server-0de2bb3b";

const supabase = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
);

// ============================================
// HEALTH & STATUS
// ============================================

/**
 * GET /health
 * Health check endpoint
 */
systemRoutes.get(`${BASE}/health`, (c) => {
  return c.json({ 
    status: "ok",
    timestamp: new Date().toISOString(),
    service: "nupi-id-api"
  });
});

/**
 * GET /status
 * Get system status
 */
systemRoutes.get(`${BASE}/status`, (c) => {
  const emailStatus = emailService.getEmailServiceStatus();
  
  return c.json({
    status: "operational",
    timestamp: new Date().toISOString(),
    services: {
      api: "running",
      database: "connected",
      email: emailStatus.enabled ? "enabled" : "disabled",
      blockchain: "active",
      storage: "connected"
    },
    version: "1.0.0"
  });
});

// ============================================
// AUTH ROUTES
// ============================================

/**
 * POST /auth/signup-verify
 * Sign up with email verification
 */
systemRoutes.post(`${BASE}/auth/signup-verify`, async (c) => {
  try {
    const body = await c.req.json();
    const { email, password, name, businessName, businessType } = body;
    
    // Validate
    if (!email || !password || !name) {
      return c.json({ error: 'Missing required fields' }, 400);
    }
    
    const cleanEmail = sanitizeEmail(email);
    const cleanName = sanitizeString(name);
    const cleanBusinessName = sanitizeString(businessName || '');
    const cleanBusinessType = sanitizeString(businessType || '');
    
    if (!isValidEmail(cleanEmail)) {
      return c.json({ error: 'Invalid email format' }, 400);
    }
    
    if (!isValidPassword(password)) {
      return c.json({ error: 'Password must be at least 8 characters' }, 400);
    }
    
    // Create user
    const { data: authData, error: authError } = await supabase.auth.admin.createUser({
      email: cleanEmail,
      password: password,
      email_confirm: false,
      user_metadata: {
        name: cleanName,
        business_name: cleanBusinessName,
        business_type: cleanBusinessType
      }
    });
    
    if (authError) {
      if (authError.message.includes('already registered')) {
        return c.json({ error: 'Email already registered' }, 400);
      }
      throw authError;
    }
    
    if (!authData.user) {
      return c.json({ error: 'Failed to create user' }, 500);
    }
    
    // Create profile
    const { error: profileError } = await supabase
      .from('profiles')
      .insert({
        id: authData.user.id,
        name: cleanName,
        business_name: cleanBusinessName,
        business_type: cleanBusinessType,
        email_verified: false
      });
    
    if (profileError) {
      console.error('Profile creation error:', profileError);
    }
    
    // Generate verification token
    const verificationToken = crypto.randomUUID();
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours
    
    const { error: verifyError } = await supabase
      .from('email_verifications')
      .insert({
        user_id: authData.user.id,
        email: cleanEmail,
        token: verificationToken,
        expires_at: expiresAt.toISOString()
      });
    
    if (verifyError) {
      console.error('Verification token error:', verifyError);
    }
    
    // Send verification email
    const verificationUrl = `${Deno.env.get('FRONTEND_URL') || 'http://localhost:5173'}?token=${verificationToken}`;
    
    await emailService.sendVerificationEmail(cleanEmail, verificationUrl);
    
    return c.json({
      success: true,
      message: 'Registration successful. Please check your email to verify your account.',
      userId: authData.user.id
    });
    
  } catch (error: any) {
    console.error('Signup error:', error);
    return c.json({ error: sanitizeError(error) }, 500);
  }
});

/**
 * GET /auth/verify-email/:token
 * Verify email with token
 */
systemRoutes.get(`${BASE}/auth/verify-email/:token`, async (c) => {
  try {
    const token = c.req.param('token');
    
    if (!token) {
      return c.json({ error: 'Missing verification token' }, 400);
    }
    
    // Get verification record
    const { data: verification, error: verifyError } = await supabase
      .from('email_verifications')
      .select('*')
      .eq('token', token)
      .eq('verified', false)
      .single();
    
    if (verifyError || !verification) {
      return c.json({ error: 'Invalid or expired verification token' }, 400);
    }
    
    // Check expiration
    if (new Date(verification.expires_at) < new Date()) {
      return c.json({ error: 'Verification token has expired' }, 400);
    }
    
    // Update verification record
    const { error: updateError } = await supabase
      .from('email_verifications')
      .update({ verified: true })
      .eq('id', verification.id);
    
    if (updateError) {
      throw updateError;
    }
    
    // Update profile
    const { error: profileError } = await supabase
      .from('profiles')
      .update({ email_verified: true })
      .eq('id', verification.user_id);
    
    if (profileError) {
      console.error('Profile update error:', profileError);
    }
    
    return c.json({
      success: true,
      message: 'Email verified successfully'
    });
    
  } catch (error: any) {
    console.error('Email verification error:', error);
    return c.json({ error: sanitizeError(error) }, 500);
  }
});

// ============================================
// STOCK ALERTS
// ============================================

/**
 * POST /stock/check-alerts
 * Check and send stock alerts
 */
systemRoutes.post(`${BASE}/stock/check-alerts`, async (c) => {
  try {
    const userId = c.get('userId');
    
    // Get user profile
    const { data: profile } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .single();
    
    if (!profile || !profile.email_verified) {
      return c.json({ error: 'User not found or email not verified' }, 404);
    }
    
    // Get low stock items
    const { data: items, error } = await supabase
      .from('inventory_items')
      .select('*')
      .eq('user_id', userId)
      .lte('stok_saat_ini', supabase.raw('stok_minimum'));
    
    if (error) throw error;
    
    const lowStockItems = items || [];
    
    if (lowStockItems.length === 0) {
      return c.json({
        success: true,
        message: 'No low stock items',
        alerts: 0
      });
    }
    
    // Create alerts
    const alerts = lowStockItems.map(item => ({
      user_id: userId,
      item_id: item.id,
      item_name: item.nama_barang,
      current_stock: item.stok_saat_ini,
      minimum_stock: item.stok_minimum,
      alert_type: 'low_stock',
      is_read: false
    }));
    
    const { error: alertError } = await supabase
      .from('stock_alerts')
      .insert(alerts);
    
    if (alertError) {
      console.error('Alert creation error:', alertError);
    }
    
    // Send email notification (if enabled)
    try {
      const itemList = lowStockItems
        .map(item => `- ${item.nama_barang}: ${item.stok_saat_ini} ${item.satuan} (Min: ${item.stok_minimum})`)
        .join('\n');
      
      const emailHtml = `
        <h2>Peringatan Stok Rendah</h2>
        <p>Halo ${profile.name},</p>
        <p>Beberapa item inventory Anda memiliki stok rendah:</p>
        <pre>${itemList}</pre>
        <p>Silakan restock sesegera mungkin.</p>
        <p><a href="${Deno.env.get('FRONTEND_URL') || 'http://localhost:5173'}">Buka Nupi.id</a></p>
      `;
      
      await emailService.sendEmail(
        profile.email || '',
        'Peringatan Stok Rendah - Nupi.id',
        emailHtml
      );
    } catch (emailError) {
      console.error('Email notification error:', emailError);
    }
    
    return c.json({
      success: true,
      message: `${lowStockItems.length} stock alerts created`,
      alerts: lowStockItems.length,
      items: lowStockItems
    });
    
  } catch (error: any) {
    console.error('Stock alert error:', error);
    return c.json({ error: sanitizeError(error) }, 500);
  }
});