import { Hono } from 'npm:hono';
import { createClient } from 'npm:@supabase/supabase-js@2.39.7';
import { z } from 'npm:zod';
import { aiOrchestrator } from './aiOrchestrator.tsx';
import { blockchainEngine } from './blockchainEngine.tsx';
import * as crypto from 'node:crypto';

const app = new Hono();

const getSupabase = () => {
  return createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
  );
};

// Auth middleware with role detection
const authMiddleware = async (c: any, next: any) => {
  const authHeader = c.req.header('Authorization');
  if (!authHeader?.startsWith('Bearer ')) {
    return c.json({ error: 'Unauthorized' }, 401);
  }

  const token = authHeader.split(' ')[1];
  const supabase = getSupabase();
  
  const { data: { user }, error } = await supabase.auth.getUser(token);
  
  if (error || !user) {
    return c.json({ error: 'Invalid token' }, 401);
  }

  // Get user profile with role
  const { data: profile } = await supabase
    .from('profiles')
    .select('business_type, business_name')
    .eq('id', user.id)
    .single();

  c.set('user', user);
  c.set('profile', profile);
  await next();
};

// Utility: Calculate hash
function calculateHash(data: any): string {
  const str = JSON.stringify(data);
  return crypto.createHash('sha256').update(str).digest('hex');
}

// Utility: Log to blockchain using BlockchainEngine
async function logToBlockchain(
  userId: string, 
  transactionType: string, 
  transactionData: any,
  linkedPartyId?: string
): Promise<string> {
  const result = await blockchainEngine.writeBlock(
    userId,
    transactionType,
    transactionData,
    linkedPartyId
  );
  return result.blockHash;
}

// Schemas
const SupplyRequestSchema = z.object({
  distributorId: z.string().uuid(),
  items: z.array(z.object({
    productName: z.string(),
    quantity: z.number().positive(),
    urgency: z.enum(['LOW', 'MEDIUM', 'HIGH']),
  })),
  notes: z.string().optional(),
});

const DistributorOfferSchema = z.object({
  productName: z.string(),
  availableQuantity: z.number(),
  pricePerUnit: z.number(),
  minimumOrder: z.number(),
  deliveryDays: z.number(),
});

const ShipmentUpdateSchema = z.object({
  shipmentId: z.string().uuid(),
  status: z.enum(['PENDING', 'PROCESSING', 'SHIPPED', 'IN_TRANSIT', 'DELIVERED']),
  location: z.string().optional(),
  notes: z.string().optional(),
});

// ============================================
// SUPPLY REQUEST TABLE (Create if not exists)
// ============================================
// This would be added to SQL setup, but we'll handle it in code

async function ensureSupplyRequestTable(supabase: any) {
  // Check if table exists via RPC or just try to query
  // For now, we assume it exists or create via SQL migration
}

// ============================================
// UMKM: REQUEST SUPPLY FROM DISTRIBUTOR
// ============================================

