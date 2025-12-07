/**
 * Email Service for Nupi.id - PRODUCTION READY & SECURE
 * Handles all email sending operations using Resend API
 * 
 * Features:
 * - Email Verification
 * - Stock Alert Notifications
 * - Email Templates with HTML formatting
 * - Production-ready logging
 * - Error handling & retry logic
 * - Input sanitization
 */

import { logger } from "./logger.ts";
import { sanitizeString, sanitizeEmail } from "./security.ts";

// Resend API configuration
const RESEND_API_KEY = Deno.env.get('RESEND_API_KEY');
const RESEND_API_URL = 'https://api.resend.com/emails';
const FROM_EMAIL = Deno.env.get('FROM_EMAIL') || 'Nupi.id <noreply@nupi.id>'; // Change to your verified domain
const APP_URL = Deno.env.get('APP_URL') || 'http://localhost:5173';

/**
 * Interface for email sending response
 */
interface EmailResponse {
  success: boolean;
  messageId?: string;
  error?: string;
}

/**
 * Interface for verification email data
 */
interface VerificationEmailData {
  to: string;
  name: string;
  token: string;
}

/**
 * Interface for stock alert email data
 */
interface StockAlertEmailData {
  to: string;
  businessName: string;
  items: Array<{
    name: string;
    kategori: string;
    stock_current: number;
    stock_minimum: number;
  }>;
}

/**
 * Send email with retry logic
 */
async function sendEmailWithRetry(
  payload: any,
  maxRetries: number = 2
): Promise<EmailResponse> {
  let lastError: any = null;

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      const response = await fetch(RESEND_API_URL, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${RESEND_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(10000), // 10 second timeout
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || `HTTP ${response.status}`);
      }

      logger.info('Email sent successfully', {
        to: payload.to,
        subject: payload.subject,
        messageId: result.id,
        attempt,
      });

      return {
        success: true,
        messageId: result.id,
      };

    } catch (error: any) {
      lastError = error;
      logger.warn(`Email send attempt ${attempt} failed`, {
        error: error.message,
        to: payload.to,
      });

      // Don't retry on client errors (4xx)
      if (error.message?.includes('400') || error.message?.includes('401')) {
        break;
      }

      // Wait before retry (exponential backoff)
      if (attempt < maxRetries) {
        await new Promise(resolve => setTimeout(resolve, 1000 * attempt));
      }
    }
  }

  logger.error('Email sending failed after retries', lastError);
  return {
    success: false,
    error: lastError?.message || 'Failed to send email',
  };
}

/**
 * Send email verification link
 */
export async function sendVerificationEmail(data: VerificationEmailData): Promise<EmailResponse> {
  try {
    // Check configuration
    if (!RESEND_API_KEY) {
      logger.error('Email service not configured - RESEND_API_KEY missing');
      return {
        success: false,
        error: 'Email service not configured',
      };
    }

    // Sanitize inputs
    const sanitizedEmail = sanitizeEmail(data.to);
    const sanitizedName = sanitizeString(data.name);
    const sanitizedToken = sanitizeString(data.token);

    // Validate
    if (!sanitizedEmail || !sanitizedName || !sanitizedToken) {
      return {
        success: false,
        error: 'Invalid email data',
      };
    }

    const verificationLink = `${APP_URL}/verify?token=${sanitizedToken}`;
    
    const htmlContent = getVerificationEmailTemplate({
      name: sanitizedName,
      verificationLink,
    });

    const payload = {
      from: FROM_EMAIL,
      to: sanitizedEmail,
      subject: '🚀 Verifikasi Email Anda - Nupi.id',
      html: htmlContent,
    };

    return await sendEmailWithRetry(payload);

  } catch (error: any) {
    logger.error('Error in sendVerificationEmail', error);
    return {
      success: false,
      error: 'Failed to send verification email',
    };
  }
}

/**
 * Send stock alert email
 */
