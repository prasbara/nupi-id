/**
 * Inventory Routes
 * Handles all inventory-related endpoints
 */

import { Hono } from "npm:hono@4";
import * as inventoryAPI from "./inventoryAPI.tsx";
import { sanitizeError } from "./security.ts";

export const inventoryRoutes = new Hono();

const BASE = "/make-server-0de2bb3b/inventory";

/**
 * GET /inventory/items
 * Get all inventory items
 */
inventoryRoutes.get(`${BASE}/items`, async (c) => {
  try {
    const userId = c.get('userId');
    const result = await inventoryAPI.getInventoryItems(userId);
    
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
 * GET /inventory/items/:id
 * Get single inventory item
 */
inventoryRoutes.get(`${BASE}/items/:id`, async (c) => {
  try {
    const userId = c.get('userId');
    const id = c.req.param('id');
    
    const result = await inventoryAPI.getInventoryItem(id, userId);
    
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
 * POST /inventory/items
 * Create new inventory item
 */
inventoryRoutes.post(`${BASE}/items`, async (c) => {
  try {
    const userId = c.get('userId');
    const body = await c.req.json();
    
    const result = await inventoryAPI.createInventoryItem({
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
 * PUT /inventory/items/:id
 * Update inventory item
 */
inventoryRoutes.put(`${BASE}/items/:id`, async (c) => {
  try {
    const userId = c.get('userId');
    const id = c.req.param('id');
    const body = await c.req.json();
    
    const result = await inventoryAPI.updateInventoryItem(id, body, userId);
    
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
 * DELETE /inventory/items/:id
 * Delete inventory item
 */
inventoryRoutes.delete(`${BASE}/items/:id`, async (c) => {
  try {
    const userId = c.get('userId');
    const id = c.req.param('id');
    
    const result = await inventoryAPI.deleteInventoryItem(id, userId);
    
    if (!result.success) {
      return c.json({ error: result.error }, 400);
    }
    
    return c.json({ success: true });
  } catch (error: any) {
    return c.json({ error: sanitizeError(error) }, 500);
  }
});

/**
 * GET /inventory/movements
 * Get inventory movements
 */
inventoryRoutes.get(`${BASE}/movements`, async (c) => {
  try {
    const userId = c.get('userId');
    const result = await inventoryAPI.getInventoryMovements(userId);
    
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
 * POST /inventory/movements
 * Record inventory movement
 */
inventoryRoutes.post(`${BASE}/movements`, async (c) => {
  try {
    const userId = c.get('userId');
    const body = await c.req.json();
    
    const result = await inventoryAPI.createInventoryMovement({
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
 * GET /inventory/analytics
 * Get inventory analytics
 */
inventoryRoutes.get(`${BASE}/analytics`, async (c) => {
  try {
    const userId = c.get('userId');
    const result = await inventoryAPI.getAnalytics(userId);
    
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
 * POST /inventory/bulk-import
 * Bulk import inventory items
 */
inventoryRoutes.post(`${BASE}/bulk-import`, async (c) => {
  try {
    const userId = c.get('userId');
    const body = await c.req.json();
    
    const result = await inventoryAPI.bulkImportItems(body.items, userId);
    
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
