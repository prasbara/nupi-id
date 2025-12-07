/**
 * AUDIT TRAIL SYSTEM
 * Immutable logging of all critical data changes
 */

import { blockchainLedger } from './blockchainLedger';

export interface AuditEvent {
  id: string;
  timestamp: Date;
  userId: string;
  userName: string;
  action: AuditAction;
  module: AuditModule;
  entityType: string;
  entityId: string;
  changes: DataChange[];
  metadata: {
    ipAddress?: string;
    userAgent?: string;
    location?: string;
  };
  blockchainHash: string;
}

export type AuditAction = 
  | 'create'
  | 'update'
  | 'delete'
  | 'view'
  | 'export'
  | 'import';

export type AuditModule = 
  | 'finance'
  | 'inventory'
  | 'supplier'
  | 'invoice'
  | 'settings'
  | 'user';

export interface DataChange {
  field: string;
  oldValue: any;
  newValue: any;
  changeType: 'added' | 'modified' | 'removed';
}

export class AuditTrail {
  /**
   * Log audit event
   */
  logEvent(
    userId: string,
    userName: string,
    action: AuditAction,
    module: AuditModule,
    entityType: string,
    entityId: string,
    changes: DataChange[],
    metadata?: any
  ): AuditEvent {
    
    const eventId = `audit_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

    // Log to blockchain (immutable)
    const blockchainEntry = blockchainLedger.addEntry(
      'audit_log',
      {
        action,
        module,
        entityType,
        entityId,
        changesCount: changes.length,
        userName
      },
      userId,
      metadata
    );

    const auditEvent: AuditEvent = {
      id: eventId,
      timestamp: new Date(),
      userId,
      userName,
      action,
      module,
      entityType,
      entityId,
      changes,
      metadata: metadata || {},
      blockchainHash: blockchainEntry.hash
    };

    console.log(`📝 Audit logged: ${action} ${module}/${entityType} by ${userName}`);

    return auditEvent;
  }

  /**
   * Log transaction creation
   */
  logTransactionCreate(
    userId: string,
    userName: string,
    transactionId: string,
    transactionData: any
  ) {
    return this.logEvent(
      userId,
      userName,
      'create',
      'finance',
      'transaction',
      transactionId,
      [
        {
          field: 'transaction',
          oldValue: null,
          newValue: transactionData,
          changeType: 'added'
        }
      ]
    );
  }

  /**
   * Log transaction update
   */
  logTransactionUpdate(
    userId: string,
    userName: string,
    transactionId: string,
    oldData: any,
    newData: any
  ) {
    const changes: DataChange[] = this.detectChanges(oldData, newData);

    return this.logEvent(
      userId,
      userName,
      'update',
      'finance',
      'transaction',
      transactionId,
      changes
    );
  }

  /**
   * Log inventory change
   */
  logInventoryChange(
    userId: string,
    userName: string,
    itemId: string,
    oldQuantity: number,
    newQuantity: number,
    reason: string
  ) {
    return this.logEvent(
      userId,
      userName,
      'update',
      'inventory',
      'item',
      itemId,
      [
        {
          field: 'quantity',
          oldValue: oldQuantity,
          newValue: newQuantity,
          changeType: 'modified'
        },
        {
          field: 'reason',
          oldValue: null,
          newValue: reason,
          changeType: 'added'
        }
      ]
    );
  }

  /**
   * Log price change
   */
  logPriceChange(
    userId: string,
    userName: string,
    itemId: string,
    itemName: string,
    oldPrice: number,
    newPrice: number
  ) {
    const blockchainEntry = blockchainLedger.addEntry(
      'price_change',
      {
        itemId,
        itemName,
        oldPrice,
        newPrice,
        priceChange: newPrice - oldPrice,
        percentageChange: ((newPrice - oldPrice) / oldPrice) * 100,
        changedBy: userName
      },
      userId
    );

    return this.logEvent(
      userId,
      userName,
      'update',
      'inventory',
      'item_price',
      itemId,
      [
        {
          field: 'price',
          oldValue: oldPrice,
          newValue: newPrice,
          changeType: 'modified'
        }
      ]
    );
  }

  /**
   * Log supplier transaction
   */
  logSupplierTransaction(
    userId: string,
    userName: string,
    supplierId: string,
    supplierName: string,
    transactionData: any
  ) {
    blockchainLedger.addEntry(
      'supplier_transaction',
      {
        supplierId,
        supplierName,
        amount: transactionData.amount,
        items: transactionData.items,
        date: transactionData.date
      },
      userId
    );

    return this.logEvent(
      userId,
      userName,
      'create',
      'supplier',
      'transaction',
      supplierId,
      [
        {
          field: 'transaction',
          oldValue: null,
          newValue: transactionData,
          changeType: 'added'
        }
      ]
    );
  }

  /**
   * Log data export
   */
  logDataExport(
    userId: string,
    userName: string,
    module: AuditModule,
    exportType: string,
    recordCount: number
  ) {
    return this.logEvent(
      userId,
      userName,
      'export',
      module,
      exportType,
      `export_${Date.now()}`,
      [
        {
          field: 'recordCount',
          oldValue: null,
          newValue: recordCount,
          changeType: 'added'
        }
      ]
    );
  }

  /**
   * Get audit logs
   */
  getAuditLogs(filters?: {
    userId?: string;
    module?: AuditModule;
    action?: AuditAction;
    startDate?: Date;
    endDate?: Date;
  }): AuditEvent[] {
    
    let logs = blockchainLedger.getEntriesByType('audit_log');

    if (filters?.userId) {
      logs = logs.filter(log => log.userId === filters.userId);
    }

    if (filters?.startDate && filters?.endDate) {
      logs = blockchainLedger.getEntriesByDateRange(filters.startDate, filters.endDate);
    }

    // Convert to AuditEvent format
    return logs.map(log => ({
      id: log.hash,
      timestamp: new Date(log.timestamp),
      userId: log.userId,
      userName: log.data.userName || 'Unknown',
      action: log.data.action,
      module: log.data.module,
      entityType: log.data.entityType,
      entityId: log.data.entityId,
      changes: [],
      metadata: log.metadata,
      blockchainHash: log.hash
    }));
  }

  /**
   * Get audit summary
   */
  getAuditSummary(startDate: Date, endDate: Date) {
    const logs = blockchainLedger.getEntriesByDateRange(startDate, endDate);
    
    const summary = {
      totalEvents: logs.length,
      byAction: {} as Record<string, number>,
      byModule: {} as Record<string, number>,
      byUser: {} as Record<string, number>,
      topUsers: [] as Array<{ userId: string; count: number }>,
      recentEvents: logs.slice(-10).reverse()
    };

    logs.forEach(log => {
      const action = log.data.action || 'unknown';
      const module = log.data.module || 'unknown';
      const userId = log.userId;

      summary.byAction[action] = (summary.byAction[action] || 0) + 1;
      summary.byModule[module] = (summary.byModule[module] || 0) + 1;
      summary.byUser[userId] = (summary.byUser[userId] || 0) + 1;
    });

    // Get top users
    summary.topUsers = Object.entries(summary.byUser)
      .map(([userId, count]) => ({ userId, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);

    return summary;
  }

  /**
   * Detect changes between old and new data
   */
  private detectChanges(oldData: any, newData: any): DataChange[] {
    const changes: DataChange[] = [];

    const allKeys = new Set([
      ...Object.keys(oldData || {}),
      ...Object.keys(newData || {})
    ]);

    allKeys.forEach(key => {
      const oldValue = oldData?.[key];
      const newValue = newData?.[key];

      if (oldValue === undefined && newValue !== undefined) {
        changes.push({
          field: key,
          oldValue: null,
          newValue,
          changeType: 'added'
        });
      } else if (oldValue !== undefined && newValue === undefined) {
        changes.push({
          field: key,
          oldValue,
          newValue: null,
          changeType: 'removed'
        });
      } else if (oldValue !== newValue) {
        changes.push({
          field: key,
          oldValue,
          newValue,
          changeType: 'modified'
        });
      }
    });

    return changes;
  }

  /**
   * Verify audit integrity
   */
  verifyAuditIntegrity(): {
    isValid: boolean;
    totalChecked: number;
    errors: string[];
  } {
    return blockchainLedger.verifyChain();
  }

  /**
   * Export audit logs
   */
  exportAuditLogs(startDate: Date, endDate: Date): string {
    const logs = this.getAuditLogs({ startDate, endDate });
    return JSON.stringify(logs, null, 2);
  }
}

// Singleton instance
export const auditTrail = new AuditTrail();
