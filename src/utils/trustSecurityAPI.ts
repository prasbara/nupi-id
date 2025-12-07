/**
 * TRUST & SECURITY API CLIENT
 * Centralized API calls for all Trust & Security modules
 */

import { supabase, supabaseUrl } from './supabase';

const API_BASE = `${supabaseUrl}/functions/v1/make-server-0de2bb3b`;

/**
 * Get auth token
 */
async function getAuthToken(): Promise<string | null> {
  const { data: { session } } = await supabase.auth.getSession();
  return session?.access_token || null;
}

/**
 * Make authenticated API call
 */
async function apiCall(endpoint: string, options: RequestInit = {}) {
  const token = await getAuthToken();
  
  if (!token) {
    throw new Error('Not authenticated');
  }

  try {
    const response = await fetch(`${API_BASE}${endpoint}`, {
      ...options,
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json',
        ...options.headers,
      },
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ error: 'Request failed' }));
      throw new Error(error.error || `HTTP ${response.status}: ${response.statusText}`);
    }

    return response.json();
  } catch (error: any) {
    // Better error logging
    console.error(`[API Error] ${endpoint}:`, {
      message: error.message,
      endpoint: `${API_BASE}${endpoint}`,
      token: token ? 'present' : 'missing'
    });
    
    // Re-throw with more context
    if (error.message === 'Failed to fetch') {
      throw new Error(`Server unreachable. Please check if the backend is running. Endpoint: ${endpoint}`);
    }
    
    throw error;
  }
}

// ============================================
// BLOCKCHAIN APIs
// ============================================

export const blockchainAPI = {
  async getChain(limit = 50, offset = 0) {
    return apiCall(`/blockchain/chain?limit=${limit}&offset=${offset}`);
  },

  async verifyChain() {
    return apiCall('/blockchain/verify');
  },

  async getStats() {
    return apiCall('/blockchain/stats');
  },
};

// ============================================
// SUPPLIER VERIFICATION APIs
// ============================================

export const supplierAPI = {
  async verifySupplier(supplierData: {
    nama: string;
    npwp?: string;
    alamat?: string;
    phone?: string;
    email?: string;
  }) {
    return apiCall('/supplier/verify', {
      method: 'POST',
      body: JSON.stringify(supplierData),
    });
  },

  async getSupplierScores() {
    return apiCall('/supplier/scores');
  },
};

// ============================================
// INVOICE FRAUD DETECTION APIs
// ============================================

export const invoiceAPI = {
  async analyzeInvoice(fileUrl: string, fileName: string) {
    return apiCall('/invoice/analyze', {
      method: 'POST',
      body: JSON.stringify({ fileUrl, fileName }),
    });
  },

  async getInvoiceHistory(limit = 50, offset = 0) {
    return apiCall(`/invoice/history?limit=${limit}&offset=${offset}`);
  },

  async uploadInvoiceFile(file: File): Promise<string> {
    const { data: { user } } = await supabase.auth.getUser();
    
    if (!user) {
      throw new Error('Not authenticated');
    }

    const fileName = `${user.id}/${Date.now()}-${file.name}`;
    
    const { data, error } = await supabase.storage
      .from('invoices')
      .upload(fileName, file);

    if (error) {
      throw new Error(`Upload failed: ${error.message}`);
    }

    // Get public URL
    const { data: { publicUrl } } = supabase.storage
      .from('invoices')
      .getPublicUrl(fileName);

    return publicUrl;
  },
};

// ============================================
// QR SUPPLY CHAIN APIs
// ============================================

export const qrAPI = {
  async generateQR(data: {
    productId: string;
    productName: string;
    batchNumber: string;
    supplierId?: string;
    supplierName?: string;
    metadata?: any;
  }) {
    return apiCall('/qr/generate', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  async scanQR(qrId: string) {
    // Public endpoint - no auth needed
    const response = await fetch(`${API_BASE}/qr/scan/${qrId}`);
    
    if (!response.ok) {
      throw new Error('QR code not found');
    }

    return response.json();
  },

  async getQRHistory(limit = 50, offset = 0) {
    return apiCall(`/qr/history?limit=${limit}&offset=${offset}`);
  },
};

// ============================================
// AUDIT TRAIL APIs
// ============================================

export const auditAPI = {
  async getAuditTrail(filters?: {
    action?: string;
    table?: string;
    startDate?: string;
    endDate?: string;
    limit?: number;
    offset?: number;
  }) {
    const params = new URLSearchParams();
    
    if (filters?.action) params.append('action', filters.action);
    if (filters?.table) params.append('table', filters.table);
    if (filters?.startDate) params.append('startDate', filters.startDate);
    if (filters?.endDate) params.append('endDate', filters.endDate);
    if (filters?.limit) params.append('limit', filters.limit.toString());
    if (filters?.offset) params.append('offset', filters.offset.toString());

    const queryString = params.toString();
    return apiCall(`/audit/trail${queryString ? '?' + queryString : ''}`);
  },
};