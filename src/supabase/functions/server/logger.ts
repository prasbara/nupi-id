/**
 * Production-Ready Logger
 * Structured logging with security and performance in mind
 */

const isDevelopment = Deno.env.get('NODE_ENV') === 'development';
const isProduction = Deno.env.get('NODE_ENV') === 'production';

interface LogEntry {
  timestamp: string;
  level: 'info' | 'error' | 'warn' | 'debug';
  context?: string;
  message?: string;
  data?: any;
  trace_id?: string;
}

/**
 * Sanitize sensitive data from logs
 */
function sanitizeLogData(data: any): any {
  if (!data || typeof data !== 'object') return data;
  
  const sensitiveKeys = ['password', 'token', 'secret', 'key', 'authorization', 'cookie'];
  const sanitized = { ...data };
  
  for (const key of Object.keys(sanitized)) {
    const lowerKey = key.toLowerCase();
    if (sensitiveKeys.some(sensitive => lowerKey.includes(sensitive))) {
      sanitized[key] = '[REDACTED]';
    } else if (typeof sanitized[key] === 'object') {
      sanitized[key] = sanitizeLogData(sanitized[key]);
    }
  }
  
  return sanitized;
}

/**
 * Format log entry
 */
function formatLog(entry: LogEntry): string {
  if (isDevelopment) {
    // Human readable format for development
    const parts = [
      `[${entry.level.toUpperCase()}]`,
      entry.timestamp,
      entry.context ? `[${entry.context}]` : '',
      entry.message || '',
      entry.data ? JSON.stringify(sanitizeLogData(entry.data)) : '',
    ];
    return parts.filter(Boolean).join(' ');
  } else {
    // JSON format for production (better for log aggregation)
    return JSON.stringify({
      ...entry,
      data: sanitizeLogData(entry.data),
    });
  }
}

export const logger = {
  /**
   * Info level - only in development
   */
  info: (message: string, data?: any) => {
    if (!isProduction) {
      const entry: LogEntry = {
        timestamp: new Date().toISOString(),
        level: 'info',
        message,
        data,
      };
      console.log(formatLog(entry));
    }
  },
  
  /**
   * Error level - always log (critical for debugging)
   */
  error: (message: string, error?: any) => {
    const entry: LogEntry = {
      timestamp: new Date().toISOString(),
      level: 'error',
      message,
      data: error ? {
        name: error?.name,
        message: error?.message,
        stack: isDevelopment ? error?.stack : undefined,
      } : undefined,
    };
    console.error(formatLog(entry));
  },
  
  /**
   * Warn level - always log
   */
  warn: (message: string, data?: any) => {
    const entry: LogEntry = {
      timestamp: new Date().toISOString(),
      level: 'warn',
      message,
      data,
    };
    console.warn(formatLog(entry));
  },
  
  /**
   * Debug level - only in development
   */
  debug: (message: string, data?: any) => {
    if (isDevelopment) {
      const entry: LogEntry = {
        timestamp: new Date().toISOString(),
        level: 'debug',
        message,
        data,
      };
      console.log(formatLog(entry));
    }
  },
  
  /**
   * Structured logging with context
   */
  log: (level: 'info' | 'error' | 'warn', context: string, data?: any) => {
    const entry: LogEntry = {
      timestamp: new Date().toISOString(),
      level,
      context,
      data,
    };
    
    if (level === 'error') {
      console.error(formatLog(entry));
    } else if (level === 'warn') {
      console.warn(formatLog(entry));
    } else if (!isProduction) {
      console.log(formatLog(entry));
    }
  },
};