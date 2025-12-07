import { Hono } from 'npm:hono';
import { createClient } from 'npm:@supabase/supabase-js@2.39.7';
import { z } from 'npm:zod';
import { aiOrchestrator } from './aiOrchestrator.tsx';
import * as crypto from 'node:crypto';

const app = new Hono();

// Supabase client
const getSupabase = () => {
  return createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
  );
};

// Auth middleware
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

  c.set('user', user);
  await next();
};

// Schemas
const BlockchainLogSchema = z.object({
  transactionType: z.string(),
  transactionData: z.record(z.any()),
});

const SupplierVerifySchema = z.object({
  supplierName: z.string(),
  supplierEmail: z.string().email().optional(),
  supplierPhone: z.string().optional(),
  totalTransactions: z.number().optional(),
  totalValue: z.number().optional(),
  onTimeRate: z.number().optional(),
  qualityScore: z.number().optional(),
});

const InvoiceScanSchema = z.object({
  fileName: z.string(),
  fileUrl: z.string(),
  invoiceData: z.record(z.any()),
});

const QRGenerateSchema = z.object({
  productName: z.string(),
  journey: z.array(z.object({
    location: z.string(),
    timestamp: z.string(),
    status: z.string(),
  })),
});

const DemandPredictionSchema = z.object({
  productId: z.string(),
  historicalData: z.array(z.object({
    date: z.string(),
    quantity: z.number(),
  })),
});

// Utility: Calculate hash
function calculateHash(data: any): string {
  const str = JSON.stringify(data);
  return crypto.createHash('sha256').update(str).digest('hex');
}

// ============================================
// BLOCKCHAIN LEDGER ROUTES
// ============================================

// Write to blockchain
app.post('/blockchain/log', authMiddleware, async (c) => {
  try {
    const user = c.get('user');
    const body = await c.req.json();
    const validated = BlockchainLogSchema.parse(body);

    const supabase = getSupabase();

    // Get last block
    const { data: lastBlock } = await supabase
      .from('blockchain_ledger')
      .select('block_index, current_hash')
      .eq('user_id', user.id)
      .order('block_index', { ascending: false })
      .limit(1)
      .single();

    const blockIndex = lastBlock ? lastBlock.block_index + 1 : 0;
    const previousHash = lastBlock ? lastBlock.current_hash : '0';

    const blockData = {
      block_index: blockIndex,
      timestamp: new Date().toISOString(),
      transaction_type: validated.transactionType,
      transaction_data: validated.transactionData,
      previous_hash: previousHash,
    };

    const currentHash = calculateHash(blockData);

    const { data: newBlock, error } = await supabase
      .from('blockchain_ledger')
      .insert({
        user_id: user.id,
        ...blockData,
        current_hash: currentHash,
      })
      .select()
      .single();

    if (error) throw error;

    // Log to audit trail
    await supabase.from('audit_trail').insert({
      user_id: user.id,
      action: 'BLOCKCHAIN_LOG',
      table_name: 'blockchain_ledger',
      record_id: newBlock.id,
      new_data: blockData,
      created_at: new Date().toISOString(),
    });

    return c.json({
      success: true,
      block: newBlock,
      message: 'Blockchain entry created',
    });
  } catch (error: any) {
    console.error('Blockchain log error:', error);
    return c.json({ error: error.message }, 500);
  }
});

// Verify blockchain integrity
app.post('/blockchain/verify', authMiddleware, async (c) => {
  try {
    const user = c.get('user');
    const supabase = getSupabase();

    const { data: blocks, error } = await supabase
      .from('blockchain_ledger')
      .select('*')
      .eq('user_id', user.id)
      .order('block_index', { ascending: true });

    if (error) throw error;

    let isValid = true;
    const invalidBlocks: number[] = [];

    for (let i = 0; i < blocks.length; i++) {
      const block = blocks[i];
      
      // Verify hash
      const blockData = {
        block_index: block.block_index,
        timestamp: block.timestamp,
        transaction_type: block.transaction_type,
        transaction_data: block.transaction_data,
        previous_hash: block.previous_hash,
      };
      
      const calculatedHash = calculateHash(blockData);
      
      if (calculatedHash !== block.current_hash) {
        isValid = false;
        invalidBlocks.push(block.block_index);
      }

      // Verify chain linkage
      if (i > 0 && block.previous_hash !== blocks[i - 1].current_hash) {
        isValid = false;
        invalidBlocks.push(block.block_index);
      }
    }

    return c.json({
      isValid,
      totalBlocks: blocks.length,
      invalidBlocks,
      message: isValid ? 'Blockchain integrity verified' : 'Blockchain compromised',
    });
  } catch (error: any) {
    console.error('Blockchain verify error:', error);
    return c.json({ error: error.message }, 500);
  }
});

