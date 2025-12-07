import { createClient as createSupabaseClient } from '@supabase/supabase-js';
import type { SupabaseClient } from '@supabase/supabase-js';

// Supabase Configuration
export const projectId = 'bntmnuhnednvsttmolwq';
export const publicAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJudG1udWhuZWRudnN0dG1vbHdxIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjQ5Mzk0ODYsImV4cCI6MjA4MDUxNTQ4Nn0.iVxFQq8RIHpceZ40E7ER4NFP1iNXuWA9OZgxm0KxR4g';
export const supabaseUrl = `https://${projectId}.supabase.co`;

// Create Supabase client
export const supabase: SupabaseClient = createSupabaseClient(supabaseUrl, publicAnonKey, {
  auth: {
    autoRefreshToken: true,
    persistSession: true,
    detectSessionUrl: true
  }
});

// Types for database tables
export interface Profile {
  id: string;
  name: string;
  business_name: string;
  business_type: string;
  phone?: string;
  created_at?: string;
  updated_at?: string;
}

export interface FinanceTransaction {
  id?: string;
  user_id?: string;
  tanggal: string;
  kategori: string;
  tipe: 'pemasukan' | 'pengeluaran';
  nominal: number;
  keterangan?: string;
  created_at?: string;
  updated_at?: string;
}

export interface InventoryItem {
  id?: string;
  user_id?: string;
  nama_barang: string;
  kategori: string;
  stok_saat_ini: number;
  stok_minimum: number;
  harga_satuan: number;
  satuan: string;
  created_at?: string;
  updated_at?: string;
}

export interface InventoryMovement {
  id?: string;
  user_id?: string;
  item_id: string;
  tanggal: string;
  tipe: 'masuk' | 'keluar';
  jumlah: number;
  keterangan?: string;
  created_at?: string;
}

export interface ChatMessage {
  id?: string;
  user_id?: string;
  role: 'user' | 'assistant';
  content: string;
  created_at?: string;
}

export interface SocialMediaContent {
  id?: string;
  user_id?: string;
  platform: string;
  content_type: string;
  caption?: string;
  metadata?: any;
  created_at?: string;
}

export interface SalesData {
  id?: string;
  user_id?: string;
  tanggal: string;
  produk: string;
  jumlah: number;
  harga: number;
  total: number;
  sumber: 'manual' | 'finance' | 'inventory';
  kategori?: string;
  keterangan?: string;
  created_at?: string;
  updated_at?: string;
}

// ============================================
// AUTH FUNCTIONS
// ============================================

export async function signUp(email: string, password: string, userData: {
  name: string;
  business_name: string;
  business_type: string;
}) {
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: {
        name: userData.name,
        business_name: userData.business_name,
        business_type: userData.business_type,
      }
    }
  });
  
  if (error) throw error;
  return data;
}

export async function signIn(email: string, password: string) {
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });
  
  if (error) throw error;
  return data;
}

export async function signOut() {
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}

export async function getCurrentUser() {
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error) throw error;
  return user;
}

export async function getSession() {
  const { data: { session }, error } = await supabase.auth.getSession();
  if (error) throw error;
  return session;
}

// ============================================
// PROFILE FUNCTIONS
// ============================================

