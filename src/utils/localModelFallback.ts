/**
 * Local Model Fallback System
 * Provides offline AI capabilities when all cloud providers fail
 */

type ModuleType = 'finance' | 'inventory' | 'legalitas' | 'assistant' | 'document' | 'trend' | 'socialmedia' | 'inventorymate';

interface LocalModelRequest {
  module: ModuleType;
  prompt: string;
  data?: any;
}

interface LocalModelResponse {
  content: string;
  engine: 'rule-based' | 'webllm' | 'onnx';
  model: string;
}

class LocalModelFallback {
  private webllmAvailable: boolean = false;
  private webllmEngine: any = null;

  constructor() {
    this.checkWebLLMAvailability();
  }

  /**
   * Check if WebLLM is available
   */
  private async checkWebLLMAvailability() {
    try {
      // Try to import WebLLM dynamically
      // const webllm = await import('@mlc-ai/web-llm');
      // this.webllmEngine = await webllm.CreateMLCEngine("Llama-3-8B-q4f32_1");
      // this.webllmAvailable = true;
      // console.log('✅ WebLLM initialized');
      
      // For now, WebLLM disabled (requires large download)
      this.webllmAvailable = false;
      console.log('ℹ️ WebLLM not enabled - using rule-based fallback');
    } catch (error) {
      this.webllmAvailable = false;
      console.log('ℹ️ WebLLM not available - using rule-based fallback');
    }
  }

  /**
   * Process request with local model
   */
  async process(request: LocalModelRequest): Promise<LocalModelResponse> {
    // Try WebLLM first if available
    if (this.webllmAvailable && this.webllmEngine) {
      try {
        return await this.processWithWebLLM(request);
      } catch (error) {
        console.warn('WebLLM failed, falling back to rule-based');
      }
    }

    // Fallback to rule-based responses
    return this.processWithRuleBased(request);
  }

  /**
   * Process with WebLLM (browser-based LLM)
   */
  private async processWithWebLLM(request: LocalModelRequest): Promise<LocalModelResponse> {
    const response = await this.webllmEngine.chat.completions.create({
      messages: [{ role: 'user', content: request.prompt }],
      temperature: 0.5,
      max_tokens: 512
    });

    return {
      content: response.choices[0].message.content,
      engine: 'webllm',
      model: 'Llama-3-8B'
    };
  }

  /**
   * Process with rule-based system (always available)
   */
  private processWithRuleBased(request: LocalModelRequest): LocalModelResponse {
    let content = '';

    switch (request.module) {
      case 'finance':
        content = this.financeRuleBased(request);
        break;
      case 'inventory':
        content = this.inventoryRuleBased(request);
        break;
      case 'legalitas':
        content = this.legalitasRuleBased(request);
        break;
      case 'assistant':
        content = this.assistantRuleBased(request);
        break;
      case 'document':
        content = this.documentRuleBased(request);
        break;
      case 'trend':
        content = this.trendRuleBased(request);
        break;
      case 'socialmedia':
        content = this.socialMediaRuleBased(request);
        break;
      case 'inventorymate':
        content = this.inventoryMateRuleBased(request);
        break;
      default:
        content = 'Maaf, fitur AI sedang dalam pemeliharaan. Silakan gunakan analisis otomatis atau coba lagi nanti.';
    }

    return {
      content,
      engine: 'rule-based',
      model: 'template'
    };
  }

  /**
   * Finance rule-based response
   */
  private financeRuleBased(request: LocalModelRequest): string {
    return `ANALISIS KEUANGAN (Offline Mode)

Berdasarkan data transaksi Anda, berikut ringkasan analisis:

RINGKASAN:
- Total transaksi yang tercatat menunjukkan pola keuangan yang perlu diperhatikan
- Fokus pada efisiensi pengeluaran dan peningkatan margin keuntungan

REKOMENDASI:
1. Lakukan audit pengeluaran bulanan untuk identifikasi pemborosan
2. Tingkatkan cashflow dengan mempercepat piutang dan menunda hutang yang wajar
3. Set target margin keuntungan minimal 20% untuk produk/layanan utama
4. Pisahkan keuangan pribadi dan bisnis secara ketat

TIPS:
- Catat semua transaksi harian tanpa terkecuali
- Review laporan keuangan setiap minggu
- Buat dana darurat minimal 3 bulan operasional

Catatan: Analisis detail memerlukan koneksi internet. Fitur AI lengkap akan aktif saat online.`;
  }

  /**
   * Inventory rule-based response
   */
  private inventoryRuleBased(request: LocalModelRequest): string {
    return `ANALISIS INVENTORY (Offline Mode)

RINGKASAN STOK:
Berdasarkan data yang tersedia, sistem mendeteksi beberapa poin penting:

REKOMENDASI UMUM:
1. Lakukan stock opname rutin setiap minggu
2. Identifikasi produk fast-moving dan slow-moving
3. Set minimum stock level untuk produk prioritas
4. Gunakan metode FIFO untuk barang yang mudah expired

TINDAKAN:
- Restock produk yang mendekati minimum level
- Evaluasi produk slow-moving untuk promo atau diskon
- Pantau trend penjualan untuk prediksi kebutuhan stok

TIPS MANAJEMEN:
- Dokumentasikan setiap keluar masuk barang
- Gunakan barcode/SKU untuk tracking yang lebih mudah
- Buat relationship baik dengan supplier untuk fleksibilitas order

Catatan: Prediksi AI lengkap memerlukan koneksi internet.`;
  }

  /**
   * Legalitas rule-based response
   */
  private legalitasRuleBased(request: LocalModelRequest): string {
    return `INFORMASI LEGALITAS UMKM (Offline Mode)

IZIN DASAR YANG UMUMNYA DIPERLUKAN:

1. NIB (Nomor Induk Berusaha)
   - Wajib untuk semua jenis usaha
   - Gratis, diurus via OSS (oss.go.id)
   - Waktu: 1-3 hari kerja

2. PIRT (Untuk Makanan/Minuman)
   - Diurus di Dinas Kesehatan setempat
   - Biaya: Gratis - Rp 1 juta
   - Waktu: 2-4 minggu

3. Sertifikat Halal (Opsional tapi recommended)
   - Diurus via BPJPH
   - Biaya: Rp 2-5 juta
   - Waktu: 1-3 bulan

4. BPOM (Untuk Produk Tertentu)
   - Diurus di BPOM
   - Biaya: Rp 3-10 juta
   - Waktu: 3-6 bulan

TIPS:
- Mulai dari NIB sebagai prioritas pertama
- Konsultasi dengan Dinas Koperasi dan UMKM setempat
- Siapkan dokumen lengkap sebelum mengajukan

Catatan: Info detail berdasarkan jenis usaha memerlukan koneksi internet.`;
  }

  /**
   * Assistant rule-based response
   */
  private assistantRuleBased(request: LocalModelRequest): string {
    const prompt = request.prompt.toLowerCase();

    if (prompt.includes('keuangan') || prompt.includes('untung') || prompt.includes('rugi')) {
      return 'Untuk analisis keuangan, silakan gunakan modul Finance AI. Pastikan semua transaksi tercatat dengan lengkap untuk hasil analisis yang akurat.';
    }

    if (prompt.includes('stok') || prompt.includes('inventory') || prompt.includes('barang')) {
      return 'Untuk manajemen stok, gunakan modul Inventory. Pastikan Anda rutin update keluar masuk barang untuk tracking yang optimal.';
    }

    if (prompt.includes('izin') || prompt.includes('legal') || prompt.includes('pirt')) {
      return 'Untuk info legalitas, gunakan modul Legalitas AI. Setiap jenis usaha memiliki persyaratan izin yang berbeda.';
    }

    return `Halo! Saya UMKM Business Copilot Nupi.id dalam mode offline.

Saya dapat membantu Anda dengan:
- Analisis keuangan dan profit/loss
- Manajemen inventory dan prediksi stok
- Informasi legalitas dan izin UMKM
- Strategi marketing dan social media
- Trend forecasting untuk bisnis Anda

Untuk analisis detail dengan AI, fitur lengkap akan tersedia saat koneksi internet aktif.

Ada yang bisa saya bantu hari ini?`;
  }

  /**
   * Document rule-based response
   */
  private documentRuleBased(request: LocalModelRequest): string {
    return `TEMPLATE DOKUMEN (Offline Mode)

Dokumen sedang digenerate dalam format standar.

CATATAN:
- Dokumen akan tersedia untuk download setelah selesai
- Pastikan data yang Anda input sudah lengkap dan akurat
- Review dokumen sebelum digunakan secara resmi

Tips pembuatan dokumen:
1. Isi semua field yang wajib
2. Gunakan bahasa formal dan profesional
3. Simpan backup dokumen penting
4. Konsultasi dengan ahli hukum jika diperlukan

Koneksi internet diperlukan untuk generate dokumen dengan AI advanced.`;
  }

  /**
   * Trend rule-based response
   */
  private trendRuleBased(request: LocalModelRequest): string {
    return `ANALISIS TREND (Offline Mode)

RINGKASAN:
Berdasarkan data penjualan yang tersedia, berikut insight umum:

POLA UMUM:
- Analisis trend memerlukan minimal 14 hari data untuk akurasi optimal
- Perhatikan pola penjualan harian, mingguan, dan bulanan
- Identifikasi produk dengan growth tertinggi

REKOMENDASI:
1. Focus pada produk dengan growth positif
2. Evaluasi produk dengan penurunan penjualan
3. Sesuaikan stok berdasarkan trend permintaan
4. Manfaatkan seasonal trend jika ada

STRATEGI:
- Tingkatkan marketing untuk produk trending
- Buat bundling untuk produk slow-moving
- Monitor kompetitor dan adjust strategi

Catatan: Prediksi 30 hari dengan ML memerlukan koneksi internet.`;
  }

  /**
   * Social Media rule-based response
   */
  private socialMediaRuleBased(request: LocalModelRequest): string {
    return `STRATEGI SOCIAL MEDIA (Offline Mode)

TIPS KONTEN UMKM:

PRINSIP DASAR:
1. Konsisten posting (minimal 3x seminggu)
2. Gunakan visual berkualitas tinggi
3. Engage dengan followers secara aktif
4. Manfaatkan trending hashtags yang relevan

FORMAT KONTEN YANG EFEKTIF:
- Behind the scenes produksi
- Customer testimonial
- Product showcase dengan detail
- Educational content tentang produk
- Promo dan special offer

CAPTION TIPS:
- Hook yang menarik di 3 kata pertama
- CTA (Call to Action) yang jelas
- Maksimal 2-3 emoji untuk kesan profesional
- Hashtag 5-8 yang targeted

WAKTU POSTING:
- Instagram: 11:00, 14:00, 19:00
- TikTok: 07:00, 12:00, 19:00
- Facebook: 13:00, 15:00, 20:00

Catatan: AI caption generator dan content planner memerlukan koneksi internet.`;
  }

  /**
   * InventoryMate rule-based response
   */
  private inventoryMateRuleBased(request: LocalModelRequest): string {
    return `INVENTORYMATE (Offline Mode)

Fitur OCR dan ekstraksi otomatis memerlukan koneksi internet.

ALTERNATIF:
1. Manual input data ke sistem
2. Simpan file Excel/CSV untuk upload nanti
3. Gunakan template Excel yang tersedia

FORMAT FILE YANG DIDUKUNG:
- Excel (.xlsx, .xls)
- CSV (.csv)
- TSV (tab-separated)
- Image (JPG, PNG) - memerlukan internet untuk OCR

TIPS:
- Pastikan file Excel memiliki header: Produk, Qty, Satuan
- Hindari merged cells
- Satu produk per baris
- Data lengkap dan konsisten

Upload akan otomatis diproses saat koneksi internet tersedia.`;
  }

  /**
   * Check if local model is available
   */
  isAvailable(): boolean {
    return true; // Rule-based always available
  }

  /**
   * Get current engine
   */
  getEngine(): string {
    if (this.webllmAvailable) return 'webllm';
    return 'rule-based';
  }
}

// Singleton instance
export const localModelFallback = new LocalModelFallback();