app.post('/umkm/request-supply', authMiddleware, async (c) => {
  try {
    const user = c.get('user');
    const profile = c.get('profile');

    // Verify UMKM role
    if (profile.business_type === 'distributor') {
      return c.json({ error: 'This endpoint is for UMKM only' }, 403);
    }

    const body = await c.req.json();
    const validated = SupplyRequestSchema.parse(body);

    const supabase = getSupabase();

    // Verify distributor exists
    const { data: distributor } = await supabase
      .from('profiles')
      .select('id, business_name, business_type')
      .eq('id', validated.distributorId)
      .eq('business_type', 'distributor')
      .single();

    if (!distributor) {
      return c.json({ error: 'Distributor not found' }, 404);
    }

    // Create supply request
    const requestData = {
      umkm_id: user.id,
      umkm_name: profile.business_name,
      distributor_id: validated.distributorId,
      distributor_name: distributor.business_name,
      items: validated.items,
      notes: validated.notes,
      status: 'PENDING',
      created_at: new Date().toISOString(),
    };

    // Use KV store for supply requests
    const requestId = crypto.randomUUID();
    await supabase.from('kv_store_0de2bb3b').insert({
      key: `supply_request:${requestId}`,
      value: requestData,
    });

    // Log to blockchain for both parties
    const blockchainData = {
      action: 'SUPPLY_REQUEST',
      requestId,
      umkm: profile.business_name,
      distributor: distributor.business_name,
      items: validated.items,
    };

    const [umkmHash, distributorHash] = await Promise.all([
      logToBlockchain(user.id, 'SUPPLY_REQUEST_CREATED', blockchainData),
      logToBlockchain(validated.distributorId, 'SUPPLY_REQUEST_RECEIVED', blockchainData),
    ]);

    // AI Analysis: Match request with distributor capacity
    const aiPrompt = `Analyze this supply request and provide recommendations:

UMKM: ${profile.business_name}
Distributor: ${distributor.business_name}
Items Requested: ${JSON.stringify(validated.items, null, 2)}

Provide response in JSON format:
{
  "feasibilityScore": <number 0-100>,
  "estimatedFulfillmentDays": <number>,
  "recommendations": ["<rec1>", "<rec2>"],
  "risks": ["<risk1>", "<risk2>"],
  "alternativeSuggestions": ["<alt1>", "<alt2>"]
}`;

    const aiResponse = await aiOrchestrator.chat(aiPrompt, []);
    let aiAnalysis;
    
    try {
      const jsonMatch = aiResponse.match(/\{[\s\S]*\}/);
      aiAnalysis = jsonMatch ? JSON.parse(jsonMatch[0]) : null;
    } catch {
      aiAnalysis = null;
    }

    return c.json({
      success: true,
      requestId,
      request: requestData,
      blockchainHashes: {
        umkm: umkmHash,
        distributor: distributorHash,
      },
      aiAnalysis,
      message: 'Supply request sent to distributor',
    });
  } catch (error: any) {
    console.error('Supply request error:', error);
    return c.json({ error: error.message }, 500);
  }
});

// ============================================
// UMKM: GET MY SUPPLY REQUESTS
// ============================================

app.get('/umkm/my-requests', authMiddleware, async (c) => {
  try {
    const user = c.get('user');
    const profile = c.get('profile');

    if (profile.business_type === 'distributor') {
      return c.json({ error: 'This endpoint is for UMKM only' }, 403);
    }

    const supabase = getSupabase();

    // Get all supply requests from KV
    const { data: kvData } = await supabase
      .from('kv_store_0de2bb3b')
      .select('*')
      .like('key', 'supply_request:%');

    const requests = kvData
      ?.filter((kv: any) => kv.value.umkm_id === user.id)
      .map((kv: any) => ({
        requestId: kv.key.replace('supply_request:', ''),
        ...kv.value,
      })) || [];

    return c.json({
      success: true,
      requests,
      totalRequests: requests.length,
    });
  } catch (error: any) {
    console.error('Get requests error:', error);
    return c.json({ error: error.message }, 500);
  }
});

// ============================================
// UMKM: VIEW DISTRIBUTOR CATALOG
// ============================================

app.get('/umkm/distributor-catalog/:distributorId', authMiddleware, async (c) => {
  try {
    const user = c.get('user');
    const profile = c.get('profile');
    const distributorId = c.req.param('distributorId');

    if (profile.business_type === 'distributor') {
      return c.json({ error: 'This endpoint is for UMKM only' }, 403);
    }

    const supabase = getSupabase();

    // Verify distributor
    const { data: distributor } = await supabase
      .from('profiles')
      .select('business_name')
      .eq('id', distributorId)
      .eq('business_type', 'distributor')
      .single();

    if (!distributor) {
      return c.json({ error: 'Distributor not found' }, 404);
    }

    // Get distributor's inventory
    const { data: inventory } = await supabase
      .from('inventory_items')
      .select('*')
      .eq('user_id', distributorId);

    // AI: Recommend items based on UMKM's purchase history
    const { data: umkmInventory } = await supabase
      .from('inventory_items')
      .select('nama_barang, kategori')
      .eq('user_id', user.id);

    const aiPrompt = `Analyze this UMKM's inventory needs and recommend relevant items from distributor:

UMKM Current Inventory: ${JSON.stringify(umkmInventory?.slice(0, 10), null, 2)}
Distributor Catalog: ${JSON.stringify(inventory?.slice(0, 20), null, 2)}

Provide response in JSON format:
{
  "recommendations": [
    {
      "itemId": "<id>",
      "itemName": "<name>",
      "reason": "<reason>",
      "priority": "HIGH" | "MEDIUM" | "LOW"
    }
  ],
  "insights": ["<insight1>", "<insight2>"]
}`;

    let recommendations;
    try {
      const aiResponse = await aiOrchestrator.chat(aiPrompt, []);
      const jsonMatch = aiResponse.match(/\{[\s\S]*\}/);
      recommendations = jsonMatch ? JSON.parse(jsonMatch[0]) : null;
    } catch {
      recommendations = null;
    }

    return c.json({
      success: true,
      distributor: {
        id: distributorId,
        name: distributor.business_name,
      },
      catalog: inventory || [],
      aiRecommendations: recommendations,
    });
  } catch (error: any) {
    console.error('Catalog view error:', error);
    return c.json({ error: error.message }, 500);
  }
});

