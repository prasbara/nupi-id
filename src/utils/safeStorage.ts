/**
 * Safe Storage Utility
 * Provides secure localStorage operations with error handling and validation
 */

export interface StorageOptions {
  maxAge?: number; // milliseconds
  validate?: (data: any) => boolean;
}

/**
 * Safely get and parse JSON from localStorage
 * @param key - localStorage key
 * @param fallback - fallback value if key doesn't exist or parsing fails
 * @param options - optional validation and expiry
 * @returns parsed value or fallback
 */
export function safeGetJSON<T>(
  key: string,
  fallback: T,
  options?: StorageOptions
): T {
  try {
    const item = localStorage.getItem(key);
    
    if (!item) {
      return fallback;
    }

    const parsed = JSON.parse(item);

    // Check if data has expiry
    if (parsed._timestamp && options?.maxAge) {
      const age = Date.now() - parsed._timestamp;
      if (age > options.maxAge) {
        localStorage.removeItem(key);
        return fallback;
      }
    }

    // Custom validation
    if (options?.validate && !options.validate(parsed)) {
      console.warn(`Validation failed for localStorage key: ${key}`);
      localStorage.removeItem(key);
      return fallback;
    }

    return parsed as T;
  } catch (error) {
    console.error(`Error parsing localStorage key: ${key}`, error);
    // Remove corrupted data
    try {
      localStorage.removeItem(key);
    } catch (removeError) {
      console.error('Error removing corrupted localStorage item', removeError);
    }
    return fallback;
  }
}

/**
 * Safely set JSON to localStorage
 * @param key - localStorage key
 * @param value - value to store
 * @param options - optional expiry
 * @returns success boolean
 */
export function safeSetJSON<T>(
  key: string,
  value: T,
  options?: StorageOptions
): boolean {
  try {
    const dataToStore = options?.maxAge
      ? { ...value, _timestamp: Date.now() }
      : value;

    const serialized = JSON.stringify(dataToStore);
    
    // Check size (localStorage has ~5-10MB limit)
    if (serialized.length > 5000000) {
      console.error(`Data too large for localStorage key: ${key}`);
      return false;
    }

    localStorage.setItem(key, serialized);
    return true;
  } catch (error) {
    console.error(`Error setting localStorage key: ${key}`, error);
    
    // Handle quota exceeded error
    if (error instanceof DOMException && error.name === 'QuotaExceededError') {
      console.error('localStorage quota exceeded');
      // Optionally clear old data
      clearOldData();
    }
    
    return false;
  }
}

/**
 * Safely remove item from localStorage
 * @param key - localStorage key
 */
export function safeRemove(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch (error) {
    console.error(`Error removing localStorage key: ${key}`, error);
  }
}

/**
 * Clear old timestamped data from localStorage
 */
function clearOldData(): void {
  try {
    const keys = Object.keys(localStorage);
    const now = Date.now();
    const ONE_WEEK = 7 * 24 * 60 * 60 * 1000;

    keys.forEach((key) => {
      try {
        const item = localStorage.getItem(key);
        if (item) {
          const parsed = JSON.parse(item);
          if (parsed._timestamp && now - parsed._timestamp > ONE_WEEK) {
            localStorage.removeItem(key);
          }
        }
      } catch {
        // Skip invalid items
      }
    });
  } catch (error) {
    console.error('Error clearing old localStorage data', error);
  }
}

/**
 * Validation helpers
 */
export const validators = {
  isObject: (data: any): boolean => {
    return typeof data === 'object' && data !== null && !Array.isArray(data);
  },

  isArray: (data: any): boolean => {
    return Array.isArray(data);
  },

  hasRequiredKeys: (data: any, keys: string[]): boolean => {
    if (!validators.isObject(data)) return false;
    return keys.every((key) => key in data);
  },

  isValidEmail: (email: string): boolean => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  },

  isValidUser: (data: any): boolean => {
    return (
      validators.isObject(data) &&
      validators.hasRequiredKeys(data, ['email', 'name', 'businessName']) &&
      typeof data.email === 'string' &&
      typeof data.name === 'string' &&
      typeof data.businessName === 'string'
    );
  },

  isValidTransaction: (data: any): boolean => {
    return (
      validators.isObject(data) &&
      validators.hasRequiredKeys(data, ['id', 'tanggal', 'tipe', 'nominal']) &&
      typeof data.id === 'string' &&
      ['pemasukan', 'pengeluaran'].includes(data.tipe)
    );
  },

  isValidInventoryItem: (data: any): boolean => {
    return (
      validators.isObject(data) &&
      validators.hasRequiredKeys(data, ['id', 'nama', 'stok']) &&
      typeof data.id === 'string' &&
      typeof data.nama === 'string'
    );
  },
};

/**
 * Sanitization helpers
 */
export const sanitize = {
  /**
   * Sanitize string input - remove potentially dangerous characters
   */
  string: (input: string, maxLength: number = 500): string => {
    return input
      .trim()
      .replace(/[<>]/g, '') // Remove < and >
      .replace(/javascript:/gi, '') // Remove javascript: protocol
      .replace(/on\w+=/gi, '') // Remove event handlers
      .substring(0, maxLength);
  },

  /**
   * Sanitize number input
   */
  number: (input: string | number): number => {
    const num = typeof input === 'string' ? parseFloat(input) : input;
    return isNaN(num) ? 0 : num;
  },

  /**
   * Sanitize email
   */
  email: (input: string): string => {
    return input.trim().toLowerCase().substring(0, 255);
  },
};

/**
 * Constants for localStorage keys
 */
export const STORAGE_KEYS = {
  USER: 'umkm_user',
  TRANSACTIONS: 'umkm_transactions',
  INVENTORY_ITEMS: 'umkm_inventory_items',
  INVENTORY_MOVEMENTS: 'umkm_inventory_movements',
  SETTINGS: 'umkm_settings',
} as const;
