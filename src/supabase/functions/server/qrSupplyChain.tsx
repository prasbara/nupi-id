/**
 * Generate QR code for product (alias for backward compatibility)
 */
export async function generateQR(
  productData: {
    productId: string;
    productName: string;
    batchNumber: string;
    supplierId?: string;
    supplierName?: string;
    metadata?: any;
    userId?: string;
  },
  userId?: string
): Promise<any> {
  const finalUserId = userId || productData.userId || '';
  
  return generateProductQR({
    productId: productData.productId,
    productName: productData.productName,
    category: productData.metadata?.category || 'General',
    batchNumber: productData.batchNumber,
    manufacturingDate: productData.metadata?.manufacturingDate || new Date().toISOString(),
    expiryDate: productData.metadata?.expiryDate,
    supplierId: productData.supplierId,
    supplierName: productData.supplierName,
    journey: productData.metadata?.journey,
    certificates: productData.metadata?.certificates
  }, finalUserId);
}

/**
 * Generate QR code for product
 */
export async function generateProductQR(
  productData: {
    productId: string;
    productName: string;
    category: string;
    batchNumber: string;
    manufacturingDate: string;
    expiryDate?: string;
    supplierId?: string;
    supplierName?: string;
    journey?: ProductJourney[];
    certificates?: Certificate[];
  },
  userId: string
): Promise<any> {
  
  try {
    console.log(`🔲 Generating QR for product: ${productData.productName}`);

    // Generate unique QR ID
    const qrId = `QR-${Date.now()}-${Math.random().toString(36).substr(2, 9).toUpperCase()}`;

    // Get product journey from blockchain ledger
    const journey = await getProductJourneyFromLedger(productData.productId);

    // Merge with provided journey
    const fullJourney = [
      ...journey,
      ...(productData.journey || [])
    ];

    // Save QR data
    const { data: qrData, error: qrError } = await supabase
      .from('qr_supply_chain')
      .insert({
        qr_id: qrId,
        product_id: productData.productId,
        product_name: productData.productName,
        category: productData.category,
        batch_number: productData.batchNumber,
        manufacturing_date: productData.manufacturingDate,
        expiry_date: productData.expiryDate || null,
        supplier_id: productData.supplierId || null,
        supplier_name: productData.supplierName || null,
        journey: fullJourney,
        certificates: productData.certificates || [],
        generated_by: userId
      })
      .select()
      .single();

    if (qrError) {
      console.error('QR database error:', qrError);
      throw new Error('Failed to save QR data');
    }

    // Create blockchain entry
    const blockResult = await createBlock(
      'qr_generated',
      {
        qrId,
        productId: productData.productId,
        productName: productData.productName,
        batchNumber: productData.batchNumber,
        supplierId: productData.supplierId
      },
      userId
    );

    // Update with blockchain reference
    if (blockResult.success && blockResult.block) {
      await supabase
        .from('qr_supply_chain')
        .update({ ledger_block_id: blockResult.block.id })
        .eq('qr_id', qrId);
    }

    // Generate QR code URL (using public QR service)
    const qrCodeUrl = generateQRCodeURL(qrId);

    console.log(`✅ QR generated: ${qrId}`);

    return {
      success: true,
      data: {
        qr_id: qrId,
        qr_code_url: qrCodeUrl,
        qr_data: qrData,
        blockchain_verified: blockResult.success,
        scan_url: `${supabaseUrl}/qr/${qrId}`
      }
    };

  } catch (error: any) {
    console.error('QR generation error:', error);
    return {
      success: false,
      error: error.message
    };
  }
}

/**
 * Get product journey from blockchain ledger
 */
async function getProductJourneyFromLedger(productId: string): Promise<ProductJourney[]> {
  try {
    // Query blockchain for product-related transactions
    const { data: transactions, error } = await supabase
      .from('ledger_transactions')
      .select('*, ledger_blocks(*)')
      .or(`payload->>productId.eq.${productId}, payload->>product_id.eq.${productId}`)
      .order('created_at', { ascending: true });

    if (error) throw error;

    if (!transactions || transactions.length === 0) {
      return [];
    }

    // Map transactions to journey events
    const journey: ProductJourney[] = transactions.map(tx => {
      const eventMap: { [key: string]: string } = {
        'stok_masuk': 'Stok masuk gudang',
        'stok_keluar': 'Stok keluar untuk distribusi',
        'supplier_transaction': 'Diterima dari supplier',
        'invoice_upload': 'Invoice diverifikasi',
        'qr_generated': 'QR Code dibuat'
      };

      return {
        timestamp: tx.timestamp,
        event: eventMap[tx.category] || tx.category,
        location: tx.payload?.location || 'Warehouse',
        handler: tx.user_id,
        notes: tx.payload?.notes || ''
      };
    });

    return journey;

  } catch (error: any) {
    console.error('Error fetching journey:', error);
    return [];
  }
}

/**
 * Generate QR code URL using public service
 */
function generateQRCodeURL(qrId: string): string {
  // Using QR Server API (free public service)
  const qrContent = encodeURIComponent(`${supabaseUrl}/qr/${qrId}`);
  return `https://api.qrserver.com/v1/create-qr-code/?size=400x400&data=${qrContent}`;
}

/**
 * Scan QR code and get product data
 */