// ============================================
// UMKM: VIEW SHIPMENT STATUS
// ============================================

app.get('/umkm/shipments', authMiddleware, async (c) => {
  try {
    const user = c.get('user');
    const profile = c.get('profile');

    if (profile.business_type === 'distributor') {
      return c.json({ error: 'This endpoint is for UMKM only' }, 403);
    }

    const supabase = getSupabase();

    // Get shipments from KV
    const { data: kvData } = await supabase
      .from('kv_store_0de2bb3b')
      .select('*')
      .like('key', 'shipment:%');

    const shipments = kvData
      ?.filter((kv: any) => kv.value.umkm_id === user.id)
      .map((kv: any) => ({
        shipmentId: kv.key.replace('shipment:', ''),
        ...kv.value,
      })) || [];

    return c.json({
      success: true,
      shipments,
      totalShipments: shipments.length,
      activeShipments: shipments.filter((s: any) => 
        ['PROCESSING', 'SHIPPED', 'IN_TRANSIT'].includes(s.status)
      ).length,
    });
  } catch (error: any) {
    console.error('Shipments view error:', error);
    return c.json({ error: error.message }, 500);
  }
});

// ============================================
// UMKM: PURCHASE HISTORY
// ============================================

app.get('/umkm/purchase-history/:distributorId', authMiddleware, async (c) => {
  try {
    const user = c.get('user');
    const profile = c.get('profile');
    const distributorId = c.req.param('distributorId');

    if (profile.business_type === 'distributor') {
      return c.json({ error: 'This endpoint is for UMKM only' }, 403);
    }

    const supabase = getSupabase();

    // Get blockchain history between UMKM and distributor
    const { data: umkmBlocks } = await supabase
      .from('blockchain_ledger')
      .select('*')
      .eq('user_id', user.id)
      .contains('transaction_data', { distributor_id: distributorId });

    const { data: distributorBlocks } = await supabase
      .from('blockchain_ledger')
      .select('*')
      .eq('user_id', distributorId)
      .contains('transaction_data', { umkm_id: user.id });

    const allTransactions = [...(umkmBlocks || []), ...(distributorBlocks || [])]
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

    // AI: Analyze purchase patterns
    const aiPrompt = `Analyze this purchase history and provide insights:

Transactions: ${JSON.stringify(allTransactions.slice(0, 10).map(t => ({
  type: t.transaction_type,
  date: t.timestamp,
  data: t.transaction_data,
})), null, 2)}

Provide response in JSON format:
{
  "totalTransactions": <number>,
  "averageOrderValue": <number>,
  "frequencyPattern": "WEEKLY" | "BIWEEKLY" | "MONTHLY" | "IRREGULAR",
  "topProducts": ["<product1>", "<product2>"],
  "insights": ["<insight1>", "<insight2>"],
  "predictions": ["<prediction1>", "<prediction2>"]
}`;

    let analysis;
    try {
      const aiResponse = await aiOrchestrator.chat(aiPrompt, []);
      const jsonMatch = aiResponse.match(/\{[\s\S]*\}/);
      analysis = jsonMatch ? JSON.parse(jsonMatch[0]) : null;
    } catch {
      analysis = null;
    }

    return c.json({
      success: true,
      history: allTransactions,
      aiAnalysis: analysis,
    });
  } catch (error: any) {
    console.error('Purchase history error:', error);
    return c.json({ error: error.message }, 500);
  }
});