export async function getProfile(userId: string) {
  let retries = 0;
  const maxRetries = 5;
  
  while (retries < maxRetries) {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .single();
      
      // If profile found, return it
      if (data) {
        console.log('[PROFILE] Profile loaded:', data);
        return data as Profile;
      }
      
      // If profile doesn't exist, create a default one
      if (error && error.code === 'PGRST116') {
        console.log('[PROFILE] Profile not found, creating default profile...');
        
        // Get user metadata from auth
        const { data: { user } } = await supabase.auth.getUser();
        const userName = user?.user_metadata?.name || user?.email?.split('@')[0] || 'User';
        const businessName = user?.user_metadata?.business_name || `${userName}'s Business`;
        const businessType = user?.user_metadata?.business_type || user?.user_metadata?.user_role || 'umkm';
        
        const { data: newProfile, error: createError } = await supabase
          .from('profiles')
          .insert({
            id: userId,
            name: userName,
            business_name: businessName,
            business_type: businessType
          })
          .select()
          .single();
        
        if (createError) {
          console.error('[PROFILE] Error creating profile:', createError);
          
          // Retry if it's a conflict (profile was created by trigger)
          if (createError.code === '23505') {
            retries++;
            console.log(`[PROFILE] Profile created by trigger, retrying... (${retries}/${maxRetries})`);
            await new Promise(resolve => setTimeout(resolve, 500));
            continue;
          }
          
          throw new Error(`Failed to create profile: ${createError.message || createError.code}`);
        }
        
        console.log('[PROFILE] Profile created successfully:', newProfile);
        return newProfile as Profile;
      }
      
      // Other errors - convert to message
      if (error) {
        const errorMsg = error.message || error.details || error.hint || 'Unknown error';
        console.error('[PROFILE] Error loading profile:', {
          message: errorMsg,
          code: error.code,
          hint: error.hint,
          details: error.details
        });
        
        // Retry on timeout or temporary errors
        if (retries < maxRetries - 1) {
          retries++;
          console.log(`[PROFILE] Retrying... (${retries}/${maxRetries})`);
          await new Promise(resolve => setTimeout(resolve, 500));
          continue;
        }
        
        throw new Error(`Failed to load profile: ${errorMsg}`);
      }
    } catch (err: any) {
      // Catch network errors or other exceptions
      console.error('[PROFILE] Caught exception:', err);
      
      if (retries < maxRetries - 1) {
        retries++;
        console.log(`[PROFILE] Exception retry... (${retries}/${maxRetries})`);
        await new Promise(resolve => setTimeout(resolve, 1000));
        continue;
      }
      
      throw new Error(`Profile fetch failed: ${err.message || 'Network error'}`);
    }
  }
  
  throw new Error('Failed to load profile after retries');
}

export async function updateProfile(userId: string, updates: Partial<Profile>) {
  const { data, error } = await supabase
    .from('profiles')
    .update(updates)
    .eq('id', userId)
    .select()
    .single();
  
  if (error) throw error;
  return data as Profile;
}

// ============================================
// FINANCE FUNCTIONS
// ============================================

export async function getFinanceTransactions(userId: string) {
  const { data, error } = await supabase
    .from('finance_transactions')
    .select('*')
    .eq('user_id', userId)
    .order('tanggal', { ascending: false });
  
  if (error) throw error;
  return data as FinanceTransaction[];
}

export async function addFinanceTransaction(transaction: FinanceTransaction) {
  const user = await getCurrentUser();
  if (!user) throw new Error('User not authenticated');

  const { data, error } = await supabase
    .from('finance_transactions')
    .insert([{ ...transaction, user_id: user.id }])
    .select()
    .single();
  
  if (error) throw error;
  return data as FinanceTransaction;
}

export async function updateFinanceTransaction(id: string, updates: Partial<FinanceTransaction>) {
  const { data, error } = await supabase
    .from('finance_transactions')
    .update(updates)
    .eq('id', id)
    .select()
    .single();
  
  if (error) throw error;
  return data as FinanceTransaction;
}

export async function deleteFinanceTransaction(id: string) {
  const { error } = await supabase
    .from('finance_transactions')
    .delete()
    .eq('id', id);
  
  if (error) throw error;
}

export async function getFinanceSummary(userId: string, month?: string) {
  let query = supabase
    .from('finance_summary')
    .select('*')
    .eq('user_id', userId);
  
  if (month) {
    query = query.eq('month', month);
  }
  
  const { data, error } = await query;
  if (error) throw error;
  return data;
}

// ============================================
// INVENTORY FUNCTIONS
// ============================================

