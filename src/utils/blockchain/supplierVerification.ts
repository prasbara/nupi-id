/**
 * SUPPLIER VERIFICATION & SCORING SYSTEM
 * AI-powered supplier reputation analysis
 */

import { AIOrchestrator } from '../aiOrchestrator';
import { blockchainLedger } from './blockchainLedger';

export interface SupplierData {
  id: string;
  name: string;
  category: string;
  firstTransactionDate: Date;
  totalTransactions: number;
  totalAmount: number;
  transactions: SupplierTransaction[];
}

export interface SupplierTransaction {
  date: Date;
  amount: number;
  items: string[];
  deliveryStatus: 'ontime' | 'late' | 'very_late';
  qualityRating: number; // 1-5
  priceConsistency: number; // 1-5
}

export interface SupplierScore {
  supplierId: string;
  supplierName: string;
  overallScore: number; // 0-100
  breakdown: {
    deliveryReliability: number; // 0-100
    priceConsistency: number; // 0-100
    transactionHistory: number; // 0-100
    qualityScore: number; // 0-100
  };
  riskLevel: 'low' | 'medium' | 'high';
  trustBadge: 'verified' | 'trusted' | 'new' | 'warning';
  aiInsights: string;
  lastUpdated: Date;
}

export class SupplierVerification {
  /**
   * Calculate supplier verification score
   */
  async calculateScore(supplier: SupplierData): Promise<SupplierScore> {
    console.log(`🔍 Calculating supplier score for: ${supplier.name}`);

    // Calculate individual metrics
    const deliveryReliability = this.calculateDeliveryScore(supplier.transactions);
    const priceConsistency = this.calculatePriceConsistency(supplier.transactions);
    const transactionHistory = this.calculateHistoryScore(supplier);
    const qualityScore = this.calculateQualityScore(supplier.transactions);

    // Overall score (weighted average)
    const overallScore = Math.round(
      (deliveryReliability * 0.35) +
      (priceConsistency * 0.25) +
      (transactionHistory * 0.2) +
      (qualityScore * 0.2)
    );

    // Determine risk level
    let riskLevel: 'low' | 'medium' | 'high';
    if (overallScore >= 75) riskLevel = 'low';
    else if (overallScore >= 50) riskLevel = 'medium';
    else riskLevel = 'high';

    // Determine trust badge
    let trustBadge: 'verified' | 'trusted' | 'new' | 'warning';
    if (overallScore >= 85 && supplier.totalTransactions >= 10) trustBadge = 'verified';
    else if (overallScore >= 70 && supplier.totalTransactions >= 5) trustBadge = 'trusted';
    else if (supplier.totalTransactions < 3) trustBadge = 'new';
    else trustBadge = 'warning';

    // Get AI insights
    const aiInsights = await this.getAIInsights(supplier, overallScore);

    const score: SupplierScore = {
      supplierId: supplier.id,
      supplierName: supplier.name,
      overallScore,
      breakdown: {
        deliveryReliability,
        priceConsistency,
        transactionHistory,
        qualityScore
      },
      riskLevel,
      trustBadge,
      aiInsights,
      lastUpdated: new Date()
    };

    // Log to blockchain
    blockchainLedger.addEntry(
      'audit_log',
      {
        action: 'supplier_verification',
        supplierId: supplier.id,
        supplierName: supplier.name,
        score: overallScore,
        trustBadge
      },
      'system'
    );

    return score;
  }

  /**
   * Calculate delivery reliability score
   */
  private calculateDeliveryScore(transactions: SupplierTransaction[]): number {
    if (transactions.length === 0) return 0;

    const ontimeCount = transactions.filter(t => t.deliveryStatus === 'ontime').length;
    const lateCount = transactions.filter(t => t.deliveryStatus === 'late').length;
    const veryLateCount = transactions.filter(t => t.deliveryStatus === 'very_late').length;

    // Scoring: ontime = 100%, late = 50%, very_late = 0%
    const score = ((ontimeCount * 100) + (lateCount * 50)) / transactions.length;
    
    return Math.round(score);
  }

  /**
   * Calculate price consistency score
   */
  private calculatePriceConsistency(transactions: SupplierTransaction[]): number {
    if (transactions.length === 0) return 0;

    const avgConsistency = transactions.reduce((sum, t) => sum + t.priceConsistency, 0) / transactions.length;
    
    // Convert 1-5 scale to 0-100
    return Math.round((avgConsistency / 5) * 100);
  }