// ============================================
// DISTRIBUTOR: VIEW UMKM NEEDS
// ============================================

app.get('/distributor/umkm-needs', authMiddleware, async (c) => {
  try {
    const user = c.get('user');
    const profile = c.get('profile');

    if (profile.business_type !== 'distributor') {
      return c.json({ error: 'This endpoint is for distributors only' }, 403);
    }

    const supabase = getSupabase();

    // Get all supply requests for this distributor
    const { data: kvData } = await supabase
      .from('kv_store_0de2bb3b')
      .select('*')
      .like('key', 'supply_request:%');

    const requests = kvData
      ?.filter((kv: any) => kv.value.distributor_id === user.id)
      .map((kv: any) => ({
        requestId: kv.key.replace('supply_request:', ''),
        ...kv.value,
      })) || [];

    // AI: Aggregate demand analysis
    const aiPrompt = `Analyze these supply requests and provide demand insights:

Requests: ${JSON.stringify(requests.slice(0, 20).map(r => ({
  umkm: r.umkm_name,
  items: r.items,
  status: r.status,
  date: r.created_at,
})), null, 2)}

Provide response in JSON format:
{
  "totalRequests": <number>,
  "topDemandedProducts": [
    {"product": "<name>", "totalQuantity": <number>, "urgentCount": <number>}
  ],
  "demandTrend": "INCREASING" | "STABLE" | "DECREASING",
  "fulfillmentRate": <number>,
  "recommendations": ["<rec1>", "<rec2>"],
  "supplyGaps": ["<gap1>", "<gap2>"]
}`;

    let demandAnalysis;
    try {
      const aiResponse = await aiOrchestrator.chat(aiPrompt, []);
      const jsonMatch = aiResponse.match(/\{[\s\S]*\}/);
      demandAnalysis = jsonMatch ? JSON.parse(jsonMatch[0]) : null;
    } catch {
      demandAnalysis = null;
    }

    return c.json({
      success: true,
      requests,
      pendingRequests: requests.filter((r: any) => r.status === 'PENDING').length,
      aiDemandAnalysis: demandAnalysis,
    });
  } catch (error: any) {
    console.error('UMKM needs error:', error);
    return c.json({ error: error.message }, 500);
  }
});

// ============================================
// DISTRIBUTOR: UPDATE SUPPLY REQUEST STATUS
// ============================================

app.patch('/distributor/request/:requestId/status', authMiddleware, async (c) => {
  try {
    const user = c.get('user');
    const profile = c.get('profile');
    const requestId = c.req.param('requestId');
    const { status, notes } = await c.req.json();

    if (profile.business_type !== 'distributor') {
      return c.json({ error: 'This endpoint is for distributors only' }, 403);
    }

    const supabase = getSupabase();

    // Get request
    const { data: kvData } = await supabase
      .from('kv_store_0de2bb3b')
      .select('*')
      .eq('key', `supply_request:${requestId}`)
      .single();

    if (!kvData || kvData.value.distributor_id !== user.id) {
      return c.json({ error: 'Request not found or unauthorized' }, 404);
    }

    // Update status
    const updatedRequest = {
      ...kvData.value,
      status,
      notes,
      updated_at: new Date().toISOString(),
    };

    await supabase
      .from('kv_store_0de2bb3b')
      .update({ value: updatedRequest })
      .eq('key', `supply_request:${requestId}`);

    // Log to blockchain
    const blockchainData = {
      action: 'SUPPLY_REQUEST_STATUS_UPDATE',
      requestId,
      oldStatus: kvData.value.status,
      newStatus: status,
      distributor: profile.business_name,
    };

    await Promise.all([
      logToBlockchain(user.id, 'SUPPLY_REQUEST_UPDATED', blockchainData),
      logToBlockchain(kvData.value.umkm_id, 'SUPPLY_REQUEST_STATUS_CHANGED', blockchainData),
    ]);

    return c.json({
      success: true,
      request: updatedRequest,
      message: 'Request status updated',
    });
  } catch (error: any) {
    console.error('Status update error:', error);
    return c.json({ error: error.message }, 500);
  }
});