export async function getInventoryItems(userId: string) {
  const { data, error } = await supabase
    .from('inventory_items')
    .select('*')
    .eq('user_id', userId)
    .order('nama_barang', { ascending: true });
  
  if (error) throw error;
  return data as InventoryItem[];
}

export async function addInventoryItem(item: InventoryItem) {
  const user = await getCurrentUser();
  if (!user) throw new Error('User not authenticated');

  const { data, error } = await supabase
    .from('inventory_items')
    .insert([{ ...item, user_id: user.id }])
    .select()
    .single();
  
  if (error) throw error;
  return data as InventoryItem;
}

export async function updateInventoryItem(id: string, updates: Partial<InventoryItem>) {
  const { data, error } = await supabase
    .from('inventory_items')
    .update(updates)
    .eq('id', id)
    .select()
    .single();
  
  if (error) throw error;
  return data as InventoryItem;
}

export async function deleteInventoryItem(id: string) {
  const { error } = await supabase
    .from('inventory_items')
    .delete()
    .eq('id', id);
  
  if (error) throw error;
}

export async function getInventoryMovements(userId: string, itemId?: string) {
  let query = supabase
    .from('inventory_movements')
    .select('*')
    .eq('user_id', userId)
    .order('tanggal', { ascending: false });
  
  if (itemId) {
    query = query.eq('item_id', itemId);
  }
  
  const { data, error } = await query;
  if (error) throw error;
  return data as InventoryMovement[];
}

export async function addInventoryMovement(movement: InventoryMovement) {
  const user = await getCurrentUser();
  if (!user) throw new Error('User not authenticated');

  const { data, error } = await supabase
    .from('inventory_movements')
    .insert([{ ...movement, user_id: user.id }])
    .select()
    .single();
  
  if (error) throw error;
  
  // Update item stock
  const item = await supabase
    .from('inventory_items')
    .select('stok_saat_ini')
    .eq('id', movement.item_id)
    .single();
  
  if (item.data) {
    const newStock = movement.tipe === 'masuk' 
      ? item.data.stok_saat_ini + movement.jumlah
      : item.data.stok_saat_ini - movement.jumlah;
    
    await updateInventoryItem(movement.item_id, { stok_saat_ini: newStock });
  }
  
  return data as InventoryMovement;
}

export async function getLowStockItems(userId: string) {
  const { data, error } = await supabase
    .from('inventory_low_stock')
    .select('*')
    .eq('user_id', userId);
  
  if (error) throw error;
  return data;
}

// ============================================
// CHAT HISTORY FUNCTIONS
// ============================================

export async function getChatHistory(userId: string, limit: number = 50) {
  const { data, error } = await supabase
    .from('chat_history')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: true })
    .limit(limit);
  
  if (error) throw error;
  return data as ChatMessage[];
}

export async function addChatMessage(message: ChatMessage) {
  const user = await getCurrentUser();
  if (!user) throw new Error('User not authenticated');

  const { data, error } = await supabase
    .from('chat_history')
    .insert([{ ...message, user_id: user.id }])
    .select()
    .single();
  
  if (error) throw error;
  return data as ChatMessage;
}

export async function clearChatHistory(userId: string) {
  const { error } = await supabase
    .from('chat_history')
    .delete()
    .eq('user_id', userId);
  
  if (error) throw error;
}

// ============================================
// SOCIAL MEDIA FUNCTIONS
// ============================================

export async function getSocialMediaContent(userId: string, platform?: string) {
  let query = supabase
    .from('social_media_content')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });
  
  if (platform) {
    query = query.eq('platform', platform);
  }
  
  const { data, error } = await query;
  if (error) throw error;
  return data as SocialMediaContent[];
}

