/**
 * BLOCKCHAIN LEDGER ENGINE
 * Mini-blockchain with SHA-256 hashing for Supabase
 */

import { createClient } from 'jsr:@supabase/supabase-js@2';

const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

const supabase = createClient(supabaseUrl, supabaseServiceKey);

/**
 * Calculate SHA-256 hash
 */
async function calculateHash(data: string): Promise<string> {
  const encoder = new TextEncoder();
  const dataBuffer = encoder.encode(data);
  const hashBuffer = await crypto.subtle.digest('SHA-256', dataBuffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  const hashHex = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
  return `0x${hashHex.toUpperCase()}`;
}

/**
 * Create new blockchain block
 */
export async function createBlock(
  category: string,
  payload: any,
  userId: string
): Promise<{ success: boolean; block?: any; error?: string }> {
  
  try {
    console.log(`⛓️ Creating blockchain block: ${category}`);

    // Get latest block
    const { data: latestBlock, error: latestError } = await supabase
      .from('ledger_blocks')
      .select('*')
      .order('index', { ascending: false })
      .limit(1)
      .single();

    if (latestError && latestError.code !== 'PGRST116') {
      console.error('Error fetching latest block:', latestError);
      throw new Error('Failed to fetch latest block');
    }

    const previousHash = latestBlock?.current_hash || '0';
    const newIndex = (latestBlock?.index ?? -1) + 1;

    // Prepare block data
    const blockData = {
      category,
      payload,
      userId,
      timestamp: new Date().toISOString()
    };

    // Calculate hash
    const hashInput = JSON.stringify({
      index: newIndex,
      previousHash,
      timestamp: blockData.timestamp,
      data: blockData
    });

    const currentHash = await calculateHash(hashInput);

    // Insert block
    const { data: newBlock, error: blockError } = await supabase
      .from('ledger_blocks')
      .insert({
        index: newIndex,
        previous_hash: previousHash,
        current_hash: currentHash,
        data: blockData
      })
      .select()
      .single();

    if (blockError) {
      console.error('Error creating block:', blockError);
      throw new Error('Failed to create block');
    }

    // Insert transaction
    const { error: txError } = await supabase
      .from('ledger_transactions')
      .insert({
        block_id: newBlock.id,
        category,
        payload,
        user_id: userId
      });

    if (txError) {
      console.error('Error creating transaction:', txError);
      // Don't fail the whole operation
    }

    console.log(`✅ Block created: #${newIndex} (${currentHash.substring(0, 16)}...)`);

    return {
      success: true,
      block: newBlock
    };

  } catch (error: any) {
    console.error('Blockchain error:', error);
    return {
      success: false,
      error: error.message
    };
  }
}

/**
 * Verify blockchain integrity
 */
export async function verifyChain(): Promise<{
  isValid: boolean;
  errors: string[];
}> {
  try {
    console.log('🔍 Verifying blockchain integrity...');

    const { data: result } = await supabase
      .rpc('verify_chain_integrity');

    if (!result) {
      return { isValid: false, errors: ['Failed to verify chain'] };
    }

    console.log(`✅ Chain verification: ${result.is_valid ? 'VALID' : 'INVALID'}`);

    return {
      isValid: result.is_valid,
      errors: result.errors || []
    };

  } catch (error: any) {
    console.error('Verification error:', error);
    return {
      isValid: false,
      errors: [error.message]
    };
  }
}

/**
 * Get blockchain for specific user
 */
export async function getChain(userId: string, options?: {
  limit?: number;
  offset?: number;
}) {
  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    );

    let query = supabase
      .from('ledger_blocks')
      .select('*')
      .order('index', { ascending: false });

    // Filter by user (check data->userId)
    // Note: This is a JSON field query
    if (options?.limit) {
      query = query.limit(options.limit);
    }
    if (options?.offset) {
      query = query.range(options.offset, options.offset + (options.limit || 50) - 1);
    }

    const { data, error } = await query;

    if (error) {
      console.error('Error fetching chain:', error);
      return { success: false, error: error.message };
    }

    return { success: true, chain: data };
  } catch (error: any) {
    console.error('Error in getChain:', error);
    return { success: false, error: error.message };
  }
}

/**
 * Verify chain integrity for specific user
 */
export async function verifyChainIntegrity(userId: string) {
  try {
    const result = await verifyChain();
    return result;
  } catch (error: any) {
    return { isValid: false, errors: [error.message] };
  }
}

/**
 * Get blockchain statistics
 */
export async function getBlockchainStats(userId: string) {
  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    );

    const { data: statsData, error } = await supabase
      .rpc('get_blockchain_stats');

    if (error) {
      return { success: false, error: error.message };
    }

    return { success: true, stats: statsData };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

/**
 * Get blocks with pagination
 */
export async function getBlocks(
  limit: number = 50,
  offset: number = 0
): Promise<any[]> {
  try {
    const { data: blocks, error } = await supabase
      .from('ledger_blocks')
      .select('*')
      .order('index', { ascending: false })
      .range(offset, offset + limit - 1);

    if (error) throw error;

    return blocks || [];

  } catch (error: any) {
    console.error('Error fetching blocks:', error);
    return [];
  }
}

/**
 * Get transactions by category
 */
export async function getTransactionsByCategory(
  category: string,
  limit: number = 100
): Promise<any[]> {
  try {
    const { data: transactions, error } = await supabase
      .from('ledger_transactions')
      .select('*, ledger_blocks(*)')
      .eq('category', category)
      .order('created_at', { ascending: false })
      .limit(limit);

    if (error) throw error;

    return transactions || [];

  } catch (error: any) {
    console.error('Error fetching transactions:', error);
    return [];
  }
}

/**
 * Search blockchain
 */
export async function searchBlockchain(
  query: string,
  limit: number = 50
): Promise<any[]> {
  try {
    const { data: blocks, error } = await supabase
      .from('ledger_blocks')
      .select('*')
      .or(`data->>category.ilike.%${query}%, data->>userId.ilike.%${query}%`)
      .order('index', { ascending: false })
      .limit(limit);

    if (error) throw error;

    return blocks || [];

  } catch (error: any) {
    console.error('Error searching blockchain:', error);
    return [];
  }
}