export async function scanQR(qrId: string): Promise<any> {
  try {
    console.log(`📱 Scanning QR: ${qrId}`);

    // Get QR data
    const { data: qrData, error: qrError } = await supabase
      .from('qr_supply_chain')
      .select('*')
      .eq('qr_id', qrId)
      .single();

    if (qrError || !qrData) {
      return {
        success: false,
        error: 'QR code not found'
      };
    }

    // Get supplier score if available
    let supplierScore = null;
    if (qrData.supplier_id) {
      const { data: score } = await supabase
        .from('supplier_scores')
        .select('*')
        .eq('supplier_id', qrData.supplier_id)
        .single();

      supplierScore = score;
    }

    // Get blockchain verification
    let blockchainVerified = false;
    if (qrData.ledger_block_id) {
      const { data: block } = await supabase
        .from('ledger_blocks')
        .select('*')
        .eq('id', qrData.ledger_block_id)
        .single();

      blockchainVerified = !!block;
    }

    // Record scan event (optional)
    await recordScanEvent(qrId);

    console.log(`✅ QR scanned successfully`);

    return {
      success: true,
      data: {
        qr_id: qrId,
        product: {
          id: qrData.product_id,
          name: qrData.product_name,
          category: qrData.category,
          batch_number: qrData.batch_number,
          manufacturing_date: qrData.manufacturing_date,
          expiry_date: qrData.expiry_date
        },
        supplier: qrData.supplier_id ? {
          id: qrData.supplier_id,
          name: qrData.supplier_name,
          score: supplierScore?.score_final || null,
          trust_badge: supplierScore ? getTrustBadge(supplierScore.score_final) : 'unverified'
        } : null,
        journey: qrData.journey || [],
        certificates: qrData.certificates || [],
        blockchain_verified: blockchainVerified,
        created_at: qrData.created_at
      }
    };

  } catch (error: any) {
    console.error('QR scan error:', error);
    return {
      success: false,
      error: error.message
    };
  }
}

/**
 * Record scan event
 */
async function recordScanEvent(qrId: string): Promise<void> {
  try {
    // You could track scan events in a separate table
    // For now, we'll just log it
    console.log(`📊 QR scan recorded: ${qrId}`);
  } catch (error) {
    console.warn('Failed to record scan event:', error);
  }
}

/**
 * Get trust badge
 */
function getTrustBadge(score: number): string {
  if (score >= 85) return 'verified';
  if (score >= 70) return 'trusted';
  if (score >= 50) return 'standard';
  return 'warning';
}

/**
 * Add journey event to QR
 */
export async function addJourneyEvent(
  qrId: string,
  event: ProductJourney,
  userId: string
): Promise<any> {
  
  try {
    console.log(`➕ Adding journey event to QR: ${qrId}`);

    // Get current QR data
    const { data: qrData, error: fetchError } = await supabase
      .from('qr_supply_chain')
      .select('journey')
      .eq('qr_id', qrId)
      .single();

    if (fetchError || !qrData) {
      return {
        success: false,
        error: 'QR code not found'
      };
    }

    // Add new event to journey
    const updatedJourney = [
      ...(qrData.journey || []),
      {
        ...event,
        timestamp: event.timestamp || new Date().toISOString()
      }
    ];

    // Update QR data
    const { error: updateError } = await supabase
      .from('qr_supply_chain')
      .update({ journey: updatedJourney })
      .eq('qr_id', qrId);

    if (updateError) {
      console.error('Update error:', updateError);
      return {
        success: false,
        error: 'Failed to update journey'
      };
    }

    console.log(`✅ Journey event added`);

    return {
      success: true,
      data: {
        qr_id: qrId,
        journey: updatedJourney
      }
    };

  } catch (error: any) {
    console.error('Add journey event error:', error);
    return {
      success: false,
      error: error.message
    };
  }
}

/**
 * Get all QR codes for user
 */
export async function getUserQRCodes(userId: string): Promise<any[]> {
  try {
    const { data: qrCodes, error } = await supabase
      .from('qr_supply_chain')
      .select('*')
      .eq('generated_by', userId)
      .order('created_at', { ascending: false });

    if (error) throw error;

    return qrCodes || [];

  } catch (error: any) {
    console.error('Error fetching QR codes:', error);
    return [];
  }
}

/**
 * Get QR statistics
 */
export async function getQRStats(userId?: string): Promise<any> {
  try {
    let query = supabase
      .from('qr_supply_chain')
      .select('*');

    if (userId) {
      query = query.eq('generated_by', userId);
    }

    const { data: qrCodes, error } = await query;

    if (error) throw error;

    const total = qrCodes?.length || 0;
    const withSupplier = qrCodes?.filter(qr => qr.supplier_id).length || 0;
    const withCertificates = qrCodes?.filter(qr => 
      qr.certificates && qr.certificates.length > 0
    ).length || 0;

    return {
      total_qr_codes: total,
      with_supplier: withSupplier,
      with_certificates: withCertificates,
      average_journey_length: total > 0
        ? Math.round(qrCodes!.reduce((sum, qr) => sum + (qr.journey?.length || 0), 0) / total)
        : 0
    };

  } catch (error: any) {
    console.error('Error fetching QR stats:', error);
    return {
      total_qr_codes: 0,
      with_supplier: 0,
      with_certificates: 0,
      average_journey_length: 0
    };
  }
}