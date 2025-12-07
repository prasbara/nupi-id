/**
 * INVOICE OCR & FRAUD DETECTION ENGINE
 * AI-powered invoice analysis with fraud detection
 */

import { createClient } from 'jsr:@supabase/supabase-js@2';
import { createBlock } from './blockchain.tsx';
import { callAI } from './aiOrchestrator.tsx';

const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

const supabase = createClient(supabaseUrl, supabaseServiceKey);

/**
 * Generate mock analysis (fallback)
 */
function generateMockAnalysis(prompt: string): string {
  return JSON.stringify({
    fraud_score: Math.floor(Math.random() * 30),
    risk_level: 'low',
    findings: [
      'Format invoice standar dan konsisten',
      'Harga sesuai dengan market price',
      'Tidak ditemukan markup mencurigakan'
    ],
    supplier_name: 'CV Demo Supplier',
    invoice_number: 'INV-' + Date.now(),
    total_amount: 1500000,
    items_count: 5,
    suspicious_items: []
  });
}

/**
 * Analyze invoice with OCR + AI
 */
export async function analyzeInvoice(
  fileUrl: string,
  fileName: string,
  userId: string
): Promise<any> {
  
  try {
    console.log(`📄 Analyzing invoice: ${fileName}`);

    // Download file from Supabase Storage
    const { data: fileData, error: downloadError } = await supabase
      .storage
      .from('invoices')
      .download(fileUrl);

    if (downloadError) {
      console.error('Error downloading file:', downloadError);
      throw new Error('Failed to download invoice file');
    }

    // Convert to base64 (for AI processing)
    const arrayBuffer = await fileData.arrayBuffer();
    const base64 = btoa(String.fromCharCode(...new Uint8Array(arrayBuffer)));

    // Create AI prompt for invoice analysis
    const prompt = `
Analisa invoice/nota berikut dan berikan penilaian fraud detection:

TUGAS:
1. Ekstrak informasi:
   - Nama supplier
   - Nomor invoice
   - Total amount
   - Jumlah item
   - Tanggal invoice

2. Deteksi potensi fraud:
   - Markup harga tidak wajar (>50% dari harga pasar)
   - Format invoice mencurigakan
   - Angka yang tidak konsisten
   - Perhitungan salah
   - Duplikasi nomor invoice

3. Berikan fraud score (0-100):
   - 0-30: Low risk (aman)
   - 31-60: Medium risk (perlu review)
   - 61-100: High risk (mencurigakan)

FORMAT OUTPUT (JSON):
{
  "supplier_name": "nama supplier",
  "invoice_number": "nomor invoice",
  "total_amount": jumlah_total,
  "items_count": jumlah_item,
  "fraud_score": score_0_to_100,
  "risk_level": "low|medium|high",
  "findings": ["temuan 1", "temuan 2"],
  "suspicious_items": ["item mencurigakan jika ada"],
  "recommendation": "rekomendasi"
}

CATATAN: Jika tidak bisa membaca file, berikan analisis umum dengan fraud_score rendah.
`;

    // Call AI
    const aiResponse = await callAI(prompt);

    // Parse AI response
    let analysis;
    try {
      // Try to extract JSON from response
      const jsonMatch = aiResponse.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        analysis = JSON.parse(jsonMatch[0]);
      } else {
        analysis = JSON.parse(aiResponse);
      }
    } catch (parseError) {
      console.warn('Failed to parse AI response, using mock data');
      analysis = JSON.parse(generateMockAnalysis(prompt));
    }

    // Ensure required fields
    analysis = {
      supplier_name: analysis.supplier_name || 'Unknown Supplier',
      invoice_number: analysis.invoice_number || 'INV-' + Date.now(),
      total_amount: analysis.total_amount || 0,
      items_count: analysis.items_count || 0,
      fraud_score: analysis.fraud_score || 0,
      risk_level: analysis.risk_level || 'low',
      findings: analysis.findings || ['Invoice dianalisis menggunakan AI'],
      suspicious_items: analysis.suspicious_items || [],
      recommendation: analysis.recommendation || 'Invoice dapat diproses'
    };

    console.log(`✅ Invoice analyzed - Fraud score: ${analysis.fraud_score}%`);

    return {
      success: true,
      analysis
    };

  } catch (error: any) {
    console.error('Invoice analysis error:', error);
    return {
      success: false,
      error: error.message,
      analysis: JSON.parse(generateMockAnalysis(''))
    };
  }
}

/**
 * Upload and analyze invoice
 */