// ============================================
// DISTRIBUTOR: CREATE SHIPMENT
// ============================================

app.post('/distributor/create-shipment', authMiddleware, async (c) => {
  try {
    const user = c.get('user');
    const profile = c.get('profile');
    const { requestId, items, estimatedDelivery } = await c.req.json();

    if (profile.business_type !== 'distributor') {
      return c.json({ error: 'This endpoint is for distributors only' }, 403);
    }

    const supabase = getSupabase();

    // Get request
    const { data: kvData } = await supabase
      .from('kv_store_0de2bb3b')
      .select('*')
      .eq('key', `supply_request:${requestId}`)
      .single();

    if (!kvData || kvData.value.distributor_id !== user.id) {
      return c.json({ error: 'Request not found or unauthorized' }, 404);
    }

    // Create shipment
    const shipmentId = crypto.randomUUID();
    const shipmentData = {
      shipment_id: shipmentId,
      request_id: requestId,
      distributor_id: user.id,
      distributor_name: profile.business_name,
      umkm_id: kvData.value.umkm_id,
      umkm_name: kvData.value.umkm_name,
      items,
      status: 'PROCESSING',
      estimated_delivery: estimatedDelivery,
      created_at: new Date().toISOString(),
      tracking: [],
    };

    await supabase.from('kv_store_0de2bb3b').insert({
      key: `shipment:${shipmentId}`,
      value: shipmentData,
    });

    // Generate QR code
    const qrData = `NUPI-SHIPMENT-${shipmentId.substring(0, 8)}`;
    await supabase.from('qr_supply_chain').insert({
      user_id: user.id,
      product_name: `Shipment for ${kvData.value.umkm_name}`,
      journey: [{
        location: 'Distributor Warehouse',
        timestamp: new Date().toISOString(),
        status: 'PROCESSING',
      }],
      qr_code: qrData,
      blockchain_hash: calculateHash(shipmentData),
    });

    // Log to blockchain
    const blockchainData = {
      action: 'SHIPMENT_CREATED',
      shipmentId,
      requestId,
      items,
    };

    await Promise.all([
      logToBlockchain(user.id, 'SHIPMENT_INITIATED', blockchainData),
      logToBlockchain(kvData.value.umkm_id, 'SHIPMENT_INCOMING', blockchainData),
    ]);

    return c.json({
      success: true,
      shipment: shipmentData,
      qrCode: qrData,
      message: 'Shipment created successfully',
    });
  } catch (error: any) {
    console.error('Create shipment error:', error);
    return c.json({ error: error.message }, 500);
  }
});

// ============================================
// DISTRIBUTOR: UMKM DEMAND PREDICTION
// ============================================

