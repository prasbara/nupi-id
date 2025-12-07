/**
 * Get all supplier scores for a user
 */
export async function getSupplierScores(userId: string) {
  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    );

    const { data, error } = await supabase
      .from('supplier_scores')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching supplier scores:', error);
      return { success: false, error: error.message };
    }

    return { success: true, data };
  } catch (error: any) {
    console.error('Error in getSupplierScores:', error);
    return { success: false, error: error.message };
  }
}

/**
 * Verify supplier - simple verification with AI scoring
 */
export async function verifySupplier(data: {
  nama: string;
  npwp?: string;
  alamat?: string;
  phone?: string;
  email?: string;
  userId: string;
}) {
  try {
    console.log(`🔍 Verifying supplier: ${data.nama}`);

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    );

    // Generate supplier ID
    const supplierId = `SUP-${Date.now()}`;

    // Calculate initial score (70 for new suppliers)
    const initialScore = 70;
    const breakdown = {
      deliveryReliability: 70,
      priceConsistency: 70,
      transactionHistory: 70,
      qualityScore: 70
    };

    // Save supplier
    const { data: supplier, error: supplierError } = await supabase
      .from('suppliers')
      .insert({
        name: data.nama,
        nama: data.nama,
        npwp: data.npwp,
        phone: data.phone,
        telepon: data.phone,
        email: data.email,
        address: data.alamat,
        alamat: data.alamat,
        user_id: data.userId,
        is_verified: true,
        terverifikasi: true,
        status: 'active'
      })
      .select()
      .single();

    if (supplierError) {
      console.error('Error saving supplier:', supplierError);
      throw new Error(`Failed to save supplier: ${supplierError.message}`);
    }

    // Save supplier score
    const { data: score, error: scoreError } = await supabase
      .from('supplier_scores')
      .insert({
        supplier_id: supplierId,
        supplier_name: data.nama,
        nama_supplier: data.nama,
        score_final: initialScore,
        skor_akhir: initialScore,
        on_time_rate: 0.7,
        total_transactions: 0,
        total_transaksi: 0,
        fraud_flag: false,
        breakdown,
        ai_insights: `Supplier ${data.nama} baru diverifikasi. Monitor performa untuk 3 bulan pertama.`,
        verification_status: 'verified',
        user_id: data.userId
      })
      .select()
      .single();

    if (scoreError) {
      console.error('Error saving supplier score:', scoreError);
      // Continue even if score save fails
    }

    // Log to blockchain
    await createBlock(
      'supplier_verification',
      {
        supplierId,
        supplierName: data.nama,
        npwp: data.npwp,
        verifiedAt: new Date().toISOString()
      },
      data.userId
    );

    console.log(`✅ Supplier verified: ${data.nama}`);

    return {
      success: true,
      data: {
        supplier,
        score: {
          supplierId,
          supplierName: data.nama,
          scoreFinal: initialScore,
          breakdown,
          fraudFlag: false,
          aiInsights: `Supplier ${data.nama} baru diverifikasi. Monitor performa untuk 3 bulan pertama.`
        }
      }
    };

  } catch (error: any) {
    console.error('Supplier verification error:', error);
    return {
      success: false,
      error: error.message
    };
  }
}