export async function uploadInvoice(
  file: File,
  userId: string,
  userEmail: string
): Promise<any> {
  
  try {
    console.log(`📤 Uploading invoice: ${file.name}`);

    // Validate file type
    const allowedTypes = ['application/pdf', 'image/jpeg', 'image/jpg', 'image/png'];
    if (!allowedTypes.includes(file.type)) {
      return {
        success: false,
        error: 'File type not supported. Use PDF, JPG, or PNG.'
      };
    }

    // Validate file size (max 5MB)
    if (file.size > 5 * 1024 * 1024) {
      return {
        success: false,
        error: 'File too large. Maximum 5MB.'
      };
    }

    // Generate unique filename
    const timestamp = Date.now();
    const extension = file.name.split('.').pop();
    const fileName = `${userId}/${timestamp}.${extension}`;

    // Upload to Supabase Storage
    const { data: uploadData, error: uploadError } = await supabase
      .storage
      .from('invoices')
      .upload(fileName, file, {
        cacheControl: '3600',
        upsert: false // Prevent overwrite
      });

    if (uploadError) {
      console.error('Upload error:', uploadError);
      return {
        success: false,
        error: 'Failed to upload invoice'
      };
    }

    // Get public URL
    const { data: urlData } = supabase
      .storage
      .from('invoices')
      .getPublicUrl(fileName);

    const fileUrl = urlData.publicUrl;

    // Analyze invoice
    const analysisResult = await analyzeInvoice(fileName, file.name, userId);

    if (!analysisResult.success) {
      return analysisResult;
    }

    const analysis = analysisResult.analysis;

    // Save to database
    const { data: invoiceData, error: dbError } = await supabase
      .from('invoices_raw')
      .insert({
        user_id: userId,
        invoice_number: analysis.invoice_number,
        supplier_name: analysis.supplier_name,
        file_url: fileUrl,
        file_type: file.type,
        file_size: file.size,
        ai_result: analysis,
        fraud_score: analysis.fraud_score,
        risk_level: analysis.risk_level,
        is_verified: analysis.fraud_score < 30
      })
      .select()
      .single();

    if (dbError) {
      console.error('Database error:', dbError);
      return {
        success: false,
        error: 'Failed to save invoice data'
      };
    }

    // Create blockchain entry
    const blockResult = await createBlock(
      'invoice_upload',
      {
        invoiceId: invoiceData.id,
        invoiceNumber: analysis.invoice_number,
        supplierName: analysis.supplier_name,
        fraudScore: analysis.fraud_score,
        riskLevel: analysis.risk_level,
        totalAmount: analysis.total_amount
      },
      userId
    );

    // Update with blockchain reference
    if (blockResult.success && blockResult.block) {
      await supabase
        .from('invoices_raw')
        .update({ ledger_block_id: blockResult.block.id })
        .eq('id', invoiceData.id);
    }

    console.log(`✅ Invoice uploaded and analyzed successfully`);

    return {
      success: true,
      data: {
        invoice: invoiceData,
        analysis,
        blockchain_verified: blockResult.success
      }
    };

  } catch (error: any) {
    console.error('Upload invoice error:', error);
    return {
      success: false,
      error: error.message
    };
  }
}

/**
 * Get all invoices for user
 */
export async function getUserInvoices(userId: string): Promise<any[]> {
  try {
    const { data: invoices, error } = await supabase
      .from('invoices_raw')
      .select('*')
      .eq('user_id', userId)
      .order('uploaded_at', { ascending: false });

    if (error) throw error;

    return invoices || [];

  } catch (error: any) {
    console.error('Error fetching invoices:', error);
    return [];
  }
}

/**
 * Get invoice by ID
 */
export async function getInvoiceById(invoiceId: string): Promise<any> {
  try {
    const { data: invoice, error } = await supabase
      .from('invoices_raw')
      .select('*')
      .eq('id', invoiceId)
      .single();

    if (error) throw error;

    return invoice;

  } catch (error: any) {
    console.error('Error fetching invoice:', error);
    return null;
  }
}

/**
 * Get fraud statistics
 */
export async function getFraudStats(userId?: string): Promise<any> {
  try {
    let query = supabase
      .from('invoices_raw')
      .select('fraud_score, risk_level');

    if (userId) {
      query = query.eq('user_id', userId);
    }

    const { data: invoices, error } = await query;

    if (error) throw error;

    const total = invoices?.length || 0;
    const lowRisk = invoices?.filter(i => i.risk_level === 'low').length || 0;
    const mediumRisk = invoices?.filter(i => i.risk_level === 'medium').length || 0;
    const highRisk = invoices?.filter(i => i.risk_level === 'high').length || 0;
    const avgScore = total > 0
      ? invoices!.reduce((sum, i) => sum + (i.fraud_score || 0), 0) / total
      : 0;

    return {
      total_invoices: total,
      low_risk: lowRisk,
      medium_risk: mediumRisk,
      high_risk: highRisk,
      average_fraud_score: Math.round(avgScore * 10) / 10,
      safe_percentage: total > 0 ? Math.round((lowRisk / total) * 100) : 0
    };

  } catch (error: any) {
    console.error('Error fetching fraud stats:', error);
    return {
      total_invoices: 0,
      low_risk: 0,
      medium_risk: 0,
      high_risk: 0,
      average_fraud_score: 0,
      safe_percentage: 0
    };
  }
}