export interface Transaction {
  tanggal: string;
  kategori: string;
  tipe: 'pemasukan' | 'pengeluaran';
  nominal: number;
  keterangan?: string;
}

export interface FinanceAnalysis {
  totalPemasukan: number;
  totalPengeluaran: number;
  saldo: number;
  summary: string;
  insights: string[];
  rekomendasi: string[];
  anomali: string[];
}

export class FinanceEngine {
  static analyze(transactions: Transaction[]): FinanceAnalysis {
    if (!transactions || transactions.length === 0) {
      return {
        totalPemasukan: 0,
        totalPengeluaran: 0,
        saldo: 0,
        summary: 'Belum ada data transaksi.',
        insights: ['Mulai catat transaksi harian Anda untuk mendapatkan analisis keuangan.'],
        rekomendasi: ['Input minimal 7 hari transaksi untuk analisis yang lebih akurat.'],
        anomali: [],
      };
    }

    // Hitung total
    const totalPemasukan = transactions
      .filter((t) => t.tipe === 'pemasukan')
      .reduce((sum, t) => sum + t.nominal, 0);

    const totalPengeluaran = transactions
      .filter((t) => t.tipe === 'pengeluaran')
      .reduce((sum, t) => sum + t.nominal, 0);

    const saldo = totalPemasukan - totalPengeluaran;

    // Analisis per kategori
    const pengeluaranPerKategori = transactions
      .filter((t) => t.tipe === 'pengeluaran')
      .reduce((acc, t) => {
        acc[t.kategori] = (acc[t.kategori] || 0) + t.nominal;
        return acc;
      }, {} as Record<string, number>);

    const kategoriTerbesar = Object.entries(pengeluaranPerKategori).sort(
      (a, b) => b[1] - a[1]
    )[0];

    // Generate insights
    const insights: string[] = [];
    
    // Insight 1: Margin keuntungan
    const margin = totalPemasukan > 0 ? ((saldo / totalPemasukan) * 100).toFixed(1) : '0';
    if (parseFloat(margin) > 30) {
      insights.push(`Margin keuntungan ${margin}% - sangat sehat! Bisnis Anda profitable.`);
    } else if (parseFloat(margin) > 10) {
      insights.push(`Margin keuntungan ${margin}% - cukup baik, masih bisa ditingkatkan.`);
    } else if (parseFloat(margin) >= 0) {
      insights.push(`Margin keuntungan ${margin}% - tipis, perlu optimalkan pengeluaran.`);
    } else {
      insights.push(`Margin keuntungan ${margin}% - RUGI! Perlu tindakan segera.`);
    }

    // Insight 2: Kategori pengeluaran terbesar
    if (kategoriTerbesar) {
      const persentase = ((kategoriTerbesar[1] / totalPengeluaran) * 100).toFixed(1);
      insights.push(
        `${kategoriTerbesar[0]} adalah pengeluaran terbesar (${persentase}% dari total).`
      );
    }

    // Insight 3: Cashflow
    if (saldo > 0) {
      insights.push(`Cashflow positif Rp ${saldo.toLocaleString('id-ID')}.`);
    } else {
      insights.push(`Cashflow negatif Rp ${Math.abs(saldo).toLocaleString('id-ID')} - perlu perhatian!`);
    }

    // Generate rekomendasi
    const rekomendasi: string[] = [];

    if (saldo < 0) {
      rekomendasi.push('Segera kurangi pengeluaran atau tingkatkan pemasukan.');
      rekomendasi.push('Tunda pembelian yang tidak mendesak.');
    } else if (parseFloat(margin) < 20) {
      rekomendasi.push('Cari cara mengurangi biaya operasional tanpa mengurangi kualitas.');
    }

    if (kategoriTerbesar && kategoriTerbesar[1] / totalPengeluaran > 0.5) {
      rekomendasi.push(
        `Evaluasi ulang pengeluaran di kategori ${kategoriTerbesar[0]} - terlalu dominan.`
      );
    }

    if (totalPemasukan > 0) {
      rekomendasi.push('Sisihkan minimal 10% pemasukan untuk dana darurat bisnis.');
    }

    if (rekomendasi.length === 0) {
      rekomendasi.push('Pertahankan pola keuangan yang sehat.');
      rekomendasi.push('Catat semua transaksi untuk monitoring yang lebih baik.');
      rekomendasi.push('Buat target pemasukan untuk bulan depan.');
    }

    // Deteksi anomali
    const anomali: string[] = [];

    // Anomali: Pengeluaran sangat besar
    const rataRataPengeluaran =
      totalPengeluaran / transactions.filter((t) => t.tipe === 'pengeluaran').length;
    
    transactions
      .filter((t) => t.tipe === 'pengeluaran')
      .forEach((t) => {
        if (t.nominal > rataRataPengeluaran * 3) {
          anomali.push(
            `Pengeluaran tidak wajar: ${t.kategori} - Rp ${t.nominal.toLocaleString('id-ID')} pada ${t.tanggal}`
          );
        }
      });

    // Anomali: Tidak ada pemasukan
    if (totalPemasukan === 0 && totalPengeluaran > 0) {
      anomali.push('Belum ada pemasukan tercatat, tetapi ada pengeluaran.');
    }

    // Summary
    const summary = `Total pemasukan Rp ${totalPemasukan.toLocaleString('id-ID')}, pengeluaran Rp ${totalPengeluaran.toLocaleString('id-ID')}, saldo ${saldo >= 0 ? 'surplus' : 'defisit'} Rp ${Math.abs(saldo).toLocaleString('id-ID')}.`;

    return {
      totalPemasukan,
      totalPengeluaran,
      saldo,
      summary,
      insights: insights.slice(0, 3),
      rekomendasi: rekomendasi.slice(0, 3),
      anomali,
    };
  }
}
