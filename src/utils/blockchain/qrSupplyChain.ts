/**
 * QR SUPPLY CHAIN TRUST SYSTEM
 * Smart QR codes for product tracking and verification
 */

import { blockchainLedger } from './blockchainLedger';

export interface ProductQRData {
  qrId: string;
  productId: string;
  productName: string;
  category: string;
  batchNumber: string;
  manufacturingDate: Date;
  expiryDate?: Date;
  supplier: {
    id: string;
    name: string;
    verificationScore?: number;
  };
  journey: SupplyChainEvent[];
  certificates: Certificate[];
  blockchainHash: string;
  generatedAt: Date;
  generatedBy: string;
}

export interface SupplyChainEvent {
  timestamp: Date;
  eventType: 'manufactured' | 'received' | 'inspected' | 'stored' | 'sold' | 'returned';
  location: string;
  performedBy: string;
  notes?: string;
  blockchainHash: string;
}

export interface Certificate {
  type: 'halal' | 'bpom' | 'pirt' | 'organic' | 'quality' | 'other';
  number: string;
  issuer: string;
  issueDate: Date;
  expiryDate?: Date;
  verified: boolean;
}

export class QRSupplyChain {
  /**
   * Generate Smart QR Code
   */
  generateQR(
    productId: string,
    productName: string,
    category: string,
    batchNumber: string,
    manufacturingDate: Date,
    supplier: { id: string; name: string; verificationScore?: number },
    userId: string,
    userName: string,
    expiryDate?: Date
  ): ProductQRData {
    
    const qrId = `QR${Date.now()}${Math.random().toString(36).substr(2, 6).toUpperCase()}`;

    // Log to blockchain
    const blockchainEntry = blockchainLedger.addEntry(
      'qr_generated',
      {
        qrId,
        productId,
        productName,
        batchNumber,
        supplier: supplier.name,
        generatedBy: userName
      },
      userId
    );

    const qrData: ProductQRData = {
      qrId,
      productId,
      productName,
      category,
      batchNumber,
      manufacturingDate,
      expiryDate,
      supplier,
      journey: [
        {
          timestamp: new Date(),
          eventType: 'received',
          location: 'Warehouse',
          performedBy: userName,
          notes: 'Product received from supplier',
          blockchainHash: blockchainEntry.hash
        }
      ],
      certificates: [],
      blockchainHash: blockchainEntry.hash,
      generatedAt: new Date(),
      generatedBy: userName
    };

    this.saveQRData(qrData);

    console.log(`📱 QR Code generated: ${qrId} for ${productName}`);

    return qrData;
  }

  /**
   * Add supply chain event
   */
  addEvent(
    qrId: string,
    eventType: SupplyChainEvent['eventType'],
    location: string,
    performedBy: string,
    userId: string,
    notes?: string
  ): SupplyChainEvent {
    
    const qrData = this.getQRData(qrId);
    if (!qrData) {
      throw new Error(`QR Code ${qrId} not found`);
    }

    // Log to blockchain
    const blockchainEntry = blockchainLedger.addEntry(
      'audit_log',
      {
        action: 'supply_chain_event',
        qrId,
        productName: qrData.productName,
        eventType,
        location,
        performedBy
      },
      userId
    );

    const event: SupplyChainEvent = {
      timestamp: new Date(),
      eventType,
      location,
      performedBy,
      notes,
      blockchainHash: blockchainEntry.hash
    };

    qrData.journey.push(event);
    this.saveQRData(qrData);

    return event;
  }

  /**
   * Add certificate to product
   */
  addCertificate(
    qrId: string,
    certificate: Certificate,
    userId: string
  ): ProductQRData {
    
    const qrData = this.getQRData(qrId);
    if (!qrData) {
      throw new Error(`QR Code ${qrId} not found`);
    }

    // Log to blockchain
    blockchainLedger.addEntry(
      'audit_log',
      {
        action: 'certificate_added',
        qrId,
        productName: qrData.productName,
        certificateType: certificate.type,
        certificateNumber: certificate.number
      },
      userId
    );

    qrData.certificates.push(certificate);
    this.saveQRData(qrData);

    return qrData;
  }

  /**
   * Scan QR Code (retrieve data)
   */
  scanQR(qrId: string): ProductQRData | null {
    const qrData = this.getQRData(qrId);
    
    if (qrData) {
      console.log(`📱 QR Scanned: ${qrId}`);
      
      // Log scan event to blockchain
      blockchainLedger.addEntry(
        'audit_log',
        {
          action: 'qr_scanned',
          qrId,
          productName: qrData.productName
        },
        'public'
      );
    }

    return qrData;
  }

