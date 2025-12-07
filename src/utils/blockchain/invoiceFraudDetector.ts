/**
 * INVOICE ANTI-FRAUD DETECTION SYSTEM
 * AI-powered invoice verification and fraud detection
 */

import { AIOrchestrator } from '../aiOrchestrator';
import { blockchainLedger } from './blockchainLedger';

export interface InvoiceData {
  id: string;
  invoiceNumber: string;
  supplierName: string;
  date: Date;
  totalAmount: number;
  items: InvoiceItem[];
  fileUrl?: string;
  uploadedBy: string;
}

export interface InvoiceItem {
  name: string;
  quantity: number;
  unitPrice: number;
  total: number;
}

export interface FraudAnalysis {
  invoiceId: string;
  invoiceNumber: string;
  fraudScore: number; // 0-100 (higher = more suspicious)
  riskLevel: 'low' | 'medium' | 'high' | 'critical';
  flags: FraudFlag[];
  aiAnalysis: string;
  recommendation: string;
  blockchainHash: string;
  timestamp: Date;
  isVerified: boolean;
}

export interface FraudFlag {
  type: 'duplicate' | 'price_anomaly' | 'calculation_error' | 'suspicious_pattern' | 'missing_data';
  severity: 'low' | 'medium' | 'high';
  description: string;
  detail: string;
}

export class InvoiceFraudDetector {
  private historicalInvoices: InvoiceData[] = [];

  constructor() {
    this.loadHistoricalData();
  }

  /**
   * Analyze invoice for fraud indicators
   */
  async analyzeInvoice(invoice: InvoiceData): Promise<FraudAnalysis> {
    console.log(`🔍 Analyzing invoice: ${invoice.invoiceNumber}`);

    const flags: FraudFlag[] = [];
    let fraudScore = 0;

    // Check 1: Duplicate invoice number
    const duplicateCheck = this.checkDuplicate(invoice);
    if (duplicateCheck) {
      flags.push(duplicateCheck);
      fraudScore += 40;
    }

    // Check 2: Price anomalies
    const priceAnomalies = this.checkPriceAnomalies(invoice);
    flags.push(...priceAnomalies);
    fraudScore += priceAnomalies.length * 15;

    // Check 3: Calculation errors
    const calculationErrors = this.checkCalculations(invoice);
    flags.push(...calculationErrors);
    fraudScore += calculationErrors.length * 20;

    // Check 4: Suspicious patterns
    const suspiciousPatterns = this.checkSuspiciousPatterns(invoice);
    flags.push(...suspiciousPatterns);
    fraudScore += suspiciousPatterns.length * 10;

    // Check 5: Missing critical data
    const missingData = this.checkMissingData(invoice);
    flags.push(...missingData);
    fraudScore += missingData.length * 5;

    // Cap score at 100
    fraudScore = Math.min(fraudScore, 100);

    // Determine risk level
    let riskLevel: 'low' | 'medium' | 'high' | 'critical';
    if (fraudScore >= 80) riskLevel = 'critical';
    else if (fraudScore >= 60) riskLevel = 'high';
    else if (fraudScore >= 30) riskLevel = 'medium';
    else riskLevel = 'low';

    // Get AI analysis
    const aiAnalysis = await this.getAIAnalysis(invoice, flags, fraudScore);

    // Generate recommendation
    const recommendation = this.generateRecommendation(riskLevel, flags);

    // Log to blockchain (immutable record)
    const blockchainEntry = blockchainLedger.addEntry(
      'invoice_upload',
      {
        invoiceNumber: invoice.invoiceNumber,
        supplierName: invoice.supplierName,
        totalAmount: invoice.totalAmount,
        fraudScore,
        riskLevel,
        flagCount: flags.length,
        uploadedBy: invoice.uploadedBy
      },
      invoice.uploadedBy
    );

    const analysis: FraudAnalysis = {
      invoiceId: invoice.id,
      invoiceNumber: invoice.invoiceNumber,
      fraudScore,
      riskLevel,
      flags,
      aiAnalysis,
      recommendation,
      blockchainHash: blockchainEntry.hash,
      timestamp: new Date(),
      isVerified: fraudScore < 30
    };

    // Store for historical analysis
    this.historicalInvoices.push(invoice);
    this.saveHistoricalData();

    return analysis;
  }

