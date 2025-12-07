/**
 * Migration Utility - Migrate localStorage data to Supabase
 * Jalankan sekali saja setelah user login untuk migrate data lama
 */

import { 
  addFinanceTransaction, 
  addInventoryItem, 
  addInventoryMovement,
  FinanceTransaction,
  InventoryItem,
  InventoryMovement
} from './supabase';
import { toast } from 'sonner@2.0.3';

interface MigrationResult {
  success: boolean;
  migratedTransactions: number;
  migratedItems: number;
  migratedMovements: number;
  errors: string[];
}

export async function migrateLocalStorageToSupabase(): Promise<MigrationResult> {
  const result: MigrationResult = {
    success: false,
    migratedTransactions: 0,
    migratedItems: 0,
    migratedMovements: 0,
    errors: []
  };

  try {
    // Check if already migrated
    const migrated = localStorage.getItem('supabase_migrated');
    if (migrated === 'true') {
      console.log('Data already migrated to Supabase');
      return { ...result, success: true };
    }

    // Migrate Finance Transactions
    const transactionsStr = localStorage.getItem('umkm_transactions');
    if (transactionsStr) {
      try {
        const transactions = JSON.parse(transactionsStr);
        for (const transaction of transactions) {
          try {
            await addFinanceTransaction({
              tanggal: transaction.tanggal,
              kategori: transaction.kategori,
              tipe: transaction.tipe,
              nominal: parseFloat(transaction.nominal),
              keterangan: transaction.keterangan || ''
            });
            result.migratedTransactions++;
          } catch (error: any) {
            result.errors.push(`Transaction error: ${error.message}`);
          }
        }
      } catch (error: any) {
        result.errors.push(`Parse transactions error: ${error.message}`);
      }
    }

    // Migrate Inventory Items
    const itemsStr = localStorage.getItem('umkm_inventory_items');
    if (itemsStr) {
      try {
        const items = JSON.parse(itemsStr);
        const itemIdMap = new Map<string, string>(); // Map old IDs to new IDs

        for (const item of items) {
          try {
            const newItem = await addInventoryItem({
              nama_barang: item.namaBarang || item.nama_barang,
              kategori: item.kategori,
              stok_saat_ini: parseInt(item.stokSaatIni || item.stok_saat_ini),
              stok_minimum: parseInt(item.stokMinimum || item.stok_minimum),
              harga_satuan: parseFloat(item.hargaSatuan || item.harga_satuan),
              satuan: item.satuan
            });
            
            // Map old ID to new ID for movements migration
            if (item.id && newItem.id) {
              itemIdMap.set(item.id, newItem.id);
            }
            
            result.migratedItems++;
          } catch (error: any) {
            result.errors.push(`Item error: ${error.message}`);
          }
        }

        // Migrate Inventory Movements
        const movementsStr = localStorage.getItem('umkm_inventory_movements');
        if (movementsStr) {
          try {
            const movements = JSON.parse(movementsStr);
            for (const movement of movements) {
              try {
                // Get new item ID from map
                const oldItemId = movement.barangId || movement.item_id;
                const newItemId = itemIdMap.get(oldItemId);
                
                if (newItemId) {
                  await addInventoryMovement({
                    item_id: newItemId,
                    tanggal: movement.tanggal,
                    tipe: movement.tipe,
                    jumlah: parseInt(movement.jumlah),
                    keterangan: movement.keterangan || ''
                  });
                  result.migratedMovements++;
                }
              } catch (error: any) {
                result.errors.push(`Movement error: ${error.message}`);
              }
            }
          } catch (error: any) {
            result.errors.push(`Parse movements error: ${error.message}`);
          }
        }
      } catch (error: any) {
        result.errors.push(`Parse items error: ${error.message}`);
      }
    }

    // Mark as migrated
    localStorage.setItem('supabase_migrated', 'true');
    result.success = true;

    // Show summary
    if (result.migratedTransactions > 0 || result.migratedItems > 0) {
      toast.success('Data berhasil dimigrasikan ke cloud!', {
        description: `${result.migratedTransactions} transaksi, ${result.migratedItems} item inventory`
      });
    }

    // Optional: Clear old localStorage data (uncomment if you want)
    // localStorage.removeItem('umkm_transactions');
    // localStorage.removeItem('umkm_inventory_items');
    // localStorage.removeItem('umkm_inventory_movements');

  } catch (error: any) {
    result.errors.push(`Migration error: ${error.message}`);
    console.error('Migration failed:', error);
  }

  return result;
}

/**
 * Check if migration is needed
 */
export function needsMigration(): boolean {
  const migrated = localStorage.getItem('supabase_migrated');
  if (migrated === 'true') return false;

  // Check if there's any data to migrate
  const hasTransactions = !!localStorage.getItem('umkm_transactions');
  const hasItems = !!localStorage.getItem('umkm_inventory_items');
  
  return hasTransactions || hasItems;
}

/**
 * Reset migration flag (for testing)
 */
export function resetMigration() {
  localStorage.removeItem('supabase_migrated');
  console.log('Migration flag reset');
}