app.get('/distributor/predict-umkm-demand/:umkmId', authMiddleware, async (c) => {
  try {
    const user = c.get('user');
    const profile = c.get('profile');
    const umkmId = c.req.param('umkmId');

    if (profile.business_type !== 'distributor') {
      return c.json({ error: 'This endpoint is for distributors only' }, 403);
    }

    const supabase = getSupabase();

    // Get UMKM's purchase history
    const { data: history } = await supabase
      .from('blockchain_ledger')
      .select('*')
      .eq('user_id', umkmId)
      .or(`transaction_data->distributor_id.eq.${user.id}`);

    // Get UMKM's inventory movements
    const { data: movements } = await supabase
      .from('inventory_movements')
      .select('*')
      .eq('user_id', umkmId)
      .order('tanggal', { ascending: false })
      .limit(50);

    // AI: Predict demand
    const aiPrompt = `Predict UMKM demand for next month based on this data:

Purchase History: ${JSON.stringify(history?.slice(0, 15).map(h => ({
  date: h.timestamp,
  type: h.transaction_type,
  data: h.transaction_data,
})), null, 2)}

Inventory Movements: ${JSON.stringify(movements?.slice(0, 20).map(m => ({
  date: m.tanggal,
  type: m.tipe,
  quantity: m.jumlah,
})), null, 2)}

Provide response in JSON format:
{
  "predictions": [
    {
      "product": "<name>",
      "predictedQuantity": <number>,
      "confidence": <number 0-100>,
      "expectedOrderDate": "<ISO date>",
      "reasoning": "<explanation>"
    }
  ],
  "overallDemandTrend": "INCREASING" | "STABLE" | "DECREASING",
  "recommendations": ["<rec1>", "<rec2>"],
  "riskFactors": ["<risk1>", "<risk2>"]
}`;

    const aiResponse = await aiOrchestrator.chat(aiPrompt, []);
    let prediction;
    
    try {
      const jsonMatch = aiResponse.match(/\{[\s\S]*\}/);
      prediction = jsonMatch ? JSON.parse(jsonMatch[0]) : null;
    } catch {
      prediction = null;
    }

    return c.json({
      success: true,
      umkmId,
      prediction,
      dataPoints: {
        historyEntries: history?.length || 0,
        inventoryMovements: movements?.length || 0,
      },
    });
  } catch (error: any) {
    console.error('Demand prediction error:', error);
    return c.json({ error: error.message }, 500);
  }
});

// ============================================
// SHARED: PRICE ANOMALY DETECTION
// ============================================

app.post('/shared/detect-price-anomaly', authMiddleware, async (c) => {
  try {
    const user = c.get('user');
    const { productName, currentPrice, historicalPrices } = await c.req.json();

    // AI: Detect price anomalies
    const aiPrompt = `Analyze this price data for anomalies:

Product: ${productName}
Current Price: Rp ${currentPrice}
Historical Prices: ${JSON.stringify(historicalPrices, null, 2)}

Provide response in JSON format:
{
  "isAnomaly": <boolean>,
  "anomalyScore": <number 0-100>,
  "expectedPriceRange": {"min": <number>, "max": <number>},
  "priceChange": <percentage>,
  "severity": "LOW" | "MEDIUM" | "HIGH",
  "possibleCauses": ["<cause1>", "<cause2>"],
  "recommendation": "<string>"
}`;

    const aiResponse = await aiOrchestrator.chat(aiPrompt, []);
    let analysis;
    
    try {
      const jsonMatch = aiResponse.match(/\{[\s\S]*\}/);
      analysis = jsonMatch ? JSON.parse(jsonMatch[0]) : null;
    } catch {
      analysis = null;
    }

    // Log if anomaly detected
    if (analysis?.isAnomaly) {
      await logToBlockchain(user.id, 'PRICE_ANOMALY_DETECTED', {
        product: productName,
        currentPrice,
        anomalyScore: analysis.anomalyScore,
      });
    }

    return c.json({
      success: true,
      analysis,
    });
  } catch (error: any) {
    console.error('Anomaly detection error:', error);
    return c.json({ error: error.message }, 500);
  }
});

// ============================================
// SHARED: TWO-WAY RISK ASSESSMENT
// ============================================