  /**
   * Check for duplicate invoice
   */
  private checkDuplicate(invoice: InvoiceData): FraudFlag | null {
    const duplicate = this.historicalInvoices.find(
      h => h.invoiceNumber === invoice.invoiceNumber && h.supplierName === invoice.supplierName
    );

    if (duplicate) {
      return {
        type: 'duplicate',
        severity: 'high',
        description: 'Invoice number duplikat',
        detail: `Invoice ${invoice.invoiceNumber} sudah pernah diupload sebelumnya pada ${duplicate.date.toLocaleDateString('id-ID')}`
      };
    }

    return null;
  }

  /**
   * Check for price anomalies
   */
  private checkPriceAnomalies(invoice: InvoiceData): FraudFlag[] {
    const flags: FraudFlag[] = [];

    // Get historical prices for same items
    invoice.items.forEach(item => {
      const historicalPrices = this.getHistoricalPrices(item.name, invoice.supplierName);
      
      if (historicalPrices.length >= 3) {
        const avgPrice = historicalPrices.reduce((sum, p) => sum + p, 0) / historicalPrices.length;
        const deviation = Math.abs((item.unitPrice - avgPrice) / avgPrice) * 100;

        if (deviation > 50) {
          flags.push({
            type: 'price_anomaly',
            severity: 'high',
            description: `Harga ${item.name} tidak normal`,
            detail: `Harga Rp ${item.unitPrice.toLocaleString('id-ID')} berbeda ${deviation.toFixed(1)}% dari rata-rata historis (Rp ${avgPrice.toLocaleString('id-ID')})`
          });
        } else if (deviation > 25) {
          flags.push({
            type: 'price_anomaly',
            severity: 'medium',
            description: `Harga ${item.name} fluktuatif`,
            detail: `Harga naik ${deviation.toFixed(1)}% dari biasanya`
          });
        }
      }
    });

    return flags;
  }

  /**
   * Check calculation errors
   */
  private checkCalculations(invoice: InvoiceData): FraudFlag[] {
    const flags: FraudFlag[] = [];

    // Check item calculations
    invoice.items.forEach(item => {
      const calculatedTotal = item.quantity * item.unitPrice;
      const difference = Math.abs(calculatedTotal - item.total);

      if (difference > 0.01) { // Allow small floating point errors
        flags.push({
          type: 'calculation_error',
          severity: 'high',
          description: `Kesalahan perhitungan ${item.name}`,
          detail: `Total seharusnya Rp ${calculatedTotal.toLocaleString('id-ID')}, tertulis Rp ${item.total.toLocaleString('id-ID')}`
        });
      }
    });

    // Check total
    const calculatedTotal = invoice.items.reduce((sum, item) => sum + item.total, 0);
    const difference = Math.abs(calculatedTotal - invoice.totalAmount);

    if (difference > 0.01) {
      flags.push({
        type: 'calculation_error',
        severity: 'high',
        description: 'Kesalahan total invoice',
        detail: `Total seharusnya Rp ${calculatedTotal.toLocaleString('id-ID')}, tertulis Rp ${invoice.totalAmount.toLocaleString('id-ID')}`
      });
    }

    return flags;
  }

  /**
   * Check suspicious patterns
   */
  private checkSuspiciousPatterns(invoice: InvoiceData): FraudFlag[] {
    const flags: FraudFlag[] = [];

    // Check for round numbers (might be estimated/fake)
    const hasRoundNumbers = invoice.items.every(item => 
      item.unitPrice % 1000 === 0 && item.quantity % 10 === 0
    );

    if (hasRoundNumbers && invoice.items.length > 3) {
      flags.push({
        type: 'suspicious_pattern',
        severity: 'low',
        description: 'Semua angka bulat',
        detail: 'Semua harga dan qty adalah angka bulat, mungkin estimasi'
      });
    }

    // Check for unusually high quantities
    invoice.items.forEach(item => {
      const historicalQty = this.getHistoricalQuantities(item.name, invoice.supplierName);
      
      if (historicalQty.length > 0) {
        const maxHistorical = Math.max(...historicalQty);
        
        if (item.quantity > maxHistorical * 3) {
          flags.push({
            type: 'suspicious_pattern',
            severity: 'medium',
            description: `Quantity ${item.name} tidak wajar`,
            detail: `Quantity ${item.quantity} jauh lebih tinggi dari biasanya (max: ${maxHistorical})`
          });
        }
      }
    });

    return flags;
  }

