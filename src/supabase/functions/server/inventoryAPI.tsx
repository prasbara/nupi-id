/**
 * NUPI.ID INVENTORY API
 * Complete CRUD operations for inventory management
 */

import { createClient } from 'jsr:@supabase/supabase-js@2';

const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

/**
 * Get user's inventory items
 */
export async function getInventoryItems(userId: string, filters?: {
  kategori?: string;
  lowStock?: boolean;
  search?: string;
  limit?: number;
  offset?: number;
}) {
  try {
    const supabase = createClient(supabaseUrl, supabaseServiceKey);
    
    let query = supabase
      .from('inventory_items')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    // Apply filters
    if (filters?.kategori) {
      query = query.eq('kategori', filters.kategori);
    }
    if (filters?.lowStock) {
      query = query.lte('stok_saat_ini', supabase.raw('stok_minimum'));
    }
    if (filters?.search) {
      query = query.ilike('nama_barang', `%${filters.search}%`);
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
      console.error('Error fetching inventory:', error);
      return { success: false, error: error.message };
    }

    return { success: true, data };
  } catch (error: any) {
    console.error('Error in getInventoryItems:', error);
    return { success: false, error: error.message };
  }
}

/**
 * Get single inventory item
 */
export async function getInventoryItem(userId: string, itemId: string) {
  try {
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const { data, error } = await supabase
      .from('inventory_items')
      .select('*')
      .eq('id', itemId)
      .eq('user_id', userId)
      .single();

    if (error) {
      return { success: false, error: error.message };
    }

    return { success: true, data };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

/**
 * Create new inventory item
 */
export async function createInventoryItem(userId: string, item: {
  nama_barang: string;
  kategori: string;
  stok_saat_ini: number;
  stok_minimum: number;
  harga_satuan: number;
  satuan: string;
}) {
  try {
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Validate
    if (!item.nama_barang || !item.kategori || !item.satuan) {
      return { success: false, error: 'Missing required fields' };
    }

    if (item.stok_saat_ini < 0 || item.stok_minimum < 0 || item.harga_satuan < 0) {
      return { success: false, error: 'Values cannot be negative' };
    }

    const { data, error } = await supabase
      .from('inventory_items')
      .insert({
        user_id: userId,
        ...item
      })
      .select()
      .single();

    if (error) {
      console.error('Error creating item:', error);
      return { success: false, error: error.message };
    }

    console.log(`✅ Inventory item created: ${data.id}`);
    return { success: true, data };
  } catch (error: any) {
    console.error('Error in createInventoryItem:', error);
    return { success: false, error: error.message };
  }
}

/**
 * Update inventory item
 */
export async function updateInventoryItem(userId: string, itemId: string, updates: {
  nama_barang?: string;
  kategori?: string;
  stok_saat_ini?: number;
  stok_minimum?: number;
  harga_satuan?: number;
  satuan?: string;
}) {
  try {
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Verify ownership
    const { data: existing, error: fetchError } = await supabase
      .from('inventory_items')
      .select('*')
      .eq('id', itemId)
      .eq('user_id', userId)
      .single();

    if (fetchError || !existing) {
      return { success: false, error: 'Item not found or unauthorized' };
    }

    // Validate updates
    if (updates.stok_saat_ini !== undefined && updates.stok_saat_ini < 0) {
      return { success: false, error: 'Stock cannot be negative' };
    }

    const { data, error } = await supabase
      .from('inventory_items')
      .update(updates)
      .eq('id', itemId)
      .eq('user_id', userId)
      .select()
      .single();

    if (error) {
      console.error('Error updating item:', error);
      return { success: false, error: error.message };
    }

    console.log(`✅ Inventory item updated: ${data.id}`);
    return { success: true, data };
  } catch (error: any) {
    console.error('Error in updateInventoryItem:', error);
    return { success: false, error: error.message };
  }
}

/**
 * Delete inventory item
 */
export async function deleteInventoryItem(userId: string, itemId: string) {
  try {
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Verify ownership
    const { data: existing, error: fetchError } = await supabase
      .from('inventory_items')
      .select('id')
      .eq('id', itemId)
      .eq('user_id', userId)
      .single();

    if (fetchError || !existing) {
      return { success: false, error: 'Item not found or unauthorized' };
    }

    const { error } = await supabase
      .from('inventory_items')
      .delete()
      .eq('id', itemId)
      .eq('user_id', userId);

    if (error) {
      console.error('Error deleting item:', error);
      return { success: false, error: error.message };
    }

    console.log(`✅ Inventory item deleted: ${itemId}`);
    return { success: true };
  } catch (error: any) {
    console.error('Error in deleteInventoryItem:', error);
    return { success: false, error: error.message };
  }
}

/**
 * Get inventory movements for an item
 */
export async function getInventoryMovements(userId: string, itemId?: string, filters?: {
  startDate?: string;
  endDate?: string;
  tipe?: 'masuk' | 'keluar';
  limit?: number;
  offset?: number;
}) {
  try {
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    let query = supabase
      .from('inventory_movements')
      .select('*')
      .eq('user_id', userId)
      .order('tanggal', { ascending: false });

    if (itemId) {
      query = query.eq('item_id', itemId);
    }

    if (filters?.startDate) {
      query = query.gte('tanggal', filters.startDate);
    }
    if (filters?.endDate) {
      query = query.lte('tanggal', filters.endDate);
    }
    if (filters?.tipe) {
      query = query.eq('tipe', filters.tipe);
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
      return { success: false, error: error.message };
    }

    return { success: true, data };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

/**
 * Create inventory movement (will auto-update stock via trigger)
 */
export async function createInventoryMovement(userId: string, movement: {
  item_id: string;
  tanggal: string;
  tipe: 'masuk' | 'keluar';
  qty: number;
  keterangan?: string;
}) {
  try {
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Validate
    if (!movement.item_id || !movement.tanggal || !movement.tipe || !movement.qty) {
      return { success: false, error: 'Missing required fields' };
    }

    if (movement.qty <= 0) {
      return { success: false, error: 'Quantity must be positive' };
    }

    // Verify item exists and belongs to user
    const { data: item, error: itemError } = await supabase
      .from('inventory_items')
      .select('id, stok_saat_ini')
      .eq('id', movement.item_id)
      .eq('user_id', userId)
      .single();

    if (itemError || !item) {
      return { success: false, error: 'Item not found or unauthorized' };
    }

    // Check if stock is sufficient for 'keluar'
    if (movement.tipe === 'keluar' && item.stok_saat_ini < movement.qty) {
      return { success: false, error: 'Insufficient stock' };
    }

    // Create movement (trigger will auto-update inventory stock)
    const { data, error } = await supabase
      .from('inventory_movements')
      .insert({
        user_id: userId,
        ...movement
      })
      .select()
      .single();

    if (error) {
      console.error('Error creating movement:', error);
      return { success: false, error: error.message };
    }

    console.log(`✅ Inventory movement created: ${data.id}`);
    return { success: true, data };
  } catch (error: any) {
    console.error('Error in createInventoryMovement:', error);
    return { success: false, error: error.message };
  }
}

/**
 * Get inventory analytics
 */
export async function getInventoryAnalytics(userId: string) {
  try {
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Get all items
    const { data: items, error: itemsError } = await supabase
      .from('inventory_items')
      .select('*')
      .eq('user_id', userId);

    if (itemsError) {
      return { success: false, error: itemsError.message };
    }

    // Calculate analytics
    const totalItems = items.length;
    const totalValue = items.reduce((sum, item) => 
      sum + (item.stok_saat_ini * Number(item.harga_satuan)), 0
    );

    const lowStockItems = items.filter(item => 
      item.stok_saat_ini <= item.stok_minimum
    );

    const outOfStockItems = items.filter(item => 
      item.stok_saat_ini === 0
    );

    // Category breakdown
    const categoryBreakdown: Record<string, { count: number; value: number }> = {};
    items.forEach(item => {
      if (!categoryBreakdown[item.kategori]) {
        categoryBreakdown[item.kategori] = { count: 0, value: 0 };
      }
      categoryBreakdown[item.kategori].count++;
      categoryBreakdown[item.kategori].value += item.stok_saat_ini * Number(item.harga_satuan);
    });

    return {
      success: true,
      data: {
        totalItems,
        totalValue,
        lowStockCount: lowStockItems.length,
        outOfStockCount: outOfStockItems.length,
        lowStockItems: lowStockItems.slice(0, 10),
        categoryBreakdown,
      }
    };
  } catch (error: any) {
    console.error('Error in getInventoryAnalytics:', error);
    return { success: false, error: error.message };
  }
}

/**
 * Bulk import inventory items
 */
export async function bulkImportInventory(userId: string, items: Array<{
  nama_barang: string;
  kategori: string;
  stok_saat_ini: number;
  stok_minimum: number;
  harga_satuan: number;
  satuan: string;
}>) {
  try {
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Validate all items
    for (const item of items) {
      if (!item.nama_barang || !item.kategori || !item.satuan) {
        return { success: false, error: 'Invalid item data' };
      }
      if (item.stok_saat_ini < 0 || item.stok_minimum < 0 || item.harga_satuan < 0) {
        return { success: false, error: 'Values cannot be negative' };
      }
    }

    // Bulk insert
    const records = items.map(item => ({
      user_id: userId,
      ...item
    }));

    const { data, error } = await supabase
      .from('inventory_items')
      .insert(records)
      .select();

    if (error) {
      console.error('Error bulk importing:', error);
      return { success: false, error: error.message };
    }

    console.log(`✅ Bulk imported ${data.length} inventory items`);
    return { success: true, data, count: data.length };
  } catch (error: any) {
    console.error('Error in bulkImportInventory:', error);
    return { success: false, error: error.message };
  }
}
