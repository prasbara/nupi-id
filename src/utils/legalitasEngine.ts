export interface IzinRequirement {
  nama: string;
  wajib: boolean;
  syarat: string[];
  langkah: string[];
  estimasiBiaya: string;
  estimasiWaktu: string;
  keterangan?: string;
}

export interface LegalitasAnalysis {
  jenisUsaha: string;
  izinDiperlukan: IzinRequirement[];
  summary: string;
  prioritas: string[];
}

export class LegalitasEngine {
  // Rule-based engine untuk menentukan izin berdasarkan jenis usaha
  static analyze(jenisUsaha: string): LegalitasAnalysis {
    const jenis = jenisUsaha.toLowerCase();
    const izinDiperlukan: IzinRequirement[] = [];

    // NIB - wajib untuk semua UMKM
    izinDiperlukan.push({
      nama: 'NIB (Nomor Induk Berusaha)',
      wajib: true,
      syarat: [
        'KTP pemilik',
        'NPWP (jika ada)',
        'Email aktif',
        'Nomor HP aktif',
      ],
      langkah: [
        'Buka website OSS (oss.go.id)',
        'Daftar akun dengan email dan nomor HP',
        'Isi data usaha dan pemilik',
        'Upload dokumen persyaratan',
        'Submit dan tunggu verifikasi (1-3 hari)',
        'Download NIB setelah disetujui',
      ],
      estimasiBiaya: 'Gratis',
      estimasiWaktu: '1-3 hari kerja',
      keterangan: 'NIB wajib untuk semua jenis usaha sebagai identitas usaha resmi.',
    });

    // Makanan dan Minuman
    if (
      jenis.includes('makanan') ||
      jenis.includes('minuman') ||
      jenis.includes('kuliner') ||
      jenis.includes('katering') ||
      jenis.includes('cafe') ||
      jenis.includes('resto') ||
      jenis.includes('kue') ||
      jenis.includes('roti')
    ) {
      // PIRT
      izinDiperlukan.push({
        nama: 'PIRT (Pangan Industri Rumah Tangga)',
        wajib: true,
        syarat: [
          'Fotokopi KTP pemilik',
          'Pas foto 3x4 (2 lembar)',
          'Denah lokasi dan produksi',
          'Surat keterangan domisili usaha',
          'Data produk (nama, komposisi, expired)',
          'Label kemasan produk',
          'Hasil uji lab (jika diperlukan)',
        ],
        langkah: [
          'Datang ke Dinas Kesehatan setempat',
          'Ambil formulir pendaftaran PIRT',
          'Lengkapi dokumen persyaratan',
          'Ikuti survei ke lokasi produksi',
          'Ikuti penyuluhan keamanan pangan',
          'Tunggu penerbitan sertifikat (7-14 hari)',
        ],
        estimasiBiaya: 'Gratis - Rp 500.000 (tergantung daerah)',
        estimasiWaktu: '7-14 hari kerja',
      });

      // Sertifikat Halal
      izinDiperlukan.push({
        nama: 'Sertifikat Halal (MUI/BPJPH)',
        wajib: false,
        syarat: [
          'NIB',
          'PIRT atau izin edar lain',
          'Daftar produk dan komposisi lengkap',
          'Daftar supplier bahan baku',
          'Dokumen sistem jaminan halal',
          'Bukti pelatihan penyelia halal',
        ],
        langkah: [
          'Daftar di website SIHALAL (halal.go.id)',
          'Upload dokumen persyaratan',
          'Bayar biaya sertifikasi',
          'Ikuti audit halal di lokasi',
          'Tunggu keputusan MUI',
          'Terbitkan sertifikat halal',
        ],
        estimasiBiaya: 'Rp 1.500.000 - Rp 5.000.000 (tergantung skala)',
        estimasiWaktu: '30-60 hari kerja',
        keterangan: 'Wajib per Oktober 2024 untuk produk makanan/minuman tertentu.',
      });
    }

    // Kosmetik dan kecantikan
    if (
      jenis.includes('kosmetik') ||
      jenis.includes('skincare') ||
      jenis.includes('kecantikan') ||
      jenis.includes('perawatan')
    ) {
      izinDiperlukan.push({
        nama: 'Notifikasi BPOM',
        wajib: true,
        syarat: [
          'NIB',
          'Hasil uji lab produk',
          'Formula produk',
          'Informasi bahan baku',
          'Desain kemasan',
          'Cara produksi',
        ],
        langkah: [
          'Daftar akun di BPOM Online',
          'Pilih jenis notifikasi (kosmetik)',
          'Upload dokumen dan formula',
          'Bayar biaya notifikasi',
          'Tunggu verifikasi BPOM',
          'Download nomor notifikasi',
        ],
        estimasiBiaya: 'Rp 500.000 - Rp 2.000.000 per produk',
        estimasiWaktu: '14-30 hari kerja',
      });
    }

    // Fashion dan garment
    if (
      jenis.includes('fashion') ||
      jenis.includes('pakaian') ||
      jenis.includes('konveksi') ||
      jenis.includes('garment') ||
      jenis.includes('baju')
    ) {
      izinDiperlukan.push({
        nama: 'SNI (Standar Nasional Indonesia)',
        wajib: false,
        syarat: [
          'NIB',
          'Contoh produk',
          'Data spesifikasi produk',
          'Proses produksi',
          'Dokumen perusahaan',
        ],
        langkah: [
          'Hubungi lembaga sertifikasi SNI',
          'Ajukan permohonan sertifikasi',
          'Kirim sampel produk untuk uji',
          'Ikuti audit pabrik',
          'Perbaiki jika ada ketidaksesuaian',
          'Terbitkan sertifikat SNI',
        ],
        estimasiBiaya: 'Rp 5.000.000 - Rp 15.000.000',
        estimasiWaktu: '60-90 hari kerja',
        keterangan: 'Opsional, tetapi meningkatkan kepercayaan konsumen.',
      });
    }

    // Online/e-commerce
    if (
      jenis.includes('online') ||
      jenis.includes('e-commerce') ||
      jenis.includes('toko online')
    ) {
      izinDiperlukan.push({
        nama: 'TDP (Tanda Daftar Perusahaan) - Opsional',
        wajib: false,
        syarat: [
          'NIB sudah terbit',
          'KTP pemilik',
          'NPWP',
          'Surat keterangan domisili',
        ],
        langkah: [
          'Login ke OSS (NIB sudah terbit)',
          'Pilih menu perizinan berusaha',
          'Pilih TDP',
          'Isi data dan submit',
          'Download TDP',
        ],
        estimasiBiaya: 'Gratis (terintegrasi OSS)',
        estimasiWaktu: '1-2 hari kerja',
        keterangan: 'Sudah terintegrasi dengan NIB di sistem OSS.',
      });
    }

    // Summary
    const wajib = izinDiperlukan.filter((i) => i.wajib);
    const opsional = izinDiperlukan.filter((i) => !i.wajib);

    let summary = `Untuk usaha ${jenisUsaha}, diperlukan ${wajib.length} izin wajib`;
    if (opsional.length > 0) {
      summary += ` dan ${opsional.length} izin opsional`;
    }
    summary += '.';

    // Prioritas
    const prioritas = wajib.map((i) => i.nama);

    return {
      jenisUsaha,
      izinDiperlukan,
      summary,
      prioritas,
    };
  }

