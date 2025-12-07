/**
 * NUPI.ID MINI-BLOCKCHAIN LEDGER
 * Immutable ledger for critical business transactions
 */

export type BlockchainEventType = 
  | 'transaction_income'
  | 'transaction_expense'
  | 'inventory_in'
  | 'inventory_out'
  | 'price_change'
  | 'supplier_transaction'
  | 'invoice_upload'
  | 'product_return'
  | 'audit_log'
  | 'qr_generated';

export interface BlockchainEntry {
  index: number;
  timestamp: number;
  eventType: BlockchainEventType;
  data: any;
  previousHash: string;
  hash: string;
  userId: string;
  metadata: {
    ipAddress?: string;
    deviceInfo?: string;
    location?: string;
  };
}

export class BlockchainLedger {
  private chain: BlockchainEntry[] = [];
  private readonly STORAGE_KEY = 'nupi_blockchain_ledger';

  constructor() {
    this.loadChain();
    if (this.chain.length === 0) {
      this.createGenesisBlock();
    }
  }

  /**
   * Create genesis block (first block)
   */
  private createGenesisBlock() {
    const genesisBlock: BlockchainEntry = {
      index: 0,
      timestamp: Date.now(),
      eventType: 'audit_log',
      data: {
        message: 'Nupi.id Blockchain Ledger Initialized',
        version: '1.0.0',
        features: [
          'Immutable Transaction Logging',
          'Supplier Verification',
          'Invoice Anti-Fraud',
          'QR Supply Chain Tracking'
        ]
      },
      previousHash: '0',
      hash: '',
      userId: 'system',
      metadata: {}
    };

    genesisBlock.hash = this.calculateHash(genesisBlock);
    this.chain.push(genesisBlock);
    this.saveChain();

    console.log('🔐 Blockchain Genesis Block Created');
  }

  /**
   * Add new entry to blockchain
   */
  addEntry(
    eventType: BlockchainEventType,
    data: any,
    userId: string,
    metadata?: any
  ): BlockchainEntry {
    const previousBlock = this.getLatestBlock();
    
    const newEntry: BlockchainEntry = {
      index: this.chain.length,
      timestamp: Date.now(),
      eventType,
      data,
      previousHash: previousBlock.hash,
      hash: '',
      userId,
      metadata: metadata || {}
    };

    newEntry.hash = this.calculateHash(newEntry);
    this.chain.push(newEntry);
    this.saveChain();

    console.log(`⛓️ Blockchain Entry Added: ${eventType} (Block #${newEntry.index})`);
    
    return newEntry;
  }

  /**
   * Calculate hash for block using SHA-256 simulation
   */
  private calculateHash(block: BlockchainEntry): string {
    const blockString = JSON.stringify({
      index: block.index,
      timestamp: block.timestamp,
      eventType: block.eventType,
      data: block.data,
      previousHash: block.previousHash,
      userId: block.userId
    });

    // Simple hash simulation (in production, use crypto.subtle.digest)
    return this.simpleHash(blockString);
  }

  /**
   * Simple hash function (for demo purposes)
   * In production: use Web Crypto API or crypto-js
   */
  private simpleHash(str: string): string {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32bit integer
    }
    
    // Convert to hex and add timestamp for uniqueness
    const hexHash = Math.abs(hash).toString(16).padStart(8, '0');
    const timestamp = Date.now().toString(36);
    
    return `0x${hexHash}${timestamp}`.toUpperCase();
  }

  /**
   * Verify blockchain integrity
   */
  verifyChain(): { isValid: boolean; errors: string[] } {
    const errors: string[] = [];

    for (let i = 1; i < this.chain.length; i++) {
      const currentBlock = this.chain[i];
      const previousBlock = this.chain[i - 1];

      // Check if current hash is correct
      const calculatedHash = this.calculateHash(currentBlock);
      if (currentBlock.hash !== calculatedHash) {
        errors.push(`Block ${i}: Hash mismatch (tampered!)`);
      }

      // Check if previous hash matches
      if (currentBlock.previousHash !== previousBlock.hash) {
        errors.push(`Block ${i}: Previous hash mismatch (chain broken!)`);
      }
    }

    return {
      isValid: errors.length === 0,
      errors
    };
  }

  /**
   * Get latest block
   */
  getLatestBlock(): BlockchainEntry {
    return this.chain[this.chain.length - 1];
  }

  /**
   * Get entire chain
   */
  getChain(): BlockchainEntry[] {
    return [...this.chain]; // Return copy to prevent modification
  }

  /**
   * Get entries by type
   */
  getEntriesByType(eventType: BlockchainEventType): BlockchainEntry[] {
    return this.chain.filter(entry => entry.eventType === eventType);
  }

  /**
   * Get entries by user
   */
  getEntriesByUser(userId: string): BlockchainEntry[] {
    return this.chain.filter(entry => entry.userId === userId);
  }

  /**
   * Get entries in date range
   */
  getEntriesByDateRange(startDate: Date, endDate: Date): BlockchainEntry[] {
    const start = startDate.getTime();
    const end = endDate.getTime();
    
    return this.chain.filter(entry => 
      entry.timestamp >= start && entry.timestamp <= end
    );
  }

  /**
   * Search entries
   */
  searchEntries(query: string): BlockchainEntry[] {
    const lowerQuery = query.toLowerCase();
    
    return this.chain.filter(entry => {
      const dataString = JSON.stringify(entry.data).toLowerCase();
      const typeString = entry.eventType.toLowerCase();
      
      return dataString.includes(lowerQuery) || typeString.includes(lowerQuery);
    });
  }

  /**
   * Get blockchain statistics
   */
  getStatistics() {
    const typeCount: Record<string, number> = {};
    
    this.chain.forEach(entry => {
      typeCount[entry.eventType] = (typeCount[entry.eventType] || 0) + 1;
    });

    return {
      totalBlocks: this.chain.length,
      firstBlockTime: this.chain[0]?.timestamp,
      lastBlockTime: this.getLatestBlock().timestamp,
      eventTypes: typeCount,
      chainSize: JSON.stringify(this.chain).length, // bytes
      isValid: this.verifyChain().isValid
    };
  }

  /**
   * Export blockchain
   */
  exportChain(): string {
    return JSON.stringify(this.chain, null, 2);
  }

  /**
   * Get block by hash
   */
  getBlockByHash(hash: string): BlockchainEntry | undefined {
    return this.chain.find(entry => entry.hash === hash);
  }

  /**
   * Get block by index
   */
  getBlockByIndex(index: number): BlockchainEntry | undefined {
    return this.chain[index];
  }

  /**
   * Save chain to localStorage
   */
  private saveChain() {
    try {
      // Only save last 500 blocks to prevent storage bloat
      const chainToSave = this.chain.slice(-500);
      localStorage.setItem(this.STORAGE_KEY, JSON.stringify(chainToSave));
    } catch (error) {
      console.error('Failed to save blockchain:', error);
    }
  }

  /**
   * Load chain from localStorage
   */
  private loadChain() {
    try {
      const stored = localStorage.getItem(this.STORAGE_KEY);
      if (stored) {
        this.chain = JSON.parse(stored);
        console.log(`⛓️ Loaded ${this.chain.length} blocks from storage`);
      }
    } catch (error) {
      console.error('Failed to load blockchain:', error);
      this.chain = [];
    }
  }

  /**
   * Clear chain (for testing only - use with caution!)
   */
  clearChain() {
    this.chain = [];
    this.createGenesisBlock();
    console.warn('⚠️ Blockchain cleared and reset');
  }
}

// Singleton instance
export const blockchainLedger = new BlockchainLedger();