// Get audit trail
app.get('/blockchain/audit', authMiddleware, async (c) => {
  try {
    const user = c.get('user');
    const supabase = getSupabase();

    const { data: blocks, error } = await supabase
      .from('blockchain_ledger')
      .select('*')
      .eq('user_id', user.id)
      .order('block_index', { ascending: false })
      .limit(50);

    if (error) throw error;

    return c.json({
      success: true,
      blocks,
      totalEntries: blocks.length,
    });
  } catch (error: any) {
    console.error('Blockchain audit error:', error);
    return c.json({ error: error.message }, 500);
  }
});

// ============================================
// SUPPLIER VERIFICATION ROUTES
// ============================================

// Verify supplier with AI
app.post('/supplier/verify', authMiddleware, async (c) => {
  try {
    const user = c.get('user');
    const body = await c.req.json();
    const validated = SupplierVerifySchema.parse(body);

    // Use AI to calculate trust score
    const aiPrompt = `Analyze this supplier data and provide a trust score (0-100) and risk assessment:
    
Supplier: ${validated.supplierName}
Total Transactions: ${validated.totalTransactions || 0}
Total Value: Rp ${validated.totalValue || 0}
On-time Rate: ${validated.onTimeRate || 0}%
Quality Score: ${validated.qualityScore || 0}%

Provide response in JSON format:
{
  "trustScore": <number 0-100>,
  "riskLevel": "LOW" | "MEDIUM" | "HIGH",
  "recommendation": "<string>",
  "factors": ["<factor1>", "<factor2>"]
}`;

    const aiResponse = await aiOrchestrator.chat(aiPrompt, []);
    let aiAnalysis;
    
    try {
      const jsonMatch = aiResponse.match(/\{[\s\S]*\}/);
      aiAnalysis = jsonMatch ? JSON.parse(jsonMatch[0]) : {
        trustScore: 50,
        riskLevel: 'MEDIUM',
        recommendation: 'Manual review required',
        factors: [],
      };
    } catch {
      aiAnalysis = {
        trustScore: 50,
        riskLevel: 'MEDIUM',
        recommendation: 'Manual review required',
        factors: [],
      };
    }

    const supabase = getSupabase();

    // Create blockchain entry
    const blockchainHash = calculateHash({
      supplier: validated.supplierName,
      trustScore: aiAnalysis.trustScore,
      timestamp: new Date().toISOString(),
    });

    const { data: verification, error } = await supabase
      .from('supplier_verifications')
      .insert({
        user_id: user.id,
        supplier_name: validated.supplierName,
        supplier_email: validated.supplierEmail,
        supplier_phone: validated.supplierPhone,
        trust_score: aiAnalysis.trustScore,
        total_transactions: validated.totalTransactions || 0,
        total_value: validated.totalValue || 0,
        on_time_rate: validated.onTimeRate || 0,
        quality_score: validated.qualityScore || 0,
        risk_level: aiAnalysis.riskLevel,
        blockchain_hash: blockchainHash,
      })
      .select()
      .single();

    if (error) throw error;

    return c.json({
      success: true,
      verification,
      aiAnalysis,
      message: 'Supplier verified successfully',
    });
  } catch (error: any) {
    console.error('Supplier verification error:', error);
    return c.json({ error: error.message }, 500);
  }
});

// Get all verified suppliers
app.get('/supplier/list', authMiddleware, async (c) => {
  try {
    const user = c.get('user');
    const supabase = getSupabase();

    const { data: suppliers, error } = await supabase
      .from('supplier_verifications')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });

    if (error) throw error;

    return c.json({
      success: true,
      suppliers,
      totalSuppliers: suppliers.length,
      verifiedSuppliers: suppliers.filter(s => s.trust_score >= 70).length,
    });
  } catch (error: any) {
    console.error('Supplier list error:', error);
    return c.json({ error: error.message }, 500);
  }
});

// ============================================
// INVOICE FRAUD DETECTION ROUTES
// ============================================