app.post('/shared/risk-assessment', authMiddleware, async (c) => {
  try {
    const user = c.get('user');
    const profile = c.get('profile');
    const { partnerId, assessmentType } = await c.req.json();

    const supabase = getSupabase();

    // Get partner profile
    const { data: partner } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', partnerId)
      .single();

    if (!partner) {
      return c.json({ error: 'Partner not found' }, 404);
    }

    // Get blockchain history between parties
    const { data: sharedHistory } = await supabase
      .from('blockchain_ledger')
      .select('*')
      .or(`user_id.eq.${user.id},user_id.eq.${partnerId}`)
      .order('timestamp', { ascending: false })
      .limit(50);

    // AI: Two-way risk assessment
    const aiPrompt = `Perform two-way risk assessment for this business relationship:

Party A (${profile.business_type}): ${profile.business_name}
Party B (${partner.business_type}): ${partner.business_name}

Shared Transaction History: ${JSON.stringify(sharedHistory?.slice(0, 20).map(h => ({
  date: h.timestamp,
  type: h.transaction_type,
  party: h.user_id === user.id ? 'A' : 'B',
})), null, 2)}

Provide response in JSON format:
{
  "overallRiskScore": <number 0-100>,
  "riskLevel": "LOW" | "MEDIUM" | "HIGH",
  "risks": {
    "forPartyA": [
      {"category": "<category>", "severity": "LOW|MEDIUM|HIGH", "description": "<desc>"}
    ],
    "forPartyB": [
      {"category": "<category>", "severity": "LOW|MEDIUM|HIGH", "description": "<desc>"}
    ]
  },
  "trustScore": <number 0-100>,
  "recommendations": {
    "forPartyA": ["<rec1>", "<rec2>"],
    "forPartyB": ["<rec1>", "<rec2>"]
  },
  "relationshipHealth": "EXCELLENT" | "GOOD" | "FAIR" | "POOR"
}`;

    const aiResponse = await aiOrchestrator.chat(aiPrompt, []);
    let assessment;
    
    try {
      const jsonMatch = aiResponse.match(/\{[\s\S]*\}/);
      assessment = jsonMatch ? JSON.parse(jsonMatch[0]) : null;
    } catch {
      assessment = null;
    }

    // Log assessment
    await logToBlockchain(user.id, 'RISK_ASSESSMENT_PERFORMED', {
      partnerId,
      assessmentType,
      riskScore: assessment?.overallRiskScore,
    });

    return c.json({
      success: true,
      assessment,
      transactionCount: sharedHistory?.length || 0,
    });
  } catch (error: any) {
    console.error('Risk assessment error:', error);
    return c.json({ error: error.message }, 500);
  }
});

// ============================================
// SHARED: SUPPLY RECOMMENDATIONS
// ============================================

app.post('/shared/supply-recommendations', authMiddleware, async (c) => {
  try {
    const user = c.get('user');
    const profile = c.get('profile');

    const supabase = getSupabase();

    // Get user's inventory
    const { data: inventory } = await supabase
      .from('inventory_items')
      .select('*')
      .eq('user_id', user.id);

    // Get connected partners
    const { data: blockchain } = await supabase
      .from('blockchain_ledger')
      .select('transaction_data')
      .eq('user_id', user.id)
      .limit(100);

    // Extract partner IDs
    const partnerIds = new Set<string>();
    blockchain?.forEach((b: any) => {
      if (b.transaction_data?.distributor_id) partnerIds.add(b.transaction_data.distributor_id);
      if (b.transaction_data?.umkm_id) partnerIds.add(b.transaction_data.umkm_id);
    });

    // AI: Cross-role supply recommendations
    const aiPrompt = `Provide supply chain recommendations based on this data:

User Role: ${profile.business_type}
User Inventory: ${JSON.stringify(inventory?.slice(0, 20), null, 2)}
Connected Partners: ${partnerIds.size}

Provide response in JSON format:
{
  "recommendations": [
    {
      "type": "STOCK_OPTIMIZATION" | "NEW_SUPPLIER" | "DEMAND_MATCH" | "COST_REDUCTION",
      "priority": "HIGH" | "MEDIUM" | "LOW",
      "title": "<title>",
      "description": "<description>",
      "expectedBenefit": "<benefit>",
      "actionItems": ["<action1>", "<action2>"]
    }
  ],
  "supplyChainHealth": <number 0-100>,
  "insights": ["<insight1>", "<insight2>"]
}`;

    const aiResponse = await aiOrchestrator.chat(aiPrompt, []);
    let recommendations;
    
    try {
      const jsonMatch = aiResponse.match(/\{[\s\S]*\}/);
      recommendations = jsonMatch ? JSON.parse(jsonMatch[0]) : null;
    } catch {
      recommendations = null;
    }

    return c.json({
      success: true,
      recommendations,
      userRole: profile.business_type,
      connectedPartners: partnerIds.size,
    });
  } catch (error: any) {
    console.error('Recommendations error:', error);
    return c.json({ error: error.message }, 500);
  }
});

export default app;