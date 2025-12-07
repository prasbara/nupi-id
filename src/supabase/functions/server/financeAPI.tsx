/**
 * NUPI.ID FINANCE API
 * Complete CRUD operations for finance transactions
 */

import { createClient } from 'jsr:@supabase/supabase-js@2';

const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

/**
 * Get user's finance transactions
 */
export async function getTransactions(userId: string, filters?: {
  startDate?: string;
  endDate?: string;
  tipe?: 'pemasukan' | 'pengeluaran';
  kategori?: string;
  limit?: number;
  offset?: number;
}) {
  try {
    const supabase = createClient(supabaseUrl, supabaseServiceKey);
    
    let query = supabase
      .from('finance_transactions')
      .select('*')
      .eq('user_id', userId)
      .order('tanggal', { ascending: false });

    // Apply filters
    if (filters?.startDate) {
      query = query.gte('tanggal', filters.startDate);
    }
    if (filters?.endDate) {
      query = query.lte('tanggal', filters.endDate);
    }
    if (filters?.tipe) {
      query = query.eq('tipe', filters.tipe);
    }
    if (filters?.kategori) {
      query = query.eq('kategori', filters.kategori);
    }

    // Pagination
    if (filters?.limit) {
      query = query.limit(filters.limit);
    }
    if (filters?.offset) {
      query = query.range(filters.offset, filters.offset + (filters.limit || 50) - 1);
    }

    const { data, error } = await query;

    if (error) {
      console.error('Error fetching transactions:', error);
      return { success: false, error: error.message };
    }

    return { success: true, data };
  } catch (error: any) {
    console.error('Error in getTransactions:', error);
    return { success: false, error: error.message };
  }
}

/**
 * Create new transaction
 */
export async function createTransaction(userId: string, transaction: {
  tanggal: string;
  kategori: string;
  tipe: 'pemasukan' | 'pengeluaran';
  nominal: number;
  keterangan?: string;
}) {
  try {
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Validate
    if (!transaction.tanggal || !transaction.kategori || !transaction.tipe || !transaction.nominal) {
      return { success: false, error: 'Missing required fields' };
    }

    if (transaction.nominal <= 0) {
      return { success: false, error: 'Nominal must be positive' };
    }

    const { data, error } = await supabase
      .from('finance_transactions')
      .insert({
        user_id: userId,
        ...transaction
      })
      .select()
      .single();

    if (error) {
      console.error('Error creating transaction:', error);
      return { success: false, error: error.message };
    }

    console.log(`✅ Transaction created: ${data.id}`);
    return { success: true, data };
  } catch (error: any) {
    console.error('Error in createTransaction:', error);
    return { success: false, error: error.message };
  }
}

/**
 * Update transaction
 */
export async function updateTransaction(userId: string, transactionId: string, updates: {
  tanggal?: string;
  kategori?: string;
  tipe?: 'pemasukan' | 'pengeluaran';
  nominal?: number;
  keterangan?: string;
}) {
  try {
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Verify ownership
    const { data: existing, error: fetchError } = await supabase
      .from('finance_transactions')
      .select('*')
      .eq('id', transactionId)
      .eq('user_id', userId)
      .single();

    if (fetchError || !existing) {
      return { success: false, error: 'Transaction not found or unauthorized' };
    }

    // Update
    const { data, error } = await supabase
      .from('finance_transactions')
      .update(updates)
      .eq('id', transactionId)
      .eq('user_id', userId)
      .select()
      .single();

    if (error) {
      console.error('Error updating transaction:', error);
      return { success: false, error: error.message };
    }

    console.log(`✅ Transaction updated: ${data.id}`);
    return { success: true, data };
  } catch (error: any) {
    console.error('Error in updateTransaction:', error);
    return { success: false, error: error.message };
  }
}

/**
 * Delete transaction
 */
