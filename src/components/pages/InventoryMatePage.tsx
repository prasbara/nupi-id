import { useState } from 'react';
import { Upload, FileSpreadsheet, Image as ImageIcon, CheckCircle, AlertCircle, Loader, Download, Package } from 'lucide-react';
import { queryInventoryMateAI } from '../../utils/groqClient';

interface ExtractedItem {
  name: string;
  quantity: number;
  unit: string;
  sku?: string;
  price?: number;
  date?: string;
  notes?: string;
  confidence: number;
}

interface ExtractionResult {
  transaction_type: 'masuk' | 'keluar';
  items: ExtractedItem[];
  notes: string;
}

export function InventoryMatePage() {
  const [uploadType, setUploadType] = useState<'excel' | 'image' | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [result, setResult] = useState<ExtractionResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>, type: 'excel' | 'image') => {
    const file = e.target?.files?.[0];
    if (!file) return;

    setIsProcessing(true);
    setError(null);
    setResult(null);

    try {
      console.log('📄 File uploaded:', file.name, 'Type:', type, 'Size:', file.size, 'bytes');
      
      // Check if it's Excel (.xlsx, .xls) or CSV
      const isExcelBinary = file.name.toLowerCase().endsWith('.xlsx') || file.name.toLowerCase().endsWith('.xls');
      const isCsv = file.name.toLowerCase().endsWith('.csv');
      
      if (type === 'excel' && isExcelBinary) {
        // EXCEL BINARY FORMAT - Need XLSX parser
        console.log('📊 Excel binary format detected - using XLSX parser');
        
        // Import XLSX library dynamically
        const XLSX = await import('https://cdn.sheetjs.com/xlsx-0.20.1/package/xlsx.mjs');
        
        const arrayBuffer = await file.arrayBuffer();
        const workbook = XLSX.read(arrayBuffer, { type: 'array' });
        
        // Get first sheet
        const sheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[sheetName];
        
        // Convert to CSV format
        const csvContent = XLSX.utils.sheet_to_csv(worksheet);
        
        console.log('✅ Excel parsed successfully');
        console.log('📝 CSV content length:', csvContent.length, 'chars');
        console.log('📝 CSV preview:', csvContent.substring(0, 300));
        
        // Now process with InventoryMate AI
        console.log('🚀 Calling InventoryMate AI...');
        const aiResult = await queryInventoryMateAI('excel', csvContent);
        
        console.log('📊 AI Result:', aiResult);
        
        if (!aiResult || !aiResult.transaction_type) {
          console.error('❌ Invalid AI result:', aiResult);
          setError('Gagal memproses file. Pastikan Excel memiliki kolom: Produk/Nama dan Qty/Jumlah');
          setIsProcessing(false);
          return;
        }
        
        if (aiResult.items.length === 0) {
          // Show specific error message from AI
          const errorMsg = aiResult.notes || 'Tidak ada item yang berhasil diekstrak. Periksa format file Anda.';
          
          // Add helpful hint if it's a truncation issue
          if (errorMsg.includes('max 50 baris') || errorMsg.includes('terpotong')) {
            setError(`${errorMsg}\n\n💡 Tips: File Excel terlalu besar. Coba:\n• Upload file dengan maksimal 50-100 baris data\n• Split file besar menjadi beberapa file kecil\n• Atau input data manual satu per satu`);
          } else {
            setError(errorMsg);
          }
          
          setIsProcessing(false);
          return;
        }
        
        console.log('✅ Success! Extracted', aiResult.items.length, 'items');
        setResult(aiResult);
        setIsProcessing(false);
        
      } else if (type === 'excel' && isCsv) {
        // CSV TEXT FORMAT - Read as text
        console.log('📄 CSV text format detected');
        
        const reader = new FileReader();
        
        reader.onload = async (event) => {
          try {
            const content = event.target?.result as string;
            
            if (!content || content.length === 0) {
              setError('File kosong atau tidak dapat dibaca');
              setIsProcessing(false);
              return;
            }
            
            console.log('📝 CSV content length:', content.length, 'chars');
            console.log('📝 CSV preview:', content.substring(0, 300));
            
            console.log('🚀 Calling InventoryMate AI...');
            const aiResult = await queryInventoryMateAI('excel', content);
            
            console.log('📊 AI Result:', aiResult);
            
            if (!aiResult || !aiResult.transaction_type) {
              console.error('❌ Invalid AI result:', aiResult);
              setError('Gagal memproses file. Pastikan CSV memiliki kolom: Produk/Nama dan Qty/Jumlah');
              setIsProcessing(false);
              return;
            }
            
            if (aiResult.items.length === 0) {
              setError(aiResult.notes || 'Tidak ada item yang berhasil diekstrak. Periksa format file Anda.');
              setIsProcessing(false);
              return;
            }
            
            console.log('✅ Success! Extracted', aiResult.items.length, 'items');
            setResult(aiResult);
          } catch (innerError) {
            console.error('❌ Processing error:', innerError);
            setError(`Gagal memproses file: ${innerError instanceof Error ? innerError.message : 'Error tidak dikenal'}`);
          } finally {
            setIsProcessing(false);
          }
        };
        
        reader.onerror = () => {
          console.error('❌ FileReader error');
          setError('Gagal membaca file. Pastikan file tidak corrupt.');
          setIsProcessing(false);
        };
        
        reader.readAsText(file);
        
      } else if (type === 'image') {
        // IMAGE FORMAT - Read as DataURL
        console.log('🖼️ Image format detected');
        
        const reader = new FileReader();
        
        reader.onload = async (event) => {
          try {
            const content = event.target?.result as string;
            
            if (!content || content.length === 0) {
              setError('File kosong atau tidak dapat dibaca');
              setIsProcessing(false);
              return;
            }
            
            console.log('📝 Image content length:', content.length, 'chars');
            
            console.log('🚀 Calling InventoryMate AI...');
            const aiResult = await queryInventoryMateAI('image', content);
            
            console.log('📊 AI Result:', aiResult);
            
            if (!aiResult || !aiResult.transaction_type) {
              console.error('❌ Invalid AI result:', aiResult);
              setError('Gagal memproses image. Coba foto yang lebih jelas atau gunakan Excel/CSV.');
              setIsProcessing(false);
              return;
            }
            
            if (aiResult.items.length === 0) {
              setError(aiResult.notes || 'Tidak ada item terdeteksi dari foto. Coba foto yang lebih jelas.');
              setIsProcessing(false);
              return;
            }
            
            console.log('✅ Success! Extracted', aiResult.items.length, 'items');
            setResult(aiResult);
          } catch (innerError) {
            console.error('❌ Processing error:', innerError);
            setError(`Gagal memproses image: ${innerError instanceof Error ? innerError.message : 'Error tidak dikenal'}`);
          } finally {
            setIsProcessing(false);
          }
        };
        
        reader.onerror = () => {
          console.error('❌ FileReader error');
          setError('Gagal membaca file. Pastikan file tidak corrupt.');
          setIsProcessing(false);
        };
        
        reader.readAsDataURL(file);
      }
      
    } catch (err) {
      console.error('❌ Upload error:', err);
      setError(`Error upload: ${err instanceof Error ? err.message : 'Unknown error'}`);
      setIsProcessing(false);
    }
  };

  const handleSaveToInventory = () => {
    if (!result) return;

    // Get existing items from localStorage
    const existingItems = JSON.parse(localStorage.getItem('umkm_inventory_items') || '[]');
    const existingMovements = JSON.parse(localStorage.getItem('umkm_inventory_movements') || '[]');

    const timestamp = Date.now();
    
    // Convert extracted items to inventory format
    result.items.forEach((item, idx) => {
      const newItem = {
        id: `${timestamp}-${idx}`,
        nama: item.name,
        stok: item.quantity,
        satuan: item.unit,
        kategori: 'Import',
      };

      existingItems.push(newItem);

      // Add movement record
      const movement = {
        id: `mv-${timestamp}-${idx}`,
        itemId: newItem.id,
        tanggal: new Date().toISOString().split('T')[0],
        tipe: result.transaction_type,
        qty: item.quantity,
        keterangan: `Import dari ${uploadType === 'excel' ? 'Excel/CSV' : 'Foto'}`,
      };

      existingMovements.push(movement);
    });

    localStorage.setItem('umkm_inventory_items', JSON.stringify(existingItems));
    localStorage.setItem('umkm_inventory_movements', JSON.stringify(existingMovements));

    alert('✅ Data berhasil disimpan ke Inventory!');
    setResult(null);
    setUploadType(null);
  };

  return (
    <div className="space-y-8 animate-fadeIn">
      {/* Header */}
      <div>
        <div className="flex items-center gap-3 mb-2">
          <div className="w-12 h-12 bg-gradient-to-br from-violet-500 to-purple-600 rounded-xl flex items-center justify-center flex-shrink-0">
            <Package className="w-6 h-6 text-white" />
          </div>
          <h1 className="text-gray-900">InventoryMate</h1>
        </div>
        <p className="text-gray-600">Manajemen stok barang dan prediksi</p>
      </div>

      {/* Upload Type Selection */}
      {!uploadType && !result && (
        <div className="grid md:grid-cols-2 gap-6">
          <button
            onClick={() => setUploadType('excel')}
            className="bg-white rounded-2xl p-8 border-2 border-gray-200 hover:border-emerald-500 hover:shadow-card transition-all group"
          >
            <div className="w-16 h-16 bg-emerald-50 rounded-2xl flex items-center justify-center mx-auto mb-4 group-hover:bg-emerald-100 transition-colors">
              <FileSpreadsheet className="w-8 h-8 text-emerald-600" />
            </div>
            <h3 className="text-gray-900 mb-2" style={{ fontWeight: 600 }}>Upload Excel / CSV</h3>
            <p className="text-gray-600 text-sm leading-relaxed">
              Upload file Excel atau CSV yang berisi data stok, nota pembelian, atau laporan inventory
            </p>
            <div className="mt-4 text-emerald-600 text-sm" style={{ fontWeight: 500 }}>
              Klik untuk upload →
            </div>
          </button>

          <button
            onClick={() => setUploadType('image')}
            className="bg-white rounded-2xl p-8 border-2 border-gray-200 hover:border-violet-500 hover:shadow-card transition-all group"
          >
            <div className="w-16 h-16 bg-violet-50 rounded-2xl flex items-center justify-center mx-auto mb-4 group-hover:bg-violet-100 transition-colors">
              <ImageIcon className="w-8 h-8 text-violet-600" />
            </div>
            <h3 className="text-gray-900 mb-2" style={{ fontWeight: 600 }}>Upload Foto / Scan</h3>
            <p className="text-gray-600 text-sm leading-relaxed">
              Upload foto nota, invoice, struk, atau daftar barang tulisan tangan untuk OCR otomatis
            </p>
            <div className="mt-4 text-violet-600 text-sm" style={{ fontWeight: 500 }}>
              Klik untuk upload →
            </div>
          </button>
        </div>
      )}

      {/* Upload Area */}
      {uploadType && !result && (
        <div className="bg-white rounded-2xl p-8 border border-gray-200">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-gray-900" style={{ fontWeight: 600 }}>
              Upload {uploadType === 'excel' ? 'Excel/CSV' : 'Foto'}
            </h3>
            <button
              onClick={() => setUploadType(null)}
              className="text-gray-600 hover:text-gray-900 text-sm"
            >
              Ganti metode
            </button>
          </div>

          <div className="border-2 border-dashed border-gray-300 rounded-xl p-12 text-center hover:border-blue-400 transition-colors">
            <input
              type="file"
              accept={uploadType === 'excel' ? '.xlsx,.csv' : 'image/*'}
              onChange={(e) => handleFileUpload(e, uploadType)}
              className="hidden"
              id="file-upload"
              disabled={isProcessing}
            />
            <label htmlFor="file-upload" className="cursor-pointer">
              <div className="w-16 h-16 bg-blue-50 rounded-2xl flex items-center justify-center mx-auto mb-4">
                {isProcessing ? (
                  <Loader className="w-8 h-8 text-blue-600 animate-spin" />
                ) : (
                  <Upload className="w-8 h-8 text-blue-600" />
                )}
              </div>
              <p className="text-gray-900 mb-2" style={{ fontWeight: 500 }}>
                {isProcessing ? 'Memproses file...' : 'Klik untuk upload file'}
              </p>
              <p className="text-gray-600 text-sm">
                {uploadType === 'excel' ? 'Format: .xlsx, .csv' : 'Format: .jpg, .png, .pdf'}
              </p>
            </label>
          </div>

          {/* Format Guidelines */}
          {uploadType === 'excel' && (
            <div className="mt-6 bg-blue-50 rounded-xl p-6 border border-blue-200">
              <div className="flex items-start gap-3">
                <FileSpreadsheet className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
                <div className="flex-1">
                  <h4 className="text-blue-900 mb-3" style={{ fontWeight: 600 }}>Format Excel yang Didukung</h4>
                  <div className="space-y-3 text-sm text-blue-800">
                    <div>
                      <p className="mb-2" style={{ fontWeight: 500 }}>✅ SEMUA struktur Excel diterima, misalnya:</p>
                      <div className="space-y-1 ml-4 text-xs">
                        <p>• <span className="text-blue-600 font-medium">Tanggal | Nama Produk | SKU | Jumlah Masuk | Jumlah Keluar | Sisa | Satuan | Harga | Catatan</span></p>
                        <p>• <span className="text-blue-600">Tanggal | Produk | SKU | Stok Masuk | Satuan</span></p>
                        <p>• <span className="text-blue-600">Nama Barang | Jml | UOM | Keterangan</span></p>
                        <p>• <span className="text-blue-600">Product | Quantity | Unit | Price</span></p>
                        <p>• <span className="text-blue-600">Item | In | Out | Balance | Notes</span></p>
                      </div>
                    </div>
                    <div>
                      <p style={{ fontWeight: 500 }}>🧠 AI akan otomatis memahami:</p>
                      <div className="ml-4 text-xs space-y-0.5">
                        <p>• Nama kolom yang berbeda (Produk, Product, Item, Nama Barang, dll)</p>
                        <p>• Kolom Tanggal, SKU, Harga, Catatan (opsional)</p>
                        <p>• Jumlah Masuk/Keluar atau Sisa/Balance</p>
                        <p>• Urutan kolom acak</p>
                        <p>• Bahasa Indonesia atau English</p>
                        <p>• Format transaksi masuk/keluar atau stok opname</p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {uploadType === 'image' && (
            <div className="mt-6 bg-violet-50 rounded-xl p-6 border border-violet-200">
              <div className="flex items-start gap-3">
                <ImageIcon className="w-5 h-5 text-violet-600 flex-shrink-0 mt-0.5" />
                <div className="flex-1">
                  <h4 className="text-violet-900 mb-3" style={{ fontWeight: 600 }}>Jenis Foto yang Didukung</h4>
                  <div className="space-y-2 text-sm text-violet-800">
                    <p>✅ Nota pembelian (toko/supplier)</p>
                    <p>✅ Invoice / struk penjualan</p>
                    <p>✅ Daftar barang tulisan tangan</p>
                    <p>✅ Screenshot tabel stok</p>
                    <p>✅ Foto label produk</p>
                  </div>
                  <div className="mt-4 p-3 bg-violet-100 rounded-lg">
                    <p className="text-xs text-violet-900" style={{ fontWeight: 500 }}>💡 Tips: Pastikan foto jelas, pencahayaan cukup, dan text mudah terbaca</p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {error && (
            <div className="mt-4 flex items-center gap-3 p-4 bg-red-50 border border-red-200 rounded-xl">
              <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0" />
              <p className="text-red-700 text-sm">{error}</p>
            </div>
          )}
        </div>
      )}

      {/* Result Display */}
      {result && (
        <div className="space-y-6">
          {/* Transaction Type */}
          <div className="bg-white rounded-2xl p-6 border border-gray-200">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-gray-600 text-sm mb-1">Jenis Transaksi</p>
                <p className="text-gray-900 text-xl" style={{ fontWeight: 600 }}>
                  Barang {result.transaction_type === 'masuk' ? 'Masuk' : 'Keluar'}
                </p>
              </div>
              <div className={`px-4 py-2 rounded-xl ${
                result.transaction_type === 'masuk' 
                  ? 'bg-emerald-50 text-emerald-600' 
                  : 'bg-amber-50 text-amber-600'
              }`} style={{ fontWeight: 500 }}>
                {result.transaction_type === 'masuk' ? 'Stock In' : 'Stock Out'}
              </div>
            </div>
          </div>

          {/* Extracted Items */}
          <div className="bg-white rounded-2xl p-6 border border-gray-200">
            <h3 className="text-gray-900 mb-4 flex items-center gap-2" style={{ fontWeight: 600 }}>
              <CheckCircle className="w-5 h-5 text-emerald-600" />
              Item Terdeteksi ({result.items.length})
            </h3>

            {result.items.length > 0 ? (
              <div className="space-y-3">
                {result.items.map((item, idx) => (
                  <div key={idx} className="p-4 bg-gray-50 rounded-xl border border-gray-200">
                    <div className="flex items-start justify-between mb-2">
                      <div className="flex-1">
                        <p className="text-gray-900" style={{ fontWeight: 500 }}>{item.name}</p>
                        {item.sku && <p className="text-xs text-gray-500 mt-0.5">SKU: {item.sku}</p>}
                      </div>
                      <div className={`px-3 py-1 rounded-full text-xs flex-shrink-0 ${
                        item.confidence >= 0.8 
                          ? 'bg-emerald-100 text-emerald-700'
                          : item.confidence >= 0.5
                          ? 'bg-amber-100 text-amber-700'
                          : 'bg-red-100 text-red-700'
                      }`} style={{ fontWeight: 500 }}>
                        {Math.round(item.confidence * 100)}% akurat
                      </div>
                    </div>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
                      <div>
                        <p className="text-gray-500 text-xs">Jumlah</p>
                        <p className="text-gray-900 font-medium">{item.quantity} {item.unit}</p>
                      </div>
                      {item.price && (
                        <div>
                          <p className="text-gray-500 text-xs">Harga</p>
                          <p className="text-gray-900 font-medium">Rp {item.price.toLocaleString('id-ID')}</p>
                        </div>
                      )}
                      {item.date && (
                        <div>
                          <p className="text-gray-500 text-xs">Tanggal</p>
                          <p className="text-gray-900 font-medium">{new Date(item.date).toLocaleDateString('id-ID')}</p>
                        </div>
                      )}
                      {item.notes && (
                        <div className="col-span-2 md:col-span-1">
                          <p className="text-gray-500 text-xs">Catatan</p>
                          <p className="text-gray-900 font-medium truncate" title={item.notes}>{item.notes}</p>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8">
                <AlertCircle className="w-12 h-12 text-gray-400 mx-auto mb-3" />
                <p className="text-gray-600">Tidak ada item yang terdeteksi</p>
              </div>
            )}
          </div>

          {/* Notes */}
          {result.notes && (
            <div className="bg-blue-50 rounded-2xl p-4 border border-blue-200">
              <p className="text-blue-900 text-sm leading-relaxed">{result.notes}</p>
            </div>
          )}

          {/* Actions */}
          <div className="flex gap-4">
            <button
              onClick={handleSaveToInventory}
              disabled={result.items.length === 0}
              className="flex-1 px-6 py-3 bg-blue-600 text-white rounded-xl hover:bg-blue-700 transition-all shadow-soft hover:shadow-card disabled:opacity-50 disabled:cursor-not-allowed"
              style={{ fontWeight: 500 }}
            >
              Simpan ke Inventory
            </button>
            <button
              onClick={() => {
                setResult(null);
                setUploadType(null);
              }}
              className="px-6 py-3 bg-white border-2 border-gray-200 text-gray-700 rounded-xl hover:bg-gray-50 transition-all"
              style={{ fontWeight: 500 }}
            >
              Upload Lagi
            </button>
          </div>
        </div>
      )}

      {/* Info Cards */}
      {!uploadType && !result && (
        <div className="grid md:grid-cols-3 gap-6">
          <div className="bg-gradient-to-br from-emerald-50 to-emerald-100 rounded-2xl p-6 border border-emerald-200">
            <h4 className="text-emerald-900 mb-2" style={{ fontWeight: 600 }}>Auto-Detect</h4>
            <p className="text-emerald-800 text-sm leading-relaxed">
              AI otomatis mendeteksi jenis transaksi (masuk/keluar) dari konteks data
            </p>
          </div>
          <div className="bg-gradient-to-br from-violet-50 to-violet-100 rounded-2xl p-6 border border-violet-200">
            <h4 className="text-violet-900 mb-2" style={{ fontWeight: 600 }}>OCR Technology</h4>
            <p className="text-violet-800 text-sm leading-relaxed">
              Membaca tulisan tangan dan foto buram dengan akurasi tinggi
            </p>
          </div>
          <div className="bg-gradient-to-br from-blue-50 to-blue-100 rounded-2xl p-6 border border-blue-200">
            <h4 className="text-blue-900 mb-2" style={{ fontWeight: 600 }}>Smart Normalization</h4>
            <p className="text-blue-800 text-sm leading-relaxed">
              Standarisasi nama barang dan unit otomatis untuk konsistensi data
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

// Default export for lazy loading
export default InventoryMatePage;