/**
 * NUPI.ID PRODUCTION SERVER
 * Complete backend API with Finance, Inventory, Trust & Security, Distributor, and Supply Chain Integration
 * 
 * Architecture: Modular route-based system
 * - systemRoutes.tsx - Health, status, auth, stock alerts
 * - financeRoutes.tsx - Finance management
 * - inventoryRoutes.tsx - Inventory management
 * - trustRoutes.tsx - Blockchain, supplier, invoice, QR, audit
 * - distributorRoutes.tsx - Distributor-specific features with AI
 * - supplyChainIntegration.tsx - UMKM-Distributor cross-role integration
 */

import { Hono } from "npm:hono@4";
import { cors } from "npm:hono/cors";
import { logger as honoLogger } from "npm:hono/logger";
import {
  rateLimit,
  securityHeaders,
  bodyLimit,
  timeout,
  extractAuthToken,
  verifyAuthToken,
} from "./security.ts";

// Import routes
import { systemRoutes } from "./systemRoutes.tsx";
import { financeRoutes } from "./financeRoutes.tsx";
import { inventoryRoutes } from "./inventoryRoutes.tsx";
import { trustRoutes } from "./trustRoutes.tsx";
import distributorRoutes from "./distributorRoutes.tsx";
import supplyChainRoutes from "./supplyChainIntegration.tsx";

const app = new Hono();

// ============================================
// GLOBAL MIDDLEWARE
// ============================================

// Request timeout (30 seconds)
app.use('*', timeout(30000));

// Security headers
app.use('*', securityHeaders);

// Request body size limit (10MB for file uploads)
app.use('*', bodyLimit(10 * 1024 * 1024));

// Enable logger
app.use('*', honoLogger(console.log));

// CORS - Allow all origins for development
app.use("/*", cors({
  origin: "*",
  allowHeaders: ["Content-Type", "Authorization"],
  allowMethods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
  exposeHeaders: ["Content-Length"],
  maxAge: 600,
  credentials: true,
}));

// Global rate limiting (100 requests per 15 minutes per IP)
app.use('/make-server-0de2bb3b/*', rateLimit());

// ============================================
// AUTH MIDDLEWARE
// ============================================

async function authMiddleware(c: any, next: any) {
  const token = extractAuthToken(c.req.header('Authorization') || '');
  
  if (!token) {
    return c.json({ error: 'Unauthorized - Missing token' }, 401);
  }

  const { userId, error } = await verifyAuthToken(token);
  
  if (error || !userId) {
    return c.json({ error: 'Unauthorized - Invalid token' }, 401);
  }

  c.set('userId', userId);
  await next();
}

// ============================================
// MOUNT ROUTES
// ============================================

// System routes (no auth required for health/status)
app.route('/', systemRoutes);

// Protected routes - apply auth middleware
app.use('/make-server-0de2bb3b/finance/*', authMiddleware);
app.use('/make-server-0de2bb3b/inventory/*', authMiddleware);
app.use('/make-server-0de2bb3b/blockchain/*', authMiddleware);
app.use('/make-server-0de2bb3b/supplier/*', authMiddleware);
app.use('/make-server-0de2bb3b/invoice/*', authMiddleware);
app.use('/make-server-0de2bb3b/qr/generate', authMiddleware);
app.use('/make-server-0de2bb3b/qr/history', authMiddleware);
app.use('/make-server-0de2bb3b/audit/*', authMiddleware);
app.use('/make-server-0de2bb3b/stock/*', authMiddleware);

// Mount route modules
app.route('/', financeRoutes);
app.route('/', inventoryRoutes);
app.route('/', trustRoutes);
app.route('/', distributorRoutes);
app.route('/', supplyChainRoutes);

// ============================================
// ERROR HANDLING
// ============================================

app.onError((err, c) => {
  console.error('Server error:', err);
  return c.json({ 
    error: 'Internal server error',
    message: err.message 
  }, 500);
});

// 404 handler
app.notFound((c) => {
  return c.json({ error: 'Not found' }, 404);
});

// ============================================
// START SERVER
// ============================================

console.log("🚀 Nupi.id Production Server starting...");
console.log("📦 Modules loaded:");
console.log("   ✅ System Routes (Health, Auth, Stock Alerts)");
console.log("   ✅ Finance API");
console.log("   ✅ Inventory API");
console.log("   ✅ Trust & Security (Blockchain, Supplier, Invoice, QR, Audit)");
console.log("   ✅ Distributor API (AI-powered features)");
console.log("   ✅ Supply Chain Integration (UMKM-Distributor cross-role integration)");
console.log("🔐 Security: RLS + Auth + Rate Limiting enabled");
console.log("🌐 Server ready on /make-server-0de2bb3b/*");

Deno.serve(app.fetch);