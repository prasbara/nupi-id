/**
 * Finance Routes
 * Handles all finance-related endpoints
 */

import { Hono } from "npm:hono@4";
import * as financeAPI from "./financeAPI.tsx";
import { sanitizeError } from "./security.ts";

export const financeRoutes = new Hono();

const BASE = "/make-server-0de2bb3b/finance";

/**
 * GET /finance/transactions
 * Get all transactions for authenticated user
 */
financeRoutes.get(`${BASE}/transactions`, async (c) => {
  try {
    const userId = c.get('userId');
    const result = await financeAPI.getTransactions(userId);
    
    if (!result.success) {
      return c.json({ error: result.error }, 400);
    }
    
    return c.json({
      success: true,
      data: result.data,
      count: result.count || 0
    });
  } catch (error: any) {
    return c.json({ error: sanitizeError(error) }, 500);
  }
});

/**
 * POST /finance/transactions
 * Create a new transaction
 */
financeRoutes.post(`${BASE}/transactions`, async (c) => {
  try {
    const userId = c.get('userId');
    const body = await c.req.json();
    
    const result = await financeAPI.createTransaction({
      ...body,
      user_id: userId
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
 * PUT /finance/transactions/:id
 * Update a transaction
 */
financeRoutes.put(`${BASE}/transactions/:id`, async (c) => {
  try {
    const userId = c.get('userId');
    const id = c.req.param('id');
    const body = await c.req.json();
    
    const result = await financeAPI.updateTransaction(id, body, userId);
    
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
 * DELETE /finance/transactions/:id
 * Delete a transaction
 */
financeRoutes.delete(`${BASE}/transactions/:id`, async (c) => {
  try {
    const userId = c.get('userId');
    const id = c.req.param('id');
    
    const result = await financeAPI.deleteTransaction(id, userId);
    
    if (!result.success) {
      return c.json({ error: result.error }, 400);
    }
    
    return c.json({ success: true });
  } catch (error: any) {
    return c.json({ error: sanitizeError(error) }, 500);
  }
});

/**
 * GET /finance/analytics
 * Get financial analytics
 */
financeRoutes.get(`${BASE}/analytics`, async (c) => {
  try {
    const userId = c.get('userId');
    const result = await financeAPI.getAnalytics(userId);
    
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
 * POST /finance/bulk-import
 * Bulk import transactions
 */
financeRoutes.post(`${BASE}/bulk-import`, async (c) => {
  try {
    const userId = c.get('userId');
    const body = await c.req.json();
    
    const result = await financeAPI.bulkImportTransactions(body.transactions, userId);
    
    if (!result.success) {
      return c.json({ error: result.error }, 400);
    }
    
    return c.json({
      success: true,
      data: result.data,
      count: result.count
    });
  } catch (error: any) {
    return c.json({ error: sanitizeError(error) }, 500);
  }
});