  /**
   * Calculate transaction history score
   */
  private calculateHistoryScore(supplier: SupplierData): number {
    // Score based on:
    // - Number of transactions
    // - Time since first transaction
    // - Transaction frequency
    
    const transactionScore = Math.min(supplier.totalTransactions * 5, 50); // Max 50 points
    
    const daysSinceFirst = Math.floor((Date.now() - supplier.firstTransactionDate.getTime()) / (1000 * 60 * 60 * 24));
    const historyScore = Math.min(daysSinceFirst / 3, 30); // Max 30 points (100 days = 30 points)
    
    const avgTransactionsPerMonth = (supplier.totalTransactions / (daysSinceFirst / 30)) || 0;
    const frequencyScore = Math.min(avgTransactionsPerMonth * 5, 20); // Max 20 points
    
    return Math.round(transactionScore + historyScore + frequencyScore);
  }

  /**
   * Calculate quality score
   */
  private calculateQualityScore(transactions: SupplierTransaction[]): number {
    if (transactions.length === 0) return 0;

    const avgQuality = transactions.reduce((sum, t) => sum + t.qualityRating, 0) / transactions.length;
    
    // Convert 1-5 scale to 0-100
    return Math.round((avgQuality / 5) * 100);
  }

  /**
   * Get AI insights about supplier
   */
  private async getAIInsights(supplier: SupplierData, score: number): Promise<string> {
    try {
      const prompt = `Analisis supplier UMKM:

SUPPLIER: ${supplier.name}
KATEGORI: ${supplier.category}
TOTAL TRANSAKSI: ${supplier.totalTransactions}
NILAI TRANSAKSI: Rp ${supplier.totalAmount.toLocaleString('id-ID')}
SKOR VERIFIKASI: ${score}/100

Berikan insight singkat (2-3 kalimat) tentang reputasi supplier ini dan rekomendasi untuk UMKM.`;

      const response = await AIOrchestrator.process({
        module: 'assistant',
        prompt,
        maxTokens: 200,
        temperature: 0.3
      });

      return response.result;
    } catch (error) {
      console.error('AI insights failed:', error);
      return this.getFallbackInsight(score);
    }
  }

  /**
   * Fallback insight (when AI fails)
   */
  private getFallbackInsight(score: number): string {
    if (score >= 85) {
      return 'Supplier sangat terpercaya dengan track record excellent. Cocok untuk partnership jangka panjang.';
    } else if (score >= 70) {
      return 'Supplier terpercaya dengan performa konsisten. Pantau terus untuk maintain kualitas.';
    } else if (score >= 50) {
      return 'Supplier cukup baik namun ada beberapa issue. Monitor delivery dan harga secara berkala.';
    } else {
      return 'Supplier perlu evaluasi lebih lanjut. Consider mencari alternatif atau negosiasi perbaikan.';
    }
  }

  /**
   * Compare multiple suppliers
   */
  async compareSuppliers(suppliers: SupplierData[]): Promise<SupplierScore[]> {
    const scores = await Promise.all(
      suppliers.map(supplier => this.calculateScore(supplier))
    );

    // Sort by overall score (descending)
    return scores.sort((a, b) => b.overallScore - a.overallScore);
  }

  /**
   * Get supplier recommendations
   */
  getRecommendations(score: SupplierScore): string[] {
    const recommendations: string[] = [];

    if (score.breakdown.deliveryReliability < 70) {
      recommendations.push('⚠️ Tingkatkan komunikasi tentang jadwal pengiriman');
      recommendations.push('📅 Set ekspektasi delivery yang jelas di kontrak');
    }

    if (score.breakdown.priceConsistency < 70) {
      recommendations.push('💰 Monitor fluktuasi harga secara berkala');
      recommendations.push('📊 Compare dengan supplier lain untuk harga yang sama');
    }

    if (score.breakdown.qualityScore < 70) {
      recommendations.push('🔍 Lakukan quality check setiap pengiriman');
      recommendations.push('📋 Dokumentasikan issue dan diskusikan dengan supplier');
    }

    if (score.overallScore >= 85) {
      recommendations.push('✅ Pertimbangkan partnership jangka panjang');
      recommendations.push('🤝 Tawarkan kolaborasi untuk mutual benefit');
    }

    return recommendations;
  }
}

// Singleton instance
export const supplierVerification = new SupplierVerification();