// Scan invoice for fraud
app.post('/invoice/scan', authMiddleware, async (c) => {
  try {
    const user = c.get('user');
    const body = await c.req.json();
    const validated = InvoiceScanSchema.parse(body);

    // Use AI for fraud detection
    const aiPrompt = `Analyze this invoice data for potential fraud:

Invoice Data: ${JSON.stringify(validated.invoiceData, null, 2)}

Check for:
- Unusual amounts or patterns
- Duplicate invoices
- Suspicious vendor information
- Inconsistent dates
- Missing required fields

Provide response in JSON format:
{
  "fraudScore": <number 0-100>,
  "riskLevel": "LOW" | "MEDIUM" | "HIGH",
  "redFlags": ["<flag1>", "<flag2>"],
  "recommendation": "<string>"
}`;

    const aiResponse = await aiOrchestrator.chat(aiPrompt, []);
    let fraudAnalysis;
    
    try {
      const jsonMatch = aiResponse.match(/\{[\s\S]*\}/);
      fraudAnalysis = jsonMatch ? JSON.parse(jsonMatch[0]) : {
        fraudScore: 50,
        riskLevel: 'MEDIUM',
        redFlags: [],
        recommendation: 'Manual review required',
      };
    } catch {
      fraudAnalysis = {
        fraudScore: 50,
        riskLevel: 'MEDIUM',
        redFlags: [],
        recommendation: 'Manual review required',
      };
    }

    const supabase = getSupabase();

    const blockchainHash = calculateHash({
      invoice: validated.fileName,
      fraudScore: fraudAnalysis.fraudScore,
      timestamp: new Date().toISOString(),
    });

    const { data: scan, error } = await supabase
      .from('invoice_scans')
      .insert({
        user_id: user.id,
        file_name: validated.fileName,
        file_url: validated.fileUrl,
        scan_result: fraudAnalysis,
        fraud_score: fraudAnalysis.fraudScore,
        risk_level: fraudAnalysis.riskLevel,
        blockchain_hash: blockchainHash,
      })
      .select()
      .single();

    if (error) throw error;

    return c.json({
      success: true,
      scan,
      fraudAnalysis,
      message: 'Invoice scanned successfully',
    });
  } catch (error: any) {
    console.error('Invoice scan error:', error);
    return c.json({ error: error.message }, 500);
  }
});

// ============================================
// QR SUPPLY CHAIN ROUTES
// ============================================

// Generate QR code for supply chain tracking
app.post('/qr/generate', authMiddleware, async (c) => {
  try {
    const user = c.get('user');
    const body = await c.req.json();
    const validated = QRGenerateSchema.parse(body);

    const supabase = getSupabase();

    const blockchainHash = calculateHash({
      product: validated.productName,
      journey: validated.journey,
      timestamp: new Date().toISOString(),
    });

    // Generate QR code data
    const qrData = `NUPI-${user.id}-${Date.now()}-${blockchainHash.substring(0, 8)}`;

    const { data: qrRecord, error } = await supabase
      .from('qr_supply_chain')
      .insert({
        user_id: user.id,
        product_name: validated.productName,
        journey: validated.journey,
        qr_code: qrData,
        blockchain_hash: blockchainHash,
      })
      .select()
      .single();

    if (error) throw error;

    return c.json({
      success: true,
      qrCode: qrData,
      qrRecord,
      message: 'QR code generated successfully',
    });
  } catch (error: any) {
    console.error('QR generate error:', error);
    return c.json({ error: error.message }, 500);
  }
});

// Track QR code
app.get('/qr/track/:qrCode', authMiddleware, async (c) => {
  try {
    const qrCode = c.req.param('qrCode');
    const supabase = getSupabase();

    const { data: qrRecord, error } = await supabase
      .from('qr_supply_chain')
      .select('*')
      .eq('qr_code', qrCode)
      .single();

    if (error) throw error;

    return c.json({
      success: true,
      qrRecord,
      message: 'QR code tracked successfully',
    });
  } catch (error: any) {
    console.error('QR track error:', error);
    return c.json({ error: error.message }, 500);
  }
});

// ============================================
// AI PREDICTION ROUTES
// ============================================