export async function sendStockAlertEmail(data: StockAlertEmailData): Promise<EmailResponse> {
  try {
    // Check configuration
    if (!RESEND_API_KEY) {
      logger.error('Email service not configured - RESEND_API_KEY missing');
      return {
        success: false,
        error: 'Email service not configured',
      };
    }

    // Sanitize inputs
    const sanitizedEmail = sanitizeEmail(data.to);
    const sanitizedBusinessName = sanitizeString(data.businessName);
    
    // Sanitize items array
    const sanitizedItems = data.items.map(item => ({
      name: sanitizeString(item.name),
      kategori: sanitizeString(item.kategori),
      stock_current: Math.max(0, parseInt(String(item.stock_current)) || 0),
      stock_minimum: Math.max(0, parseInt(String(item.stock_minimum)) || 0),
    }));

    // Validate
    if (!sanitizedEmail || !sanitizedBusinessName || sanitizedItems.length === 0) {
      return {
        success: false,
        error: 'Invalid stock alert data',
      };
    }

    const htmlContent = getStockAlertEmailTemplate({
      businessName: sanitizedBusinessName,
      items: sanitizedItems,
    });

    const itemCount = sanitizedItems.length;
    const subject = itemCount === 1 
      ? `⚠️ Stok "${sanitizedItems[0].name}" Menipis - Nupi.id`
      : `⚠️ ${itemCount} Produk Stok Menipis - Nupi.id`;

    const payload = {
      from: FROM_EMAIL,
      to: sanitizedEmail,
      subject: subject,
      html: htmlContent,
    };

    return await sendEmailWithRetry(payload);

  } catch (error: any) {
    logger.error('Error in sendStockAlertEmail', error);
    return {
      success: false,
      error: 'Failed to send stock alert email',
    };
  }
}

/**
 * Verification Email HTML Template
 */
function getVerificationEmailTemplate(data: { name: string; verificationLink: string }): string {
  // Escape HTML to prevent XSS
  const escapedName = data.name.replace(/[<>"']/g, (char) => {
    const escapeMap: Record<string, string> = {
      '<': '<',
      '>': '>',
      '"': '&quot;',
      "'": '&#39;',
    };
    return escapeMap[char] || char;
  });

  return `
<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Verifikasi Email - Nupi.id</title>
</head>
<body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; background-color: #f3f4f6;">
  <div style="max-width: 600px; margin: 0 auto; padding: 20px;">
    <!-- Header -->
    <div style="background: linear-gradient(135deg, #2563eb 0%, #4f46e5 100%); padding: 40px 20px; text-align: center; border-radius: 12px 12px 0 0;">
      <h1 style="color: white; margin: 0; font-size: 28px; font-weight: 600;">
        🚀 Nupi.id
      </h1>
      <p style="color: rgba(255,255,255,0.9); margin: 10px 0 0 0; font-size: 14px;">
        UMKM Business Copilot AI
      </p>
    </div>
    
    <!-- Content -->
    <div style="background: white; padding: 40px 30px; border-radius: 0 0 12px 12px; box-shadow: 0 4px 6px rgba(0,0,0,0.1);">
      <h2 style="color: #1f2937; margin: 0 0 20px 0; font-size: 24px; font-weight: 600;">
        Verifikasi Email Anda
      </h2>
      
      <p style="color: #4b5563; line-height: 1.6; margin: 0 0 20px 0; font-size: 16px;">
        Halo <strong>${escapedName}</strong>,
      </p>
      
      <p style="color: #4b5563; line-height: 1.6; margin: 0 0 20px 0; font-size: 16px;">
        Terima kasih telah mendaftar di <strong>Nupi.id</strong>! 
        Untuk mengaktifkan akun Anda, silakan verifikasi email dengan mengklik tombol di bawah ini:
      </p>
      
      <!-- CTA Button -->
      <div style="text-align: center; margin: 30px 0;">
        <a href="${data.verificationLink}" 
           style="display: inline-block; background: linear-gradient(135deg, #2563eb 0%, #4f46e5 100%); color: white; padding: 14px 40px; text-decoration: none; border-radius: 8px; font-weight: 600; font-size: 16px;">
          Verifikasi Email
        </a>
      </div>
      
      <p style="color: #6b7280; font-size: 14px; line-height: 1.6; margin: 20px 0;">
        Atau copy paste link berikut ke browser Anda:
      </p>
      
      <div style="background: #f9fafb; padding: 12px; border-radius: 6px; word-break: break-all; font-size: 13px; color: #4b5563; margin: 0 0 20px 0; border: 1px solid #e5e7eb;">
        ${data.verificationLink}
      </div>
      
      <div style="background: #fef3c7; border-left: 4px solid #f59e0b; padding: 12px 16px; margin: 20px 0; border-radius: 4px;">
        <p style="color: #92400e; margin: 0; font-size: 14px; line-height: 1.5;">
          ⏰ <strong>Penting:</strong> Link verifikasi ini berlaku selama <strong>24 jam</strong>. 
          Setelah itu, Anda perlu meminta link verifikasi baru.
        </p>
      </div>
      
      <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 30px 0;">
      
      <p style="color: #6b7280; font-size: 13px; line-height: 1.6; margin: 0;">
        Jika Anda tidak mendaftar di Nupi.id, abaikan email ini.
      </p>
      
      <p style="color: #6b7280; font-size: 13px; line-height: 1.6; margin: 10px 0 0 0;">
        Butuh bantuan? Email kami di <a href="mailto:support@nupi.id" style="color: #2563eb; text-decoration: none;">support@nupi.id</a>
      </p>
    </div>
    
    <!-- Footer -->
    <div style="text-align: center; padding: 20px; color: #9ca3af; font-size: 12px;">
      <p style="margin: 0;">
        © 2025 Nupi.id - Platform AI untuk UMKM Indonesia
      </p>
    </div>
  </div>
</body>
</html>
  `.trim();
}

