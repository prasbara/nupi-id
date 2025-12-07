import * as crypto from 'node:crypto';
import { createClient } from 'npm:@supabase/supabase-js@2.39.7';

/**
 * REAL BLOCKCHAIN ENGINE
 * - SHA-256 hashing
 * - Chain verification
 * - Tamper detection
 * - Cross-party linkage
 * - Immutable audit trail
 */
export class BlockchainEngine {
  private supabase: any;

  constructor() {
    this.supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );
  }

  /**
   * Calculate SHA-256 hash (deterministic)
   */
  calculateHash(data: any): string {
    // Sort keys for deterministic output
    const sortedData = this.sortObject(data);
    const str = JSON.stringify(sortedData);
    return crypto.createHash('sha256').update(str).digest('hex');
  }

  /**
   * Sort object keys recursively for deterministic hashing
   */
  private sortObject(obj: any): any {
    if (typeof obj !== 'object' || obj === null) {
      return obj;
    }
    
    if (Array.isArray(obj)) {
      return obj.map(item => this.sortObject(item));
    }
    
    const sorted: any = {};
    Object.keys(obj).sort().forEach(key => {
      sorted[key] = this.sortObject(obj[key]);
    });
    return sorted;
  }

  /**
   * Write new block to blockchain
   */
  async writeBlock(
    userId: string, 
    transactionType: string, 
    transactionData: any,
    linkedPartyId?: string
  ): Promise<{ 
    blockHash: string; 
    blockIndex: number; 
    blockId: string;
  }> {
    try {
      // Get last block
      const { data: lastBlock } = await this.supabase
        .from('blockchain_ledger')
        .select('block_index, current_hash')
        .eq('user_id', userId)
        .order('block_index', { ascending: false })
        .limit(1)
        .single();

      const blockIndex = lastBlock ? lastBlock.block_index + 1 : 0;
      const previousHash = lastBlock 
        ? lastBlock.current_hash 
        : '0000000000000000000000000000000000000000000000000000000000000000'; // Genesis block

      // Create block data
      const blockData = {
        block_index: blockIndex,
        timestamp: new Date().toISOString(),
        transaction_type: transactionType,
        transaction_data: transactionData,
        previous_hash: previousHash,
        linked_party_id: linkedPartyId || null,
      };

      // Calculate hash using SHA-256
      const currentHash = this.calculateHash(blockData);

      // Write to database (immutable)
      const { data: newBlock, error } = await this.supabase
        .from('blockchain_ledger')
        .insert({
          user_id: userId,
          ...blockData,
          current_hash: currentHash,
          created_at: new Date().toISOString(),
        })
        .select()
        .single();

      if (error) {
        console.error('Blockchain write error:', error);
        throw new Error(`Failed to write block: ${error.message}`);
      }

      // Write to permanent audit trail
      await this.supabase.from('audit_trail').insert({
        user_id: userId,
        action: `BLOCKCHAIN_${transactionType}`,
        table_name: 'blockchain_ledger',
        record_id: newBlock.id,
        new_data: blockData,
        ip_address: null,
        user_agent: null,
        created_at: new Date().toISOString(),
      });

      console.log(`✅ Block written: User ${userId}, Index ${blockIndex}, Hash ${currentHash.substring(0, 16)}...`);

      return {
        blockHash: currentHash,
        blockIndex,
        blockId: newBlock.id,
      };
    } catch (error: any) {
      console.error('BlockchainEngine.writeBlock error:', error);
      throw error;
    }
  }

  /**
   * Verify entire blockchain integrity
   */
  async verifyChain(userId: string): Promise<{
    isValid: boolean;
    totalBlocks: number;
    invalidBlocks: number[];
    errors: string[];
  }> {
    try {
      const { data: blocks, error } = await this.supabase
        .from('blockchain_ledger')
        .select('*')
        .eq('user_id', userId)
        .order('block_index', { ascending: true });

      if (error || !blocks) {
        return {
          isValid: false,
          totalBlocks: 0,
          invalidBlocks: [],
          errors: ['Failed to fetch blockchain'],
        };
      }

      if (blocks.length === 0) {
        return {
          isValid: true,
          totalBlocks: 0,
          invalidBlocks: [],
          errors: [],
        };
      }

      const invalidBlocks: number[] = [];
      const errors: string[] = [];

      for (let i = 0; i < blocks.length; i++) {
        const block = blocks[i];
        
        // Reconstruct block data for hashing
        const blockData = {
          block_index: block.block_index,
          timestamp: block.timestamp,
          transaction_type: block.transaction_type,
          transaction_data: block.transaction_data,
          previous_hash: block.previous_hash,
          linked_party_id: block.linked_party_id,
        };
        
        // Verify hash
        const calculatedHash = this.calculateHash(blockData);
        
        if (calculatedHash !== block.current_hash) {
          invalidBlocks.push(block.block_index);
          errors.push(`Block ${block.block_index}: Hash mismatch (TAMPERED - expected ${calculatedHash.substring(0, 16)}..., got ${block.current_hash.substring(0, 16)}...)`);
        }

        // Verify chain linkage
        if (i > 0) {
          if (block.previous_hash !== blocks[i - 1].current_hash) {
            invalidBlocks.push(block.block_index);
            errors.push(`Block ${block.block_index}: Chain break detected (previous_hash doesn't match)`);
          }
        } else {
          // Verify genesis block
          if (block.previous_hash !== '0000000000000000000000000000000000000000000000000000000000000000') {
            invalidBlocks.push(0);
            errors.push('Block 0: Invalid genesis block (previous_hash should be all zeros)');
          }
        }
      }

      const isValid = invalidBlocks.length === 0;

      console.log(`🔍 Blockchain verification: User ${userId}, Blocks ${blocks.length}, Valid ${isValid}`);

      return {
        isValid,
        totalBlocks: blocks.length,
        invalidBlocks: [...new Set(invalidBlocks)], // Remove duplicates
        errors,
      };
    } catch (error: any) {
      console.error('BlockchainEngine.verifyChain error:', error);
      return {
        isValid: false,
        totalBlocks: 0,
        invalidBlocks: [],
        errors: [error.message],
      };
    }
  }

  /**
   * Verify cross-party blockchain linkage (UMKM ↔ Distributor)
   */
  async verifyCrossPartyLink(
    userId: string, 
    partnerId: string
  ): Promise<{
    isLinked: boolean;
    sharedTransactions: number;
    lastInteraction: string | null;
    userBlocks: any[];
    partnerBlocks: any[];
  }> {
    try {
      // Get blocks where user interacted with partner
      const { data: userBlocks } = await this.supabase
        .from('blockchain_ledger')
        .select('*')
        .eq('user_id', userId)
        .eq('linked_party_id', partnerId)
        .order('timestamp', { ascending: false });

      // Get blocks where partner interacted with user
      const { data: partnerBlocks } = await this.supabase
        .from('blockchain_ledger')
        .select('*')
        .eq('user_id', partnerId)
        .eq('linked_party_id', userId)
        .order('timestamp', { ascending: false });

      const sharedCount = (userBlocks?.length || 0) + (partnerBlocks?.length || 0);
      const lastInteraction = userBlocks?.[0]?.timestamp || partnerBlocks?.[0]?.timestamp || null;

      console.log(`🔗 Cross-party link: ${userId} ↔ ${partnerId}, Transactions ${sharedCount}`);

      return {
        isLinked: sharedCount > 0,
        sharedTransactions: sharedCount,
        lastInteraction,
        userBlocks: userBlocks || [],
        partnerBlocks: partnerBlocks || [],
      };
    } catch (error: any) {
      console.error('BlockchainEngine.verifyCrossPartyLink error:', error);
      return {
        isLinked: false,
        sharedTransactions: 0,
        lastInteraction: null,
        userBlocks: [],
        partnerBlocks: [],
      };
    }
  }

  /**
   * Detect tampering in blockchain
   */
  async detectTampering(userId: string): Promise<{
    isTampered: boolean;
    tamperedBlocks: Array<{
      blockIndex: number;
      expectedHash: string;
      actualHash: string;
      timestamp: string;
      transactionType: string;
    }>;
  }> {
    const verification = await this.verifyChain(userId);
    
    if (verification.isValid) {
      return {
        isTampered: false,
        tamperedBlocks: [],
      };
    }

    // Get detailed tamper info
    const { data: blocks } = await this.supabase
      .from('blockchain_ledger')
      .select('*')
      .eq('user_id', userId)
      .order('block_index', { ascending: true });

    const tamperedBlocks: any[] = [];

    blocks?.forEach((block: any) => {
      if (verification.invalidBlocks.includes(block.block_index)) {
        const blockData = {
          block_index: block.block_index,
          timestamp: block.timestamp,
          transaction_type: block.transaction_type,
          transaction_data: block.transaction_data,
          previous_hash: block.previous_hash,
          linked_party_id: block.linked_party_id,
        };
        
        const expectedHash = this.calculateHash(blockData);
        
        tamperedBlocks.push({
          blockIndex: block.block_index,
          expectedHash,
          actualHash: block.current_hash,
          timestamp: block.timestamp,
          transactionType: block.transaction_type,
        });
      }
    });

    console.log(`⚠️  Tampering detected: User ${userId}, Blocks ${tamperedBlocks.length}`);

    return {
      isTampered: true,
      tamperedBlocks,
    };
  }

  /**
   * Get audit trail (permanent record)
   */
  async getAuditTrail(userId: string, limit: number = 50): Promise<any[]> {
    try {
      const { data: blocks } = await this.supabase
        .from('blockchain_ledger')
        .select('*')
        .eq('user_id', userId)
        .order('block_index', { ascending: false })
        .limit(limit);

      return blocks || [];
    } catch (error: any) {
      console.error('BlockchainEngine.getAuditTrail error:', error);
      return [];
    }
  }

  /**
   * Get blockchain statistics
   */
  async getStats(userId: string): Promise<{
    totalBlocks: number;
    genesisTimestamp: string | null;
    lastBlockTimestamp: string | null;
    transactionTypes: Record<string, number>;
    linkedParties: string[];
  }> {
    try {
      const { data: blocks } = await this.supabase
        .from('blockchain_ledger')
        .select('*')
        .eq('user_id', userId)
        .order('block_index', { ascending: true });

      if (!blocks || blocks.length === 0) {
        return {
          totalBlocks: 0,
          genesisTimestamp: null,
          lastBlockTimestamp: null,
          transactionTypes: {},
          linkedParties: [],
        };
      }

      const transactionTypes: Record<string, number> = {};
      const linkedPartiesSet = new Set<string>();

      blocks.forEach((block: any) => {
        // Count transaction types
        transactionTypes[block.transaction_type] = 
          (transactionTypes[block.transaction_type] || 0) + 1;
        
        // Collect linked parties
        if (block.linked_party_id) {
          linkedPartiesSet.add(block.linked_party_id);
        }
      });

      return {
        totalBlocks: blocks.length,
        genesisTimestamp: blocks[0].timestamp,
        lastBlockTimestamp: blocks[blocks.length - 1].timestamp,
        transactionTypes,
        linkedParties: Array.from(linkedPartiesSet),
      };
    } catch (error: any) {
      console.error('BlockchainEngine.getStats error:', error);
      return {
        totalBlocks: 0,
        genesisTimestamp: null,
        lastBlockTimestamp: null,
        transactionTypes: {},
        linkedParties: [],
      };
    }
  }
}

// Singleton instance
export const blockchainEngine = new BlockchainEngine();
