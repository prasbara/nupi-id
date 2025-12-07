/**
 * Quota & Health Monitoring System
 * Tracks API usage, errors, latency for each provider
 */

import { AIProvider } from './aiConfig';

export interface ProviderHealth {
  isHealthy: boolean;
  quotaRemaining: number; // percentage 0-100
  errorRate: number; // percentage 0-100
  avgLatencyMs: number;
  totalRequests: number;
  totalErrors: number;
  lastError: string | null;
  lastErrorTime: Date | null;
  status: 'healthy' | 'degraded' | 'down';
}

export interface RequestLog {
  timestamp: Date;
  provider: string;
  success: boolean;
  latencyMs: number;
  error?: string;
}

class QuotaMonitor {
  private logs: Map<string, RequestLog[]> = new Map();
  private readonly MAX_LOGS = 100; // Keep last 100 requests per provider
  private readonly STORAGE_KEY = 'nupi_quota_monitor';

  // Known quota limits (daily)
  private readonly QUOTA_LIMITS = {
    groq: 14400, // 14,400 requests/day (free tier)
    llm7: 10000, // Estimated
    openai: 3000  // Estimated for free tier
  };

  constructor() {
    this.loadLogs();
  }

  /**
   * Record successful request
   */
  recordSuccess(provider: string, latencyMs: number) {
    this.addLog({
      timestamp: new Date(),
      provider,
      success: true,
      latencyMs
    });
  }

  /**
   * Record error
   */
  recordError(provider: string, error: any) {
    const errorMessage = error?.message || error?.toString() || 'Unknown error';
    
    this.addLog({
      timestamp: new Date(),
      provider,
      success: false,
      latencyMs: 0,
      error: errorMessage
    });
  }

  /**
   * Add log entry
   */
  private addLog(log: RequestLog) {
    const providerLogs = this.logs.get(log.provider) || [];
    providerLogs.push(log);

    // Keep only last MAX_LOGS entries
    if (providerLogs.length > this.MAX_LOGS) {
      providerLogs.shift();
    }

    this.logs.set(log.provider, providerLogs);
    this.saveLogs();
  }

  /**
   * Get health status for provider
   */
  getHealth(provider: string): ProviderHealth {
    const providerLogs = this.logs.get(provider) || [];
    
    if (providerLogs.length === 0) {
      return {
        isHealthy: true,
        quotaRemaining: 100,
        errorRate: 0,
        avgLatencyMs: 0,
        totalRequests: 0,
        totalErrors: 0,
        lastError: null,
        lastErrorTime: null,
        status: 'healthy'
      };
    }

    // Calculate metrics
    const totalRequests = providerLogs.length;
    const successfulRequests = providerLogs.filter(l => l.success).length;
    const totalErrors = totalRequests - successfulRequests;
    const errorRate = (totalErrors / totalRequests) * 100;

    const successfulLogs = providerLogs.filter(l => l.success);
    const avgLatencyMs = successfulLogs.length > 0
      ? successfulLogs.reduce((sum, l) => sum + l.latencyMs, 0) / successfulLogs.length
      : 0;

    // Calculate quota remaining (estimate based on daily usage)
    const quotaRemaining = this.estimateQuotaRemaining(provider, providerLogs);

    // Find last error
    const errorLogs = providerLogs.filter(l => !l.success);
    const lastErrorLog = errorLogs[errorLogs.length - 1];

    // Determine status
    let status: 'healthy' | 'degraded' | 'down' = 'healthy';
    
    if (errorRate > 80 || quotaRemaining < 5) {
      status = 'down';
    } else if (errorRate > 30 || quotaRemaining < 20 || avgLatencyMs > 5000) {
      status = 'degraded';
    }

    const isHealthy = status === 'healthy';

    return {
      isHealthy,
      quotaRemaining,
      errorRate,
      avgLatencyMs: Math.round(avgLatencyMs),
      totalRequests,
      totalErrors,
      lastError: lastErrorLog?.error || null,
      lastErrorTime: lastErrorLog?.timestamp || null,
      status
    };
  }

  /**
   * Estimate quota remaining percentage
   */
  private estimateQuotaRemaining(provider: string, logs: RequestLog[]): number {
    const limit = (this.QUOTA_LIMITS as any)[provider] || 10000;
    
    // Count requests in last 24 hours
    const now = new Date();
    const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    
    const recentLogs = logs.filter(l => l.timestamp >= oneDayAgo);
    const usedToday = recentLogs.length;
    
    const remaining = Math.max(0, limit - usedToday);
    const percentage = (remaining / limit) * 100;
    
    return Math.round(percentage);
  }

