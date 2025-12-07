/**
 * Trust & Security Routes
 * Handles blockchain, supplier verification, invoice fraud, QR, and audit trail
 */

import { Hono } from "npm:hono@4";
import { createClient } from "npm:@supabase/supabase-js";
import * as blockchain from "./blockchain.tsx";
import * as supplierVerification from "./supplierVerification.tsx";
import * as invoiceOCR from "./invoiceOCR.tsx";
import * as qrSupplyChain from "./qrSupplyChain.tsx";
import { sanitizeError } from "./security.ts";

export const trustRoutes = new Hono();

const BASE = "/make-server-0de2bb3b";

const supabase = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
);

// ============================================
// BLOCKCHAIN ROUTES
// ============================================

/**
 * GET /blockchain/chain
 * Get blockchain ledger
 */
trustRoutes.get(`${BASE}/blockchain/chain`, async (c) => {
  try {
    const userId = c.get('userId');
    const result = await blockchain.getBlockchain(userId);
    
    if (!result.success) {
      return c.json({ error: result.error }, 400);
    }
    
    return c.json({
      success: true,
      blocks: result.blocks,
      count: result.count
    });
  } catch (error: any) {
    return c.json({ error: sanitizeError(error) }, 500);
  }
});

/**
 * GET /blockchain/verify
 * Verify blockchain integrity
 */
trustRoutes.get(`${BASE}/blockchain/verify`, async (c) => {
  try {
    const userId = c.get('userId');
    const result = await blockchain.verifyBlockchain(userId);
    
    return c.json({
      success: true,
      isValid: result.isValid,
      message: result.message
    });
  } catch (error: any) {
    return c.json({ error: sanitizeError(error) }, 500);
  }
});

/**
 * GET /blockchain/stats
 * Get blockchain statistics
 */
trustRoutes.get(`${BASE}/blockchain/stats`, async (c) => {
  try {
    const userId = c.get('userId');
    
    const { data: blocks, error } = await supabase
      .from('ledger_blocks')
      .select('*')
      .eq('user_id', userId);
    
    if (error) throw error;
    
    return c.json({
      success: true,
      totalBlocks: blocks?.length || 0,
      latestBlock: blocks?.[blocks.length - 1] || null
    });
  } catch (error: any) {
    return c.json({ error: sanitizeError(error) }, 500);
  }
});

// ============================================
// SUPPLIER VERIFICATION ROUTES
// ============================================

/**
 * POST /supplier/verify
 * Verify supplier and calculate score
 */
trustRoutes.post(`${BASE}/supplier/verify`, async (c) => {
  try {
    const userId = c.get('userId');
    const body = await c.req.json();
    
    const result = await supplierVerification.verifySupplier({
      ...body,
      userId
    });
    
    if (!result.success) {
      return c.json({ error: result.error }, 400);
    }
    
    return c.json({
      success: true,
      data: result.data
    });
  } catch (error: any) {
    return c.json({ error: sanitizeError(error) }, 500);
  }
});

/**
 * GET /supplier/scores
 * Get supplier scores history
 */
trustRoutes.get(`${BASE}/supplier/scores`, async (c) => {
  try {
    const userId = c.get('userId');
    
    const { data, error } = await supabase
      .from('supplier_scores')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });
    
    if (error) throw error;
    
    return c.json({
      success: true,
      data: data || [],
      count: data?.length || 0
    });
  } catch (error: any) {
    return c.json({ error: sanitizeError(error) }, 500);
  }
});

// ============================================
// INVOICE FRAUD DETECTION ROUTES
// ============================================

/**
 * POST /invoice/analyze
 * Analyze invoice for fraud
 */
trustRoutes.post(`${BASE}/invoice/analyze`, async (c) => {
  try {
    const userId = c.get('userId');
    const body = await c.req.json();
    
    const result = await invoiceOCR.analyzeInvoice(
      body.fileName,
      body.storageUrl,
      userId
    );
    
    if (!result.success) {
      return c.json({ error: result.error }, 400);
    }
    
    return c.json({
      success: true,
      data: result.data
    });
  } catch (error: any) {
    return c.json({ error: sanitizeError(error) }, 500);
  }
});

/**
 * GET /invoice/history
 * Get invoice analysis history
 */
trustRoutes.get(`${BASE}/invoice/history`, async (c) => {
  try {
    const userId = c.get('userId');
    
    const { data, error } = await supabase
      .from('invoices_raw')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(50);
    
    if (error) throw error;
    
    return c.json({
      success: true,
      data: data || [],
      count: data?.length || 0
    });
  } catch (error: any) {
    return c.json({ error: sanitizeError(error) }, 500);
  }
});

// ============================================
// QR SUPPLY CHAIN ROUTES
// ============================================

/**
 * POST /qr/generate
 * Generate QR code for product
 */
trustRoutes.post(`${BASE}/qr/generate`, async (c) => {
  try {
    const userId = c.get('userId');
    const body = await c.req.json();
    
    const result = await qrSupplyChain.generateQR({
      ...body,
      userId
    });
    
    if (!result.success) {
      return c.json({ error: result.error }, 400);
    }
    
    return c.json({
      success: true,
      data: result.data
    });
  } catch (error: any) {
    return c.json({ error: sanitizeError(error) }, 500);
  }
});

/**
 * GET /qr/scan/:qrId
 * Scan QR code (public endpoint)
 */
trustRoutes.get(`${BASE}/qr/scan/:qrId`, async (c) => {
  try {
    const qrId = c.req.param('qrId');
    const result = await qrSupplyChain.scanQR(qrId);
    
    if (!result.success) {
      return c.json({ error: result.error }, 404);
    }
    
    return c.json({
      success: true,
      data: result.data
    });
  } catch (error: any) {
    return c.json({ error: sanitizeError(error) }, 500);
  }
});

/**
 * GET /qr/history
 * Get QR code history
 */
trustRoutes.get(`${BASE}/qr/history`, async (c) => {
  try {
    const userId = c.get('userId');
    
    const { data, error } = await supabase
      .from('qr_supply_chain')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });
    
    if (error) throw error;
    
    return c.json({
      success: true,
      data: data || [],
      count: data?.length || 0
    });
  } catch (error: any) {
    return c.json({ error: sanitizeError(error) }, 500);
  }
});

// ============================================
// AUDIT TRAIL ROUTES
// ============================================

/**
 * GET /audit/trail
 * Get audit trail
 */
trustRoutes.get(`${BASE}/audit/trail`, async (c) => {
  try {
    const userId = c.get('userId');
    const action = c.req.query('action');
    const category = c.req.query('category');
    
    let query = supabase
      .from('audit_trail')
      .select('*')
      .eq('user_id', userId);
    
    if (action) {
      query = query.eq('action', action);
    }
    
    if (category) {
      query = query.eq('category', category);
    }
    
    const { data, error } = await query
      .order('timestamp', { ascending: false })
      .limit(100);
    
    if (error) throw error;
    
    return c.json({
      success: true,
      data: data || [],
      count: data?.length || 0
    });
  } catch (error: any) {
    return c.json({ error: sanitizeError(error) }, 500);
  }
});