export async function deleteTransaction(userId: string, transactionId: string) {
  try {
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Verify ownership before delete
    const { data: existing, error: fetchError } = await supabase
      .from('finance_transactions')
      .select('id')
      .eq('id', transactionId)
      .eq('user_id', userId)
      .single();

    if (fetchError || !existing) {
      return { success: false, error: 'Transaction not found or unauthorized' };
    }

    const { error } = await supabase
      .from('finance_transactions')
      .delete()
      .eq('id', transactionId)
      .eq('user_id', userId);

    if (error) {
      console.error('Error deleting transaction:', error);
      return { success: false, error: error.message };
    }

    console.log(`✅ Transaction deleted: ${transactionId}`);
    return { success: true };
  } catch (error: any) {
    console.error('Error in deleteTransaction:', error);
    return { success: false, error: error.message };
  }
}

/**
 * Get finance analytics/summary
 */
export async function getFinanceAnalytics(userId: string, period?: {
  startDate?: string;
  endDate?: string;
}) {
  try {
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    let query = supabase
      .from('finance_transactions')
      .select('*')
      .eq('user_id', userId);

    if (period?.startDate) {
      query = query.gte('tanggal', period.startDate);
    }
    if (period?.endDate) {
      query = query.lte('tanggal', period.endDate);
    }

    const { data, error } = await query;

    if (error) {
      return { success: false, error: error.message };
    }

    // Calculate analytics
    const pemasukan = data
      .filter(t => t.tipe === 'pemasukan')
      .reduce((sum, t) => sum + Number(t.nominal), 0);

    const pengeluaran = data
      .filter(t => t.tipe === 'pengeluaran')
      .reduce((sum, t) => sum + Number(t.nominal), 0);

    const saldo = pemasukan - pengeluaran;

    // Category breakdown
    const categoryBreakdown: Record<string, number> = {};
    data.forEach(t => {
      if (!categoryBreakdown[t.kategori]) {
        categoryBreakdown[t.kategori] = 0;
      }
      categoryBreakdown[t.kategori] += Number(t.nominal);
    });

    // Monthly trend
    const monthlyData: Record<string, { pemasukan: number; pengeluaran: number }> = {};
    data.forEach(t => {
      const month = t.tanggal.substring(0, 7); // YYYY-MM
      if (!monthlyData[month]) {
        monthlyData[month] = { pemasukan: 0, pengeluaran: 0 };
      }
      if (t.tipe === 'pemasukan') {
        monthlyData[month].pemasukan += Number(t.nominal);
      } else {
        monthlyData[month].pengeluaran += Number(t.nominal);
      }
    });

    return {
      success: true,
      data: {
        totalPemasukan: pemasukan,
        totalPengeluaran: pengeluaran,
        saldo: saldo,
        totalTransactions: data.length,
        categoryBreakdown,
        monthlyTrend: monthlyData,
      }
    };
  } catch (error: any) {
    console.error('Error in getFinanceAnalytics:', error);
    return { success: false, error: error.message };
  }
}

/**
 * Bulk import transactions (from CSV/Excel)
 */
export async function bulkImportTransactions(userId: string, transactions: Array<{
  tanggal: string;
  kategori: string;
  tipe: 'pemasukan' | 'pengeluaran';
  nominal: number;
  keterangan?: string;
}>) {
  try {
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Validate all transactions
    for (const t of transactions) {
      if (!t.tanggal || !t.kategori || !t.tipe || !t.nominal) {
        return { success: false, error: 'Invalid transaction data' };
      }
      if (t.nominal <= 0) {
        return { success: false, error: 'All nominals must be positive' };
      }
    }

    // Bulk insert
    const records = transactions.map(t => ({
      user_id: userId,
      ...t
    }));

    const { data, error } = await supabase
      .from('finance_transactions')
      .insert(records)
      .select();

    if (error) {
      console.error('Error bulk importing:', error);
      return { success: false, error: error.message };
    }

    console.log(`✅ Bulk imported ${data.length} transactions`);
    return { success: true, data, count: data.length };
  } catch (error: any) {
    console.error('Error in bulkImportTransactions:', error);
    return { success: false, error: error.message };
  }
}
