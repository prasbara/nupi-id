import Groq from 'groq-sdk';
import OpenAI from 'openai';
import { AIOrchestrator } from './aiOrchestrator';
import { aiConfig } from './aiConfig';

// Get API keys from config
const GROQ_API_KEY = aiConfig.config.groq.apiKey;
const LLM7_API_KEY = aiConfig.config.llm7.apiKey;
const LLM7_BASE_URL = 'https://token.llm7.io/v1';
const OPENAI_API_KEY = aiConfig.config.openai.apiKey;

// UPDATED: Using latest available Groq models (December 2024)
const GROQ_MODEL = 'llama-3.3-70b-versatile';

// Groq fallback models in priority order
const GROQ_FALLBACK_MODELS = aiConfig.config.groq.models;

// LLM7.io models
const LLM7_MODELS = aiConfig.config.llm7.models;

// OpenAI models
const OPENAI_MODELS = aiConfig.config.openai.models;

export const groq = new Groq({
  apiKey: GROQ_API_KEY,
  dangerouslyAllowBrowser: true,
});

export const llm7 = new OpenAI({
  apiKey: LLM7_API_KEY,
  baseURL: LLM7_BASE_URL,
  dangerouslyAllowBrowser: true,
});

export const openai = new OpenAI({
  apiKey: OPENAI_API_KEY,
  dangerouslyAllowBrowser: true,
});

export async function queryFinanceAI(
  transactions: any[],
  question: string
): Promise<string> {
  try {
    console.log('💰 Finance AI Query via Orchestrator');
    
    // LIMIT DATA SIZE - Only send last 90 days or max 50 transactions
    const now = new Date();
    const ninetyDaysAgo = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
    
    let limitedTransactions = transactions
      .filter(t => new Date(t.tanggal) >= ninetyDaysAgo)
      .slice(-50);

    // AGGREGATE DATA SUMMARY
    const summary = {
      totalTransactions: transactions.length,
      periodStart: transactions[0]?.tanggal || 'N/A',
      periodEnd: transactions[transactions.length - 1]?.tanggal || 'N/A',
      totalIncome: transactions.filter(t => t.tipe === 'pemasukan').reduce((sum, t) => sum + t.nominal, 0),
      totalExpense: transactions.filter(t => t.tipe === 'pengeluaran').reduce((sum, t) => sum + t.nominal, 0),
      incomeCount: transactions.filter(t => t.tipe === 'pemasukan').length,
      expenseCount: transactions.filter(t => t.tipe === 'pengeluaran').length,
      topCategories: {} as Record<string, number>,
      recentTransactions: limitedTransactions.slice(-10)
    };

    transactions.forEach(t => {
      const cat = t.kategori || 'Lainnya';
      summary.topCategories[cat] = (summary.topCategories[cat] || 0) + t.nominal;
    });

    const prompt = `Kamu adalah AI Keuangan Nupi.id yang bekerja dengan data realtime dari sistem.

DATA KEUANGAN BISNIS:
• Total Transaksi: ${summary.totalTransactions}
• Periode: ${summary.periodStart} → ${summary.periodEnd}
• Total Pemasukan: Rp ${summary.totalIncome.toLocaleString('id-ID')}
• Total Pengeluaran: Rp ${summary.totalExpense.toLocaleString('id-ID')}
• Laba/Rugi Bersih: Rp ${(summary.totalIncome - summary.totalExpense).toLocaleString('id-ID')}

TOP 5 KATEGORI PENGELUARAN:
${Object.entries(summary.topCategories)
  .sort(([,a], [,b]) => b - a)
  .slice(0, 5)
  .map(([cat, total], idx) => `${idx + 1}. ${cat}: Rp ${total.toLocaleString('id-ID')}`)
  .join('\n')}

TRANSAKSI TERBARU:
${summary.recentTransactions.map(t => 
  `• ${t.tanggal} | ${t.tipe === 'pemasukan' ? 'Masuk' : 'Keluar'} | ${t.kategori || 'Lainnya'} | Rp ${t.nominal.toLocaleString('id-ID')}`
).join('\n')}

PERTANYAAN: ${question}

Berikan analisis keuangan profesional dengan insight dan rekomendasi actionable untuk UMKM.`;

    // Use orchestrator
    const response = await AIOrchestrator.process({
      module: 'finance',
      prompt,
      maxTokens: 1800,
      temperature: 0.4
    });

    console.log(`✅ Finance AI Response from ${response.source} (${response.metadata.latencyMs}ms)`);
    return response.result;

  } catch (error) {
    console.error('Finance AI Error:', error);
    return '⚠️ Terjadi kesalahan saat analisis AI. Silakan coba lagi atau gunakan analisis otomatis di dashboard.';
  }
}