  /**
   * Verify product authenticity
   */
  verifyProduct(qrId: string): {
    isAuthentic: boolean;
    confidence: number;
    checks: Array<{ check: string; passed: boolean; detail: string }>;
  } {
    
    const qrData = this.getQRData(qrId);
    
    if (!qrData) {
      return {
        isAuthentic: false,
        confidence: 0,
        checks: [
          {
            check: 'QR Code Exists',
            passed: false,
            detail: 'QR Code not found in system'
          }
        ]
      };
    }

    const checks = [];
    let passedCount = 0;

    // Check 1: Blockchain verification
    const blockchainCheck = blockchainLedger.getBlockByHash(qrData.blockchainHash);
    const blockchainPassed = !!blockchainCheck;
    checks.push({
      check: 'Blockchain Verified',
      passed: blockchainPassed,
      detail: blockchainPassed ? 'Product registered in immutable ledger' : 'Blockchain entry not found'
    });
    if (blockchainPassed) passedCount++;

    // Check 2: Expiry date
    const now = new Date();
    const expiryPassed = !qrData.expiryDate || qrData.expiryDate > now;
    checks.push({
      check: 'Not Expired',
      passed: expiryPassed,
      detail: expiryPassed ? 'Product within validity period' : `Expired on ${qrData.expiryDate?.toLocaleDateString('id-ID')}`
    });
    if (expiryPassed) passedCount++;

    // Check 3: Supply chain complete
    const hasReceived = qrData.journey.some(e => e.eventType === 'received');
    checks.push({
      check: 'Supply Chain Tracked',
      passed: hasReceived,
      detail: hasReceived ? `${qrData.journey.length} events tracked` : 'No supply chain events'
    });
    if (hasReceived) passedCount++;

    // Check 4: Supplier verification (if available)
    const supplierScore = qrData.supplier.verificationScore || 0;
    const supplierPassed = supplierScore > 50 || supplierScore === 0; // Pass if no score
    checks.push({
      check: 'Supplier Verified',
      passed: supplierPassed,
      detail: supplierScore > 0 
        ? `Supplier score: ${supplierScore}/100` 
        : 'No supplier verification available'
    });
    if (supplierPassed) passedCount++;

    // Check 5: Has certificates (bonus)
    const hasCerts = qrData.certificates.length > 0;
    checks.push({
      check: 'Certificates Available',
      passed: hasCerts,
      detail: hasCerts 
        ? `${qrData.certificates.length} certificate(s) on file` 
        : 'No certificates uploaded'
    });
    if (hasCerts) passedCount++;

    const confidence = (passedCount / checks.length) * 100;
    const isAuthentic = confidence >= 60;

    return {
      isAuthentic,
      confidence: Math.round(confidence),
      checks
    };
  }

  /**
   * Get QR analytics
   */
  getQRAnalytics(qrId: string) {
    const qrData = this.getQRData(qrId);
    
    if (!qrData) return null;

    const now = new Date();
    const ageInDays = Math.floor((now.getTime() - qrData.manufacturingDate.getTime()) / (1000 * 60 * 60 * 24));
    const daysUntilExpiry = qrData.expiryDate 
      ? Math.floor((qrData.expiryDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))
      : null;

    return {
      productAge: ageInDays,
      daysUntilExpiry,
      eventCount: qrData.journey.length,
      certificateCount: qrData.certificates.length,
      lastEvent: qrData.journey[qrData.journey.length - 1],
      supplierScore: qrData.supplier.verificationScore || 0,
      isExpiringSoon: daysUntilExpiry !== null && daysUntilExpiry < 30,
      isExpired: daysUntilExpiry !== null && daysUntilExpiry < 0
    };
  }

  /**
   * Generate QR Code URL for display
   */
  generateQRCodeURL(qrId: string): string {
    // Use QR code generation API (e.g., qrcode.js or API)
    const baseURL = 'https://api.qrserver.com/v1/create-qr-code/';
    const data = `https://nupi.id/verify/${qrId}`;
    const size = '300x300';
    
    return `${baseURL}?size=${size}&data=${encodeURIComponent(data)}`;
  }

  /**
   * Get all QR codes
   */
  getAllQRCodes(): ProductQRData[] {
    try {
      const stored = localStorage.getItem('nupi_qr_codes');
      if (stored) {
        return JSON.parse(stored).map((qr: any) => ({
          ...qr,
          manufacturingDate: new Date(qr.manufacturingDate),
          expiryDate: qr.expiryDate ? new Date(qr.expiryDate) : undefined,
          generatedAt: new Date(qr.generatedAt),
          journey: qr.journey.map((e: any) => ({
            ...e,
            timestamp: new Date(e.timestamp)
          })),
          certificates: qr.certificates.map((c: any) => ({
            ...c,
            issueDate: new Date(c.issueDate),
            expiryDate: c.expiryDate ? new Date(c.expiryDate) : undefined
          }))
        }));
      }
    } catch (error) {
      console.error('Failed to load QR codes:', error);
    }
    return [];
  }

  /**
   * Get QR data by ID
   */
  private getQRData(qrId: string): ProductQRData | null {
    const allQRs = this.getAllQRCodes();
    return allQRs.find(qr => qr.qrId === qrId) || null;
  }

  /**
   * Save QR data
   */
  private saveQRData(qrData: ProductQRData) {
    try {
      const allQRs = this.getAllQRCodes();
      const index = allQRs.findIndex(qr => qr.qrId === qrData.qrId);
      
      if (index >= 0) {
        allQRs[index] = qrData;
      } else {
        allQRs.push(qrData);
      }

      localStorage.setItem('nupi_qr_codes', JSON.stringify(allQRs));
    } catch (error) {
      console.error('Failed to save QR data:', error);
    }
  }

  /**
   * Delete QR code
   */
  deleteQR(qrId: string, userId: string) {
    const allQRs = this.getAllQRCodes();
    const filtered = allQRs.filter(qr => qr.qrId !== qrId);
    
    localStorage.setItem('nupi_qr_codes', JSON.stringify(filtered));

    blockchainLedger.addEntry(
      'audit_log',
      {
        action: 'qr_deleted',
        qrId
      },
      userId
    );
  }
}

// Singleton instance
export const qrSupplyChain = new QRSupplyChain();