// Demand prediction
app.post('/ai/demand-prediction', authMiddleware, async (c) => {
  try {
    const body = await c.req.json();
    const validated = DemandPredictionSchema.parse(body);

    const aiPrompt = `Analyze this historical sales data and predict demand for next week:

Product ID: ${validated.productId}
Historical Data:
${validated.historicalData.map(d => `${d.date}: ${d.quantity} units`).join('\n')}

Provide response in JSON format:
{
  "predictedQuantity": <number>,
  "confidence": <number 0-100>,
  "trend": "INCREASING" | "DECREASING" | "STABLE",
  "recommendation": "<string>",
  "factors": ["<factor1>", "<factor2>"]
}`;

    const aiResponse = await aiOrchestrator.chat(aiPrompt, []);
    let prediction;
    
    try {
      const jsonMatch = aiResponse.match(/\{[\s\S]*\}/);
      prediction = jsonMatch ? JSON.parse(jsonMatch[0]) : {
        predictedQuantity: 0,
        confidence: 0,
        trend: 'STABLE',
        recommendation: 'Manual analysis required',
        factors: [],
      };
    } catch {
      prediction = {
        predictedQuantity: 0,
        confidence: 0,
        trend: 'STABLE',
        recommendation: 'Manual analysis required',
        factors: [],
      };
    }

    return c.json({
      success: true,
      prediction,
      message: 'Demand prediction completed',
    });
  } catch (error: any) {
    console.error('Demand prediction error:', error);
    return c.json({ error: error.message }, 500);
  }
});

// Supply risk assessment
app.post('/ai/risk-assessment', authMiddleware, async (c) => {
  try {
    const body = await c.req.json();

    const aiPrompt = `Assess supply chain risks based on this data:

${JSON.stringify(body, null, 2)}

Provide response in JSON format:
{
  "riskLevel": "LOW" | "MEDIUM" | "HIGH",
  "riskScore": <number 0-100>,
  "risks": [
    {
      "category": "<category>",
      "description": "<description>",
      "severity": "LOW" | "MEDIUM" | "HIGH",
      "mitigation": "<mitigation strategy>"
    }
  ],
  "overallRecommendation": "<string>"
}`;

    const aiResponse = await aiOrchestrator.chat(aiPrompt, []);
    let assessment;
    
    try {
      const jsonMatch = aiResponse.match(/\{[\s\S]*\}/);
      assessment = jsonMatch ? JSON.parse(jsonMatch[0]) : {
        riskLevel: 'MEDIUM',
        riskScore: 50,
        risks: [],
        overallRecommendation: 'Manual assessment required',
      };
    } catch {
      assessment = {
        riskLevel: 'MEDIUM',
        riskScore: 50,
        risks: [],
        overallRecommendation: 'Manual assessment required',
      };
    }

    return c.json({
      success: true,
      assessment,
      message: 'Risk assessment completed',
    });
  } catch (error: any) {
    console.error('Risk assessment error:', error);
    return c.json({ error: error.message }, 500);
  }
});

// ============================================
// DASHBOARD METRICS
// ============================================

app.get('/dashboard/metrics', authMiddleware, async (c) => {
  try {
    const user = c.get('user');
    const supabase = getSupabase();

    // Get all metrics in parallel
    const [blockchain, suppliers, invoices, qrCodes] = await Promise.all([
      supabase.from('blockchain_ledger').select('id').eq('user_id', user.id),
      supabase.from('supplier_verifications').select('*').eq('user_id', user.id),
      supabase.from('invoice_scans').select('*').eq('user_id', user.id),
      supabase.from('qr_supply_chain').select('id').eq('user_id', user.id),
    ]);

    const verifiedSuppliers = suppliers.data?.filter(s => s.trust_score >= 70) || [];
    const fraudInvoices = invoices.data?.filter(i => i.risk_level === 'HIGH') || [];

    const metrics = {
      totalUMKM: suppliers.data?.length || 0,
      totalPengiriman: qrCodes.data?.length || 0,
      pesananAktif: Math.floor((qrCodes.data?.length || 0) * 0.3),
      skorKeandalan: verifiedSuppliers.length > 0
        ? Math.round(verifiedSuppliers.reduce((sum, s) => sum + s.trust_score, 0) / verifiedSuppliers.length)
        : 0,
      risikoAlerts: fraudInvoices.length,
      blockchainEntries: blockchain.data?.length || 0,
      invoicesScanned: invoices.data?.length || 0,
      qrGenerated: qrCodes.data?.length || 0,
      umkmVerified: verifiedSuppliers.length,
      fraudAlerts: fraudInvoices.length,
    };

    return c.json({
      success: true,
      metrics,
    });
  } catch (error: any) {
    console.error('Dashboard metrics error:', error);
    return c.json({ error: error.message }, 500);
  }
});

export default app;