  /**
   * Get all provider health statuses
   */
  getAllHealth(): Record<string, ProviderHealth> {
    const providers: AIProvider[] = ['groq', 'llm7', 'openai'];
    const health: Record<string, ProviderHealth> = {};
    
    providers.forEach(provider => {
      health[provider] = this.getHealth(provider);
    });
    
    return health;
  }

  /**
   * Check if alert needed (quota < 10%)
   */
  needsAlert(provider: string): boolean {
    const health = this.getHealth(provider);
    return health.quotaRemaining < 10;
  }

  /**
   * Get alerts
   */
  getAlerts(): Array<{ provider: string; message: string; severity: 'warning' | 'critical' }> {
    const alerts: Array<{ provider: string; message: string; severity: 'warning' | 'critical' }> = [];
    const providers: AIProvider[] = ['groq', 'llm7', 'openai'];
    
    providers.forEach(provider => {
      const health = this.getHealth(provider);
      
      if (health.quotaRemaining < 5) {
        alerts.push({
          provider,
          message: `Quota hampir habis: ${health.quotaRemaining}% tersisa`,
          severity: 'critical'
        });
      } else if (health.quotaRemaining < 20) {
        alerts.push({
          provider,
          message: `Quota menipis: ${health.quotaRemaining}% tersisa`,
          severity: 'warning'
        });
      }
      
      if (health.errorRate > 50) {
        alerts.push({
          provider,
          message: `Error rate tinggi: ${health.errorRate.toFixed(1)}%`,
          severity: 'critical'
        });
      } else if (health.errorRate > 20) {
        alerts.push({
          provider,
          message: `Error rate meningkat: ${health.errorRate.toFixed(1)}%`,
          severity: 'warning'
        });
      }
    });
    
    return alerts;
  }

  /**
   * Clear logs for provider
   */
  clearLogs(provider?: string) {
    if (provider) {
      this.logs.delete(provider);
    } else {
      this.logs.clear();
    }
    this.saveLogs();
  }

  /**
   * Get detailed logs
   */
  getLogs(provider: string, limit: number = 50): RequestLog[] {
    const providerLogs = this.logs.get(provider) || [];
    return providerLogs.slice(-limit);
  }

  /**
   * Export logs for debugging
   */
  exportLogs(): string {
    const data: any = {};
    this.logs.forEach((logs, provider) => {
      data[provider] = logs;
    });
    return JSON.stringify(data, null, 2);
  }

  /**
   * Save logs to localStorage
   */
  private saveLogs() {
    try {
      const data: any = {};
      this.logs.forEach((logs, provider) => {
        // Only save last 20 logs to avoid storage bloat
        data[provider] = logs.slice(-20);
      });
      localStorage.setItem(this.STORAGE_KEY, JSON.stringify(data));
    } catch (error) {
      console.warn('Failed to save quota logs:', error);
    }
  }

  /**
   * Load logs from localStorage
   */
  private loadLogs() {
    try {
      const stored = localStorage.getItem(this.STORAGE_KEY);
      if (stored) {
        const data = JSON.parse(stored);
        Object.keys(data).forEach(provider => {
          const logs = data[provider].map((l: any) => ({
            ...l,
            timestamp: new Date(l.timestamp)
          }));
          this.logs.set(provider, logs);
        });
      }
    } catch (error) {
      console.warn('Failed to load quota logs:', error);
    }
  }

  /**
   * Get statistics summary
   */
  getStatsSummary() {
    const providers: AIProvider[] = ['groq', 'llm7', 'openai'];
    const summary: any = {
      totalRequests: 0,
      totalErrors: 0,
      avgLatency: 0,
      providers: {}
    };

    let totalLatency = 0;
    let latencyCount = 0;

    providers.forEach(provider => {
      const health = this.getHealth(provider);
      summary.totalRequests += health.totalRequests;
      summary.totalErrors += health.totalErrors;
      
      if (health.totalRequests > 0) {
        totalLatency += health.avgLatencyMs * health.totalRequests;
        latencyCount += health.totalRequests;
      }

      summary.providers[provider] = {
        requests: health.totalRequests,
        errors: health.totalErrors,
        errorRate: health.errorRate,
        avgLatency: health.avgLatencyMs,
        quota: health.quotaRemaining,
        status: health.status
      };
    });

    summary.avgLatency = latencyCount > 0 ? Math.round(totalLatency / latencyCount) : 0;
    summary.globalErrorRate = summary.totalRequests > 0 
      ? Math.round((summary.totalErrors / summary.totalRequests) * 100) 
      : 0;

    return summary;
  }
}

// Singleton instance
export const quotaMonitor = new QuotaMonitor();