export async function queryInventoryAI(
  items: any[],
  movements: any[],
  question: string
): Promise<string> {
  try {
    console.log('📦 Inventory AI Query via Orchestrator');
    
    // Aggregate inventory data
    const summary = {
      totalItems: items.length,
      totalStock: items.reduce((sum, item) => sum + item.quantity, 0),
      lowStockCount: items.filter(item => item.quantity <= 10).length,
      outOfStockCount: items.filter(item => item.quantity === 0).length,
      recentMovements: movements.slice(-10),
      topItems: items
        .sort((a, b) => b.quantity - a.quantity)
        .slice(0, 5)
        .map(item => `${item.name}: ${item.quantity} ${item.unit}`)
    };

    const prompt = `Kamu adalah AI Inventory Nupi.id untuk manajemen stok UMKM.

DATA INVENTORY:
• Total Items: ${summary.totalItems}
• Total Stock: ${summary.totalStock}
• Low Stock: ${summary.lowStockCount} items
• Out of Stock: ${summary.outOfStockCount} items

TOP 5 ITEMS BY STOCK:
${summary.topItems.map((item, idx) => `${idx + 1}. ${item}`).join('\n')}

RECENT MOVEMENTS:
${summary.recentMovements.map(m => 
  `• ${m.tanggal} | ${m.tipe} | ${m.itemName} | ${m.quantity} ${m.unit}`
).join('\n')}

PERTANYAAN: ${question}

Berikan analisis inventory dan rekomendasi untuk UMKM.`;

    const response = await AIOrchestrator.process({
      module: 'inventory',
      prompt,
      maxTokens: 1500,
      temperature: 0.4
    });

    console.log(`✅ Inventory AI Response from ${response.source} (${response.metadata.latencyMs}ms)`);
    return response.result;

  } catch (error) {
    console.error('Inventory AI Error:', error);
    return '⚠️ Terjadi kesalahan saat analisis AI. Silakan coba lagi.';
  }
}

export async function queryLegalitasAI(
  businessType: string,
  question: string
): Promise<string> {
  try {
    console.log('⚖️ Legalitas AI Query via Orchestrator');

    const prompt = `Kamu adalah AI Legal Expert Nupi.id untuk UMKM Indonesia.

JENIS BISNIS: ${businessType}

PERTANYAAN: ${question}

Berikan informasi lengkap tentang legalitas, izin, dan dokumen yang diperlukan untuk UMKM di Indonesia. 
Fokus pada: NIB, PIRT, Halal, BPOM, izin lainnya sesuai jenis bisnis.`;

    const response = await AIOrchestrator.process({
      module: 'legalitas',
      prompt,
      maxTokens: 1500,
      temperature: 0.3
    });

    console.log(`✅ Legalitas AI Response from ${response.source} (${response.metadata.latencyMs}ms)`);
    return response.result;

  } catch (error) {
    console.error('Legalitas AI Error:', error);
    return '⚠️ Terjadi kesalahan saat analisis AI. Silakan coba lagi.';
  }
}

export async function queryAssistantAI(
  message: string,
  context?: any
): Promise<string> {
  try {
    console.log('🤖 Assistant AI Query via Orchestrator');

    const prompt = `Kamu adalah UMKM Business Copilot Nupi.id.

USER MESSAGE: ${message}

${context ? `CONTEXT: ${JSON.stringify(context, null, 2)}` : ''}

Bantu user dengan informasi, saran, dan guidance untuk menjalankan UMKM mereka.`;

    const response = await AIOrchestrator.process({
      module: 'assistant',
      prompt,
      maxTokens: 1500,
      temperature: 0.6
    });

    console.log(`✅ Assistant AI Response from ${response.source} (${response.metadata.latencyMs}ms)`);
    return response.result;

  } catch (error) {
    console.error('Assistant AI Error:', error);
    return '⚠️ Terjadi kesalahan saat analisis AI. Silakan coba lagi.';
  }
}

export async function queryDocumentGeneratorAI(
  documentType: string,
  data: any
): Promise<string> {
  try {
    console.log('📄 Document Generator AI Query via Orchestrator');

    const prompt = `Kamu adalah AI Document Generator untuk UMKM Indonesia.

TIPE DOKUMEN: ${documentType}

DATA:
${JSON.stringify(data, null, 2)}

Generate dokumen ${documentType} yang profesional dan sesuai standar Indonesia.
Gunakan format formal dan bahasa Indonesia yang baik dan benar.`;

    const response = await AIOrchestrator.process({
      module: 'document',
      prompt,
      maxTokens: 2000,
      temperature: 0.3
    });

    console.log(`✅ Document Generator AI Response from ${response.source} (${response.metadata.latencyMs}ms)`);
    return response.result;

  } catch (error) {
    console.error('Document Generator AI Error:', error);
    return '⚠️ Terjadi kesalahan saat generate dokumen. Silakan coba lagi.';
  }
}

export async function queryTrendForecasterAI(
  salesData: any[],
  analysis: string
): Promise<string> {
  try {
    console.log('📈 Trend Forecaster AI Query via Orchestrator');

    const summary = {
      totalSales: salesData.length,
      period: `${salesData[0]?.tanggal || 'N/A'} - ${salesData[salesData.length - 1]?.tanggal || 'N/A'}`,
      topProducts: salesData
        .reduce((acc: any[], sale) => {
          const existing = acc.find(p => p.product === sale.product);
          if (existing) {
            existing.total += sale.amount;
          } else {
            acc.push({ product: sale.product, total: sale.amount });
          }
          return acc;
        }, [])
        .sort((a, b) => b.total - a.total)
        .slice(0, 5)
    };

    const prompt = `Kamu adalah AI Trend Forecaster untuk UMKM.

DATA PENJUALAN:
• Total: ${summary.totalSales} transaksi
• Periode: ${summary.period}

TOP 5 PRODUK:
${summary.topProducts.map((p, idx) => `${idx + 1}. ${p.product}: Rp ${p.total.toLocaleString('id-ID')}`).join('\n')}

ANALISIS STATISTICAL: ${analysis}

Berikan insight trend, prediksi 30 hari, dan rekomendasi strategi untuk UMKM.`;

    const response = await AIOrchestrator.process({
      module: 'trend',
      prompt,
      maxTokens: 1500,
      temperature: 0.4
    });

    console.log(`✅ Trend Forecaster AI Response from ${response.source} (${response.metadata.latencyMs}ms)`);
    return response.result;

  } catch (error) {
    console.error('Trend Forecaster AI Error:', error);
    return '⚠️ Terjadi kesalahan saat analisis trend. Silakan coba lagi.';
  }
}

export async function querySocialMediaAI(
  mode: string,
  data: any
): Promise<string> {
  try {
    console.log('📱 Social Media AI Query via Orchestrator');

    const prompt = `Kamu adalah AI Social Media Expert untuk UMKM Indonesia.

MODE: ${mode}

DATA:
${JSON.stringify(data, null, 2)}

Berikan konten social media yang engaging, profesional, dan sesuai dengan target audience UMKM.`;

    const response = await AIOrchestrator.process({
      module: 'socialmedia',
      prompt,
      maxTokens: 1500,
      temperature: 0.7
    });

    console.log(`✅ Social Media AI Response from ${response.source} (${response.metadata.latencyMs}ms)`);
    return response.result;

  } catch (error) {
    console.error('Social Media AI Error:', error);
    return '⚠️ Terjadi kesalahan saat generate konten. Silakan coba lagi.';
  }
}