  // Generate template dokumen
  static generateTemplate(jenisDokumen: string, data?: any): string {
    const templates: Record<string, (data?: any) => string> = {
      'surat pernyataan': (data) => `SURAT PERNYATAAN

Yang bertanda tangan di bawah ini:
Nama    : ${data?.nama || '[Nama Pemilik]'}
NIK     : ${data?.nik || '[NIK]'}
Alamat  : ${data?.alamat || '[Alamat Lengkap]'}

Dengan ini menyatakan bahwa:
1. Saya adalah pemilik usaha ${data?.namaUsaha || '[Nama Usaha]'}
2. Usaha saya bergerak di bidang ${data?.bidangUsaha || '[Bidang Usaha]'}
3. Lokasi usaha berada di ${data?.lokasiUsaha || '[Lokasi Usaha]'}
4. Semua informasi yang saya berikan adalah benar dan dapat dipertanggungjawabkan

Demikian surat pernyataan ini dibuat dengan sebenarnya.

${data?.kota || '[Kota]'}, ${new Date().toLocaleDateString('id-ID')}


( ${data?.nama || '[Nama Pemilik]'} )`,

      'daftar bahan': (data) => `DAFTAR BAHAN BAKU

Nama Produk: ${data?.namaProduk || '[Nama Produk]'}
Produsen: ${data?.produsen || '[Nama Usaha]'}

Komposisi Bahan:
${data?.bahan?.map((b: string, i: number) => `${i + 1}. ${b}`).join('\n') || `1. [Bahan 1]
2. [Bahan 2]
3. [Bahan 3]`}

Informasi Nilai Gizi (per 100g):
- Energi: ${data?.energi || '[___]'} kkal
- Protein: ${data?.protein || '[___]'} g
- Lemak: ${data?.lemak || '[___]'} g
- Karbohidrat: ${data?.karbohidrat || '[___]'} g

Cara Penyimpanan: ${data?.penyimpanan || '[Cara Penyimpanan]'}
Kadaluarsa: ${data?.kadaluarsa || '[Waktu Kadaluarsa]'}`,

      'sop produksi': (data) => `STANDARD OPERATING PROCEDURE (SOP)
PRODUKSI ${data?.namaProduk?.toUpperCase() || '[NAMA PRODUK]'}

1. PERSIAPAN
   - Cuci tangan dengan sabun
   - Gunakan peralatan yang bersih
   - Siapkan bahan baku sesuai takaran

2. PROSES PRODUKSI
   ${data?.langkahProduksi?.map((l: string, i: number) => `${i + 1}. ${l}`).join('\n   ') || '[Langkah-langkah produksi]'}

3. PENGEMASAN
   - Pastikan produk sudah dingin (jika perlu)
   - Gunakan kemasan yang bersih dan food grade
   - Tempel label dengan informasi lengkap

4. PENYIMPANAN
   - Simpan di ${data?.penyimpanan || '[tempat penyimpanan]'}
   - Catat tanggal produksi
   - Lakukan FIFO (First In First Out)

5. KONTROL KUALITAS
   - Cek penampilan produk
   - Cek rasa dan aroma
   - Pastikan kemasan rapat`,
    };

    const generator = templates[jenisDokumen.toLowerCase()];
    if (generator) {
      return generator(data);
    }

    return 'Template tidak ditemukan. Pilih: surat pernyataan, daftar bahan, atau sop produksi.';
  }
}