export async function addSocialMediaContent(content: SocialMediaContent) {
  const user = await getCurrentUser();
  if (!user) throw new Error('User not authenticated');

  const { data, error } = await supabase
    .from('social_media_content')
    .insert([{ ...content, user_id: user.id }])
    .select()
    .single();
  
  if (error) throw error;
  return data as SocialMediaContent;
}

export async function deleteSocialMediaContent(id: string) {
  const { error } = await supabase
    .from('social_media_content')
    .delete()
    .eq('id', id);
  
  if (error) throw error;
}

// ============================================
// SALES DATA FUNCTIONS (for TrendPage)
// ============================================

export async function getSalesData(userId: string) {
  const { data, error } = await supabase
    .from('sales_data')
    .select('*')
    .eq('user_id', userId)
    .order('tanggal', { ascending: false });
  
  if (error) throw error;
  return data as SalesData[];
}

export async function addSalesData(sales: SalesData) {
  const user = await getCurrentUser();
  if (!user) throw new Error('User not authenticated');

  const { data, error } = await supabase
    .from('sales_data')
    .insert([{ ...sales, user_id: user.id }])
    .select()
    .single();
  
  if (error) throw error;
  return data as SalesData;
}

export async function bulkAddSalesData(salesArray: SalesData[]) {
  const user = await getCurrentUser();
  if (!user) throw new Error('User not authenticated');

  const dataWithUserId = salesArray.map(s => ({ ...s, user_id: user.id }));
  
  const { data, error } = await supabase
    .from('sales_data')
    .insert(dataWithUserId)
    .select();
  
  if (error) throw error;
  return data as SalesData[];
}

export async function updateSalesData(id: string, updates: Partial<SalesData>) {
  const { data, error } = await supabase
    .from('sales_data')
    .update(updates)
    .eq('id', id)
    .select()
    .single();
  
  if (error) throw error;
  return data as SalesData;
}

export async function deleteSalesData(id: string) {
  const { error } = await supabase
    .from('sales_data')
    .delete()
    .eq('id', id);
  
  if (error) throw error;
}

export async function clearAllSalesData(userId: string) {
  const { error } = await supabase
    .from('sales_data')
    .delete()
    .eq('user_id', userId);
  
  if (error) throw error;
}

export async function getSalesTrendsMonthly(userId: string) {
  const { data, error } = await supabase
    .from('sales_trends_monthly')
    .select('*')
    .eq('user_id', userId)
    .order('bulan', { ascending: false });
  
  if (error) throw error;
  return data;
}

export async function getSalesTrendsWeekly(userId: string) {
  const { data, error } = await supabase
    .from('sales_trends_weekly')
    .select('*')
    .eq('user_id', userId)
    .order('minggu', { ascending: false });
  
  if (error) throw error;
  return data;
}

export async function getSalesByProduct(userId: string) {
  const { data, error } = await supabase
    .from('sales_by_product')
    .select('*')
    .eq('user_id', userId)
    .limit(10);
  
  if (error) throw error;
  return data;
}

export async function getSalesByCategory(userId: string) {
  const { data, error } = await supabase
    .from('sales_by_category')
    .select('*')
    .eq('user_id', userId);
  
  if (error) throw error;
  return data;
}

export function subscribeToSalesData(userId: string, callback: (payload: any) => void) {
  return supabase
    .channel('sales_changes')
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'sales_data',
        filter: `user_id=eq.${userId}`
      },
      callback
    )
    .subscribe();
}

// ============================================
// REALTIME SUBSCRIPTIONS
// ============================================

export function subscribeToFinanceTransactions(userId: string, callback: (payload: any) => void) {
  return supabase
    .channel('finance_changes')
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'finance_transactions',
        filter: `user_id=eq.${userId}`
      },
      callback
    )
    .subscribe();
}

export function subscribeToInventoryItems(userId: string, callback: (payload: any) => void) {
  return supabase
    .channel('inventory_changes')
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'inventory_items',
        filter: `user_id=eq.${userId}`
      },
      callback
    )
    .subscribe();
}