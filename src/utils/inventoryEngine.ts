export interface InventoryItem {
  id: string;
  nama: string;
  stok: number;
  satuan: string;
  kategori: string;
  minStok?: number;
}

export interface StockMovement {
  id: string;
  itemId: string;
  tanggal: string;
  tipe: 'masuk' | 'keluar';
  qty: number;
  keterangan?: string;
}

export interface InventoryPrediction {
  itemId: string;
  nama: string;
  stokSekarang: number;
  konsumsiHarian: number;
  prediksiHabis: number; // dalam hari
  rekomendasiRestock: number;
  status: 'aman' | 'perhatian' | 'kritis';
}

export interface InventoryAnalysis {
  predictions: InventoryPrediction[];
  barangMenupis: InventoryPrediction[];
  summary: string;
  rekomendasi: string[];
}

export class InventoryEngine {
  // Auto-complete kategori dan satuan berdasarkan nama barang
  static autoComplete(namaBarang: string): { kategori: string; satuan: string } {
    const nama = namaBarang.toLowerCase();

    // Rules untuk kategori dan satuan
    const rules = [
      // Bahan makanan
      { keywords: ['tepung', 'gula', 'garam', 'merica', 'bumbu'], kategori: 'Bahan Baku', satuan: 'kg' },
      { keywords: ['minyak', 'margarin', 'mentega'], kategori: 'Bahan Baku', satuan: 'liter' },
      { keywords: ['telur'], kategori: 'Bahan Baku', satuan: 'butir' },
      { keywords: ['susu', 'krim'], kategori: 'Bahan Baku', satuan: 'liter' },
      
      // Packaging
      { keywords: ['plastik', 'kemasan', 'box', 'dus', 'kardus'], kategori: 'Packaging', satuan: 'pcs' },
      { keywords: ['botol', 'cup', 'gelas'], kategori: 'Packaging', satuan: 'pcs' },
      
      // Produk jadi
      { keywords: ['kue', 'roti', 'cake'], kategori: 'Produk Jadi', satuan: 'pcs' },
      { keywords: ['minuman', 'jus'], kategori: 'Produk Jadi', satuan: 'botol' },
      
      // Alat
      { keywords: ['pisau', 'gunting', 'spatula', 'mixer'], kategori: 'Alat', satuan: 'pcs' },
    ];

    for (const rule of rules) {
      if (rule.keywords.some((keyword) => nama.includes(keyword))) {
        return { kategori: rule.kategori, satuan: rule.satuan };
      }
    }

    // Default
    return { kategori: 'Lainnya', satuan: 'pcs' };
  }

  // Prediksi stok habis menggunakan Moving Average
  static predictStock(
    items: InventoryItem[],
    movements: StockMovement[]
  ): InventoryAnalysis {
    const predictions: InventoryPrediction[] = [];

    for (const item of items) {
      const itemMovements = movements
        .filter((m) => m.itemId === item.id)
        .sort((a, b) => new Date(a.tanggal).getTime() - new Date(b.tanggal).getTime());

      // Hitung konsumsi harian
      const keluarMovements = itemMovements.filter((m) => m.tipe === 'keluar');

      let konsumsiHarian = 0;

      if (keluarMovements.length === 0) {
        konsumsiHarian = 0;
      } else if (keluarMovements.length < 7) {
        // Kurang dari 7 hari -> rata-rata sederhana
        const totalKeluar = keluarMovements.reduce((sum, m) => sum + m.qty, 0);
        const hariPertama = new Date(keluarMovements[0].tanggal);
        const hariTerakhir = new Date(keluarMovements[keluarMovements.length - 1].tanggal);
        const jumlahHari = Math.max(
          1,
          Math.ceil((hariTerakhir.getTime() - hariPertama.getTime()) / (1000 * 60 * 60 * 24)) + 1
        );
        konsumsiHarian = totalKeluar / jumlahHari;
      } else {
        // 7 hari atau lebih -> Moving Average 7 hari
        const last7 = keluarMovements.slice(-7);
        const totalKeluar = last7.reduce((sum, m) => sum + m.qty, 0);
        konsumsiHarian = totalKeluar / 7;
      }

      // Prediksi habis dalam berapa hari
      const prediksiHabis =
        konsumsiHarian > 0 ? Math.floor(item.stok / konsumsiHarian) : 999;

      // Rekomendasi restock (7 hari konsumsi)
      const rekomendasiRestock = Math.ceil(konsumsiHarian * 7);

      // Status
      let status: 'aman' | 'perhatian' | 'kritis' = 'aman';
      if (prediksiHabis <= 3) {
        status = 'kritis';
      } else if (prediksiHabis <= 7) {
        status = 'perhatian';
      }

      predictions.push({
        itemId: item.id,
        nama: item.nama,
        stokSekarang: item.stok,
        konsumsiHarian: parseFloat(konsumsiHarian.toFixed(2)),
        prediksiHabis,
        rekomendasiRestock,
        status,
      });
    }

    // Barang menipis
    const barangMenupis = predictions
      .filter((p) => p.status === 'kritis' || p.status === 'perhatian')
      .sort((a, b) => a.prediksiHabis - b.prediksiHabis);

    // Summary
    const totalItems = items.length;
    const kritis = predictions.filter((p) => p.status === 'kritis').length;
    const perhatian = predictions.filter((p) => p.status === 'perhatian').length;

    let summary = `Total ${totalItems} item. `;
    if (kritis > 0) {
      summary += `${kritis} item kritis, `;
    }
    if (perhatian > 0) {
      summary += `${perhatian} item perlu perhatian.`;
    }
    if (kritis === 0 && perhatian === 0) {
      summary += 'Semua stok aman.';
    }

    // Rekomendasi
    const rekomendasi: string[] = [];

    if (kritis > 0) {
      const namaKritis = predictions
        .filter((p) => p.status === 'kritis')
        .map((p) => p.nama)
        .slice(0, 3)
        .join(', ');
      rekomendasi.push(`Segera restock: ${namaKritis}`);
    }

    if (perhatian > 0) {
      rekomendasi.push('Siapkan rencana restock untuk barang yang menipis.');
    }

    rekomendasi.push('Catat keluar-masuk barang setiap hari untuk prediksi yang lebih akurat.');

    if (totalItems > 0) {
      const itemTanpaMovement = items.filter(
        (item) => !movements.some((m) => m.itemId === item.id)
      );
      if (itemTanpaMovement.length > 0) {
        rekomendasi.push(
          `${itemTanpaMovement.length} item belum punya riwayat keluar-masuk. Mulai catat pergerakan stok.`
        );
      }
    }

    return {
      predictions,
      barangMenupis,
      summary,
      rekomendasi: rekomendasi.slice(0, 3),
    };
  }
}