/**
 * Stock Alert Email HTML Template
 */
function getStockAlertEmailTemplate(data: { 
  businessName: string; 
  items: Array<{ name: string; kategori: string; stock_current: number; stock_minimum: number }> 
}): string {
  const inventoryLink = `${APP_URL}/dashboard/inventory`;
  
  // Escape HTML for safety
  const escapedBusinessName = data.businessName.replace(/[<>"']/g, (char) => {
    const escapeMap: Record<string, string> = {
      '<': '<',
      '>': '>',
      '"': '&quot;',
      "'": '&#39;',
    };
    return escapeMap[char] || char;
  });
  
  // Generate table rows for each item (with escaping)
  const itemsHtml = data.items.map(item => {
    const escapedName = item.name.replace(/[<>"']/g, c => `&#${c.charCodeAt(0)};`);
    const escapedKategori = item.kategori.replace(/[<>"']/g, c => `&#${c.charCodeAt(0)};`);
    
    return `
    <tr style="border-bottom: 1px solid #f3f4f6;">
      <td style="padding: 12px; color: #1f2937; font-size: 14px;">
        <strong>${escapedName}</strong><br>
        <span style="color: #6b7280; font-size: 12px;">${escapedKategori}</span>
      </td>
      <td style="padding: 12px; text-align: center; color: #dc2626; font-size: 16px; font-weight: 600;">
        ${item.stock_current}
      </td>
      <td style="padding: 12px; text-align: center; color: #6b7280; font-size: 14px;">
        ${item.stock_minimum}
      </td>
      <td style="padding: 12px; text-align: center;">
        <span style="background: #fee2e2; color: #991b1b; padding: 4px 12px; border-radius: 12px; font-size: 12px; font-weight: 600;">
          MENIPIS
        </span>
      </td>
    </tr>
  `;
  }).join('');

  return `
<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Pengingat Stok Menipis - Nupi.id</title>
</head>
<body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; background-color: #f3f4f6;">
  <div style="max-width: 600px; margin: 0 auto; padding: 20px;">
    <!-- Header -->
    <div style="background: linear-gradient(135deg, #dc2626 0%, #ea580c 100%); padding: 40px 20px; text-align: center; border-radius: 12px 12px 0 0;">
      <h1 style="color: white; margin: 0; font-size: 28px; font-weight: 600;">
        ⚠️ Stok Menipis!
      </h1>
      <p style="color: rgba(255,255,255,0.9); margin: 10px 0 0 0; font-size: 14px;">
        Nupi.id - Inventory Alert
      </p>
    </div>
    
    <!-- Content -->
    <div style="background: white; padding: 40px 30px; border-radius: 0 0 12px 12px; box-shadow: 0 4px 6px rgba(0,0,0,0.1);">
      <h2 style="color: #1f2937; margin: 0 0 20px 0; font-size: 24px; font-weight: 600;">
        Halo ${escapedBusinessName},
      </h2>
      
      <p style="color: #4b5563; line-height: 1.6; margin: 0 0 20px 0; font-size: 16px;">
        Sistem kami mendeteksi <strong>${data.items.length} produk</strong> yang stoknya sudah menipis dan perlu segera diisi ulang:
      </p>
      
      <!-- Stock Items Table -->
      <table style="width: 100%; border-collapse: collapse; margin: 20px 0;">
        <thead>
          <tr style="background: #f9fafb; border-bottom: 2px solid #e5e7eb;">
            <th style="padding: 12px; text-align: left; color: #6b7280; font-size: 13px; font-weight: 600;">
              Nama Produk
            </th>
            <th style="padding: 12px; text-align: center; color: #6b7280; font-size: 13px; font-weight: 600;">
              Stok Sekarang
            </th>
            <th style="padding: 12px; text-align: center; color: #6b7280; font-size: 13px; font-weight: 600;">
              Stok Minimum
            </th>
            <th style="padding: 12px; text-align: center; color: #6b7280; font-size: 13px; font-weight: 600;">
              Status
            </th>
          </tr>
        </thead>
        <tbody>
          ${itemsHtml}
        </tbody>
      </table>
      
      <!-- Recommendations -->
      <div style="background: #eff6ff; border-left: 4px solid #2563eb; padding: 16px; margin: 30px 0; border-radius: 4px;">
        <h3 style="color: #1e40af; margin: 0 0 12px 0; font-size: 16px; font-weight: 600;">
          💡 Rekomendasi Tindakan:
        </h3>
        <ul style="color: #1e40af; margin: 0; padding-left: 20px; line-height: 1.8;">
          <li>Segera lakukan pemesanan ulang untuk produk yang menipis</li>
          <li>Periksa supplier dan waktu pengiriman</li>
          <li>Pertimbangkan untuk meningkatkan stok minimum jika sering kehabisan</li>
          <li>Update stok di sistem setelah barang datang</li>
        </ul>
      </div>
      
      <!-- CTA Button -->
      <div style="text-align: center; margin: 30px 0;">
        <a href="${inventoryLink}" 
           style="display: inline-block; background: linear-gradient(135deg, #2563eb 0%, #4f46e5 100%); color: white; padding: 14px 40px; text-decoration: none; border-radius: 8px; font-weight: 600; font-size: 16px;">
          Kelola Inventory
        </a>
      </div>
      
      <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 30px 0;">
      
      <p style="color: #6b7280; font-size: 13px; line-height: 1.6; margin: 0;">
        Email ini dikirim secara otomatis oleh sistem Nupi.id untuk membantu Anda mengelola inventory dengan lebih baik.
      </p>
      
      <p style="color: #6b7280; font-size: 13px; line-height: 1.6; margin: 10px 0 0 0;">
        Butuh bantuan? Email kami di <a href="mailto:support@nupi.id" style="color: #2563eb; text-decoration: none;">support@nupi.id</a>
      </p>
    </div>
    
    <!-- Footer -->
    <div style="text-align: center; padding: 20px; color: #9ca3af; font-size: 12px;">
      <p style="margin: 0;">
        © 2025 Nupi.id - Platform AI untuk UMKM Indonesia
      </p>
      <p style="margin: 5px 0 0 0;">
        Anda menerima email ini karena mengaktifkan notifikasi stok di akun Anda
      </p>
    </div>
  </div>
</body>
</html>
  `.trim();
}

/**
 * Test email service configuration
 */
export function isEmailServiceConfigured(): boolean {
  return !!RESEND_API_KEY;
}

/**
 * Get email service status
 */
export function getEmailServiceStatus(): { configured: boolean; provider: string; from?: string } {
  return {
    configured: isEmailServiceConfigured(),
    provider: 'Resend',
    from: FROM_EMAIL,
  };
}