  /**
   * Check for missing data
   */
  private checkMissingData(invoice: InvoiceData): FraudFlag[] {
    const flags: FraudFlag[] = [];

    if (!invoice.invoiceNumber || invoice.invoiceNumber.trim() === '') {
      flags.push({
        type: 'missing_data',
        severity: 'high',
        description: 'Nomor invoice kosong',
        detail: 'Invoice harus memiliki nomor untuk tracking'
      });
    }

    if (!invoice.supplierName || invoice.supplierName.trim() === '') {
      flags.push({
        type: 'missing_data',
        severity: 'high',
        description: 'Nama supplier kosong',
        detail: 'Supplier harus teridentifikasi'
      });
    }

    if (invoice.items.length === 0) {
      flags.push({
        type: 'missing_data',
        severity: 'high',
        description: 'Tidak ada item',
        detail: 'Invoice harus memiliki minimal 1 item'
      });
    }

    return flags;
  }

  /**
   * Get AI analysis
   */
  private async getAIAnalysis(
    invoice: InvoiceData,
    flags: FraudFlag[],
    fraudScore: number
  ): Promise<string> {
    try {
      const prompt = `Analisis invoice UMKM:

INVOICE: ${invoice.invoiceNumber}
SUPPLIER: ${invoice.supplierName}
TOTAL: Rp ${invoice.totalAmount.toLocaleString('id-ID')}
FRAUD SCORE: ${fraudScore}/100
JUMLAH FLAG: ${flags.length}

FLAGS:
${flags.map(f => `- ${f.description}: ${f.detail}`).join('\n')}

Berikan analisis singkat (2-3 kalimat) tentang tingkat risiko invoice ini.`;

      const response = await AIOrchestrator.process({
        module: 'assistant',
        prompt,
        maxTokens: 200,
        temperature: 0.3
      });

      return response.result;
    } catch (error) {
      console.error('AI analysis failed:', error);
      return this.getFallbackAnalysis(fraudScore, flags.length);
    }
  }

  /**
   * Fallback analysis
   */
  private getFallbackAnalysis(fraudScore: number, flagCount: number): string {
    if (fraudScore >= 80) {
      return `Invoice ini memiliki ${flagCount} indikator kecurangan. CRITICAL RISK - jangan proses tanpa verifikasi manual menyeluruh.`;
    } else if (fraudScore >= 60) {
      return `Invoice memiliki ${flagCount} issue yang perlu dicek. HIGH RISK - verifikasi dengan supplier sebelum proses.`;
    } else if (fraudScore >= 30) {
      return `Ada ${flagCount} hal yang perlu diperhatikan. MEDIUM RISK - lakukan pengecekan standar.`;
    } else {
      return `Invoice terlihat valid dengan ${flagCount} catatan minor. LOW RISK - dapat diproses.`;
    }
  }

  /**
   * Generate recommendation
   */
  private generateRecommendation(riskLevel: string, flags: FraudFlag[]): string {
    if (riskLevel === 'critical') {
      return '🚫 JANGAN PROSES - Lakukan investigasi menyeluruh dan verifikasi langsung dengan supplier';
    } else if (riskLevel === 'high') {
      return '⚠️ TUNDA - Hubungi supplier untuk konfirmasi dan klarifikasi sebelum pembayaran';
    } else if (riskLevel === 'medium') {
      return '📋 CEK - Lakukan verifikasi standar dan dokumentasi lengkap sebelum proses';
    } else {
      return '✅ PROSES - Invoice dapat diproses dengan monitoring normal';
    }
  }

  /**
   * Get historical prices
   */
  private getHistoricalPrices(itemName: string, supplier: string): number[] {
    return this.historicalInvoices
      .filter(inv => inv.supplierName === supplier)
      .flatMap(inv => inv.items)
      .filter(item => item.name.toLowerCase() === itemName.toLowerCase())
      .map(item => item.unitPrice);
  }

  /**
   * Get historical quantities
   */
  private getHistoricalQuantities(itemName: string, supplier: string): number[] {
    return this.historicalInvoices
      .filter(inv => inv.supplierName === supplier)
      .flatMap(inv => inv.items)
      .filter(item => item.name.toLowerCase() === itemName.toLowerCase())
      .map(item => item.quantity);
  }

  /**
   * Save historical data
   */
  private saveHistoricalData() {
    try {
      const data = this.historicalInvoices.slice(-100); // Keep last 100
      localStorage.setItem('nupi_invoice_history', JSON.stringify(data));
    } catch (error) {
      console.error('Failed to save invoice history:', error);
    }
  }

  /**
   * Load historical data
   */
  private loadHistoricalData() {
    try {
      const stored = localStorage.getItem('nupi_invoice_history');
      if (stored) {
        this.historicalInvoices = JSON.parse(stored).map((inv: any) => ({
          ...inv,
          date: new Date(inv.date)
        }));
      }
    } catch (error) {
      console.error('Failed to load invoice history:', error);
    }
  }
}

// Singleton instance
export const invoiceFraudDetector = new InvoiceFraudDetector();