export async function queryInventoryMateAI(
  dataType: string,
  content: string
): Promise<string> {
  try {
    console.log('🔍 InventoryMate AI Query via Orchestrator');
    
    // LIMIT INPUT SIZE - If Excel too large, truncate it
    const MAX_CONTENT_LENGTH = 10000; // ~10KB max
    let processContent = content;
    
    if (content.length > MAX_CONTENT_LENGTH) {
      console.warn(`⚠️ Content too large (${content.length} chars), truncating to ${MAX_CONTENT_LENGTH}`);
      
      // Count lines and take first N lines only
      const lines = content.split('\n');
      console.log(`📊 Total lines: ${lines.length}`);
      
      if (lines.length > 100) {
        // Take header + first 100 data rows
        processContent = lines.slice(0, 101).join('\n');
        console.log(`✂️ Truncated to first 100 rows`);
      } else {
        processContent = content.substring(0, MAX_CONTENT_LENGTH);
      }
    }

    const prompt = `Kamu adalah AI InventoryMate yang SANGAT AHLI dalam ekstraksi data inventory dari berbagai format.

DATA TYPE: ${dataType}

CONTENT:
${processContent}

INSTRUKSI EKSTRAKSI:
1. **PAHAMI FORMAT KOLOM** - Analisis header dan identifikasi kolom-kolom berikut:
   - Tanggal/Date/Tgl
   - Nama Produk/Nama Barang/Product/Item/Produk
   - SKU/Kode/Code/ID
   - Jumlah Masuk/Stock In/In/Masuk/Qty In
   - Jumlah Keluar/Stock Out/Out/Keluar/Qty Out
   - Sisa/Stock/Stok/Balance/Available/Quantity/Qty
   - Satuan/Unit/UOM
   - Harga/Price/Harga Satuan
   - Catatan/Notes/Keterangan/Description

2. **AUTO-DETECT TRANSAKSI** - Tentukan apakah ini:
   - "masuk" = jika ada kolom "Jumlah Masuk"/"Stock In" atau nota pembelian
   - "keluar" = jika ada kolom "Jumlah Keluar"/"Stock Out" atau invoice penjualan
   - Gunakan konteks jika tidak jelas (misal: "dari supplier" = masuk, "ke customer" = keluar)

3. **EKSTRAK DATA** - Per baris, ambil:
   - name: dari kolom Nama Produk/Product/Item (wajib)
   - quantity: dari Jumlah Masuk/Keluar/Sisa (prioritas: Masuk/Keluar > Sisa)
   - unit: dari kolom Satuan/Unit
   - sku: dari kolom SKU/Kode (opsional)
   - price: dari kolom Harga (opsional, dalam rupiah tanpa simbol)
   - date: dari kolom Tanggal (opsional, format YYYY-MM-DD)
   - notes: dari kolom Catatan (opsional)
   - confidence: 0.0-1.0 (seberapa yakin ekstraksi ini benar)

4. **NORMALISASI**:
   - Nama produk: Title Case, hapus spasi ganda
   - Unit: standarkan (kg, pcs, liter, karton, dus, box, dll)
   - Quantity: pastikan angka positif
   - Harga: hanya angka, tanpa "Rp" atau titik pemisah

5. **VALIDASI**:
   - Skip baris kosong/header/total
   - Skip jika tidak ada nama produk
   - Minimal confidence 0.3

RESPONSE FORMAT (JSON strict):
{
  "transaction_type": "masuk" | "keluar",
  "items": [
    {
      "name": "Nama Produk",
      "quantity": 100,
      "unit": "kg",
      "sku": "SKU123",
      "price": 50000,
      "date": "2024-12-06",
      "notes": "Catatan opsional",
      "confidence": 0.95
    }
  ],
  "notes": "Berhasil ekstrak 10 items dari Excel format 'Tanggal | Nama | SKU | Masuk | Keluar | Sisa'"
}

PENTING:
- Return HANYA valid JSON, TIDAK ADA text tambahan di luar JSON
- Jangan wrap dengan markdown code blocks seperti \`\`\`json
- Langsung mulai dengan { dan akhiri dengan }
- Jika tidak ada data valid, return: {"transaction_type": "masuk", "items": [], "notes": "Tidak ada data valid terdeteksi"}`;

    const response = await AIOrchestrator.process({
      module: 'inventorymate',
      prompt,
      maxTokens: 2500,
      temperature: 0.1
    });

    console.log(`✅ InventoryMate AI Response from ${response.source} (${response.metadata.latencyMs}ms)`);
    console.log('📝 Raw AI Response:', response.result.substring(0, 500));
    
    // Parse and validate JSON response
    try {
      // STRIP MARKDOWN CODE BLOCKS if present
      let jsonString = response.result.trim();
      
      // Remove ```json ... ``` or ``` ... ``` wrapping
      if (jsonString.startsWith('```')) {
        // Find first newline (end of opening ```)
        const firstNewline = jsonString.indexOf('\n');
        // Find last ``` 
        const lastCodeBlock = jsonString.lastIndexOf('```');
        
        if (firstNewline !== -1 && lastCodeBlock > firstNewline) {
          jsonString = jsonString.substring(firstNewline + 1, lastCodeBlock).trim();
          console.log('🔧 Stripped markdown code block wrapper');
        }
      }
      
      // DETECT TRUNCATED JSON - Check if last char is } or ]
      const lastChar = jsonString[jsonString.length - 1];
      if (lastChar !== '}' && lastChar !== ']') {
        console.error('⚠️ JSON appears truncated (doesn\'t end with } or ])');
        console.error('Last 100 chars:', jsonString.slice(-100));
        
        // Try to salvage partial data by finding last complete item
        const itemsMatch = jsonString.match(/"items":\s*\[(.*)/s);
        if (itemsMatch) {
          // Find last complete item (ends with })
          const itemsSection = itemsMatch[1];
          const lastCompleteItem = itemsSection.lastIndexOf('},');
          
          if (lastCompleteItem !== -1) {
            // Reconstruct JSON with valid items only
            const salvaged = itemsSection.substring(0, lastCompleteItem + 1);
            jsonString = `{"transaction_type":"masuk","items":[${salvaged}],"notes":"⚠️ Data terpotong, berhasil salvage ${salvaged.split('},{').length} items"}`;
            console.log('🔧 Salvaged partial JSON data');
          } else {
            throw new Error('Cannot salvage truncated JSON');
          }
        } else {
          throw new Error('JSON truncated and cannot be salvaged');
        }
      }
      
      // Parse cleaned JSON
      const parsed = JSON.parse(jsonString);
      
      if (!parsed.transaction_type || !Array.isArray(parsed.items)) {
        console.error('❌ Invalid response structure:', parsed);
        return JSON.stringify({
          transaction_type: 'masuk',
          items: [],
          notes: 'Format response AI tidak valid'
        });
      }
      
      // Return stringified clean JSON
      return JSON.stringify(parsed);
      
    } catch (parseError) {
      console.error('❌ JSON parse error:', parseError);
      console.error('Response was:', response.result.substring(0, 1000));
      return JSON.stringify({
        transaction_type: 'masuk',
        items: [],
        notes: 'Gagal memparse response AI. Coba upload file dengan data lebih sedikit (max 50 baris).'
      });
    }

  } catch (error) {
    console.error('InventoryMate AI Error:', error);
    return JSON.stringify({
      transaction_type: 'masuk',
      items: [],
      notes: '⚠️ Terjadi kesalahan saat ekstraksi data. Silakan coba lagi.'
    });
  }
}

// Legacy exports for backward compatibility
export interface AIResponse {
  content: string;
  mode: 'finance' | 'inventory' | 'legalitas' | 'chat';
  model?: string;
}