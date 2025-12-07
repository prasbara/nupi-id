import { useState, useRef, useEffect } from 'react';
import { Upload, TrendingUp, TrendingDown, Sparkles, AlertTriangle, Download, RefreshCw, Zap } from 'lucide-react';
import { toast } from 'sonner@2.0.3';
import { Breadcrumb } from '../ui/Breadcrumb';
import { TrendChart } from '../charts/TrendChart';
import { TrendEngine, SalesData, TrendAnalysis } from '../../utils/trendEngine';
import { queryTrendForecasterAI } from '../../utils/groqClient';

export function TrendPage() {
  const [salesData, setSalesData] = useState<SalesData[]>([]);
  const [analysis, setAnalysis] = useState<TrendAnalysis | null>(null);
  const [aiInsight, setAiInsight] = useState('');
  const [loadingAI, setLoadingAI] = useState(false);
  const [uploadStatus, setUploadStatus] = useState('');
  const [activeTab, setActiveTab] = useState<'historical' | 'forecast'>('historical');
  const [dataSource, setDataSource] = useState<'none' | 'manual' | 'finance' | 'inventory'>('none');
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    try {
      // Load saved data
      const saved = localStorage.getItem('umkm_sales_data');
      if (saved) {
        const loaded = JSON.parse(saved);
        setSalesData(loaded);
        const analyzed = TrendEngine.analyze(loaded);
        setAnalysis(analyzed);
        updateChart(analyzed.chartData);
      }
    } catch (error) {
      console.error('Error loading trend data:', error);
      localStorage.removeItem('umkm_sales_data');
    }
  }, []);

  const saveSalesData = (newData: SalesData[], source: 'manual' | 'finance' | 'inventory' = 'manual') => {
    setSalesData(newData);
    localStorage.setItem('umkm_sales_data', JSON.stringify(newData));
    localStorage.setItem('umkm_sales_data_source', source);
    setDataSource(source);
    const analyzed = TrendEngine.analyze(newData);
    setAnalysis(analyzed);
    updateChart(analyzed.chartData);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadStatus('Memproses file...');
    toast.info('Memproses file...', { description: 'Mohon tunggu sebentar' });

    const reader = new FileReader();
    
    reader.onload = async (event) => {
      const content = event.target?.result;
      
      try {
        let parsedData: any[] = [];
        
        // Handle CSV files
        if (file.name.endsWith('.csv')) {
          const text = content as string;
          const lines = text.split('\n').filter(line => line.trim());
          const headers = lines[0].split(',').map(h => h.trim().toLowerCase());
          
          parsedData = lines.slice(1).map(line => {
            const values = line.split(',');
            const obj: any = {};
            headers.forEach((header, idx) => {
              obj[header] = values[idx]?.trim() || '';
            });
            return obj;
          });
        }
        // Handle JSON files
        else if (file.name.endsWith('.json')) {
          parsedData = JSON.parse(content as string);
        }
        // Handle Excel files
        else if (file.name.endsWith('.xlsx') || file.name.endsWith('.xls')) {
          const XLSX = await import('xlsx');
          const workbook = XLSX.read(content, { type: 'binary' });
          const sheetName = workbook.SheetNames[0];
          const worksheet = workbook.Sheets[sheetName];
          parsedData = XLSX.utils.sheet_to_json(worksheet);
        }

        // Normalize data to SalesData format
        const normalizedSales: SalesData[] = parsedData.map((row: any) => {
          const tanggal = row.tanggal || row.Tanggal || row.date || row.Date || new Date().toISOString().split('T')[0];
          const produk = row.produk || row.Produk || row.product || row.Product || 'Unknown';
          const kategori = row.kategori || row.Kategori || row.category || row.Category || '';
          const jumlah = parseFloat(String(row.jumlah || row.Jumlah || row.quantity || row.Quantity || '0').replace(/[^0-9.-]/g, ''));
          const hargaSatuan = parseFloat(String(row.harga_satuan || row.harga || row.price || row.Price || '0').replace(/[^0-9.-]/g, ''));

          return {
            tanggal,
            produk,
            kategori,
            jumlah,
            hargaSatuan,
          };
        }).filter(s => s.jumlah > 0 && s.hargaSatuan > 0); // Remove invalid entries

        if (normalizedSales.length === 0) {
          setUploadStatus('❌ File tidak berisi data penjualan yang valid.');
          toast.error('File tidak valid', {
            description: 'Pastikan file memiliki kolom: tanggal, produk, jumlah, harga_satuan'
          });
          return;
        }

        // Merge with existing data
        const merged = [...salesData, ...normalizedSales];
        saveSalesData(merged);
        setUploadStatus(`✅ Berhasil! ${normalizedSales.length} data penjualan ditambahkan.`);
        
        toast.success('File berhasil diupload!', {
          description: `${normalizedSales.length} data penjualan ditambahkan.`
        });
        
        // Auto-trigger AI analysis
        setTimeout(() => {
          handleAIAnalysis();
        }, 500);

      } catch (error) {
        console.error('Error parsing file:', error);
        setUploadStatus('❌ Error parsing file. Pastikan format file benar.');
        toast.error('Gagal memproses file', {
          description: 'Pastikan format file benar dan sesuai template.'
        });
      }
    };

    // Read file based on type
    if (file.name.endsWith('.csv') || file.name.endsWith('.json')) {
      reader.readAsText(file);
    } else {
      reader.readAsBinaryString(file);
    }
  };

  const handleAIAnalysis = async () => {
    if (!analysis || salesData.length === 0) {
      toast.error('Belum ada data', {
        description: 'Upload data penjualan terlebih dahulu'
      });
      return;
    }

    setLoadingAI(true);
    toast.info('AI sedang menganalisis...', {
      description: 'Mohon tunggu sebentar'
    });

    try {
      const response = await queryTrendForecasterAI(salesData, analysis);
      setAiInsight(response);
      toast.success('Analisis selesai!', {
        description: 'AI telah menganalisis data penjualan Anda'
      });
    } catch (error) {
      setAiInsight('Terjadi kesalahan saat menganalisis. Menggunakan analisis lokal.');
      toast.error('Gagal menganalisis', {
        description: 'Menggunakan analisis lokal sebagai fallback'
      });
    } finally {
      setLoadingAI(false);
    }
  };

  const getTrendIcon = () => {
    if (!analysis) return null;
    if (analysis.trendDirection === 'up') return <TrendingUp className="w-6 h-6 text-emerald-600" />;
    if (analysis.trendDirection === 'down') return <TrendingDown className="w-6 h-6 text-red-600" />;
    return <TrendingDown className="w-6 h-6 text-gray-400 rotate-90" />;
  };

  const getTrendColor = () => {
    if (!analysis) return 'gray';
    if (analysis.trendDirection === 'up') return 'emerald';
    if (analysis.trendDirection === 'down') return 'red';
    return 'gray';
  };

  /**
   * AUTO-SYNC FROM FINANCE DATA
   */
  const handleSyncFromFinance = () => {
    const financeTransactions = localStorage.getItem('umkm_transactions');
    if (!financeTransactions) {
      toast.error('Belum ada data keuangan', {
        description: 'Silakan tambahkan transaksi di halaman Keuangan terlebih dahulu'
      });
      return;
    }

    try {
      const transactions = JSON.parse(financeTransactions);
      
      // Filter only "pemasukan" (sales) transactions
      const salesTransactions = transactions.filter((t: any) => t.tipe === 'pemasukan');
      
      if (salesTransactions.length === 0) {
        toast.error('Tidak ada data penjualan', {
          description: 'Belum ada transaksi pemasukan di data keuangan'
        });
        return;
      }

      // Convert to SalesData format
      const convertedSales: SalesData[] = salesTransactions.map((t: any) => ({
        tanggal: t.tanggal,
        produk: t.kategori || 'Penjualan',
        kategori: t.kategori || 'Umum',
        jumlah: 1, // Assuming 1 unit (or extract from keterangan if available)
        hargaSatuan: t.nominal,
      }));

      saveSalesData(convertedSales, 'finance');
      
      toast.success('Sync berhasil!', {
        description: `${convertedSales.length} transaksi penjualan dari Finance diimpor`
      });

      // Auto-trigger AI analysis
      setTimeout(() => {
        handleAIAnalysis();
      }, 500);

    } catch (error) {
      console.error('Error syncing from finance:', error);
      toast.error('Gagal sync', {
        description: 'Terjadi kesalahan saat mengimpor data keuangan'
      });
    }
  };

  /**
   * AUTO-SYNC FROM INVENTORY DATA
   */
  const handleSyncFromInventory = () => {
    const inventoryMovements = localStorage.getItem('umkm_inventory_movements');
    const inventoryItems = localStorage.getItem('umkm_inventory_items');
    
    if (!inventoryMovements || !inventoryItems) {
      toast.error('Belum ada data inventory', {
        description: 'Silakan tambahkan data inventory terlebih dahulu'
      });
      return;
    }

    try {
      const movements = JSON.parse(inventoryMovements);
      const items = JSON.parse(inventoryItems);

      // Filter only "keluar" (outgoing/sales) movements
      const salesMovements = movements.filter((m: any) => m.tipe === 'keluar');

      if (salesMovements.length === 0) {
        toast.error('Tidak ada data penjualan', {
          description: 'Belum ada pergerakan stok keluar di inventory'
        });
        return;
      }

      // Convert to SalesData format
      const convertedSales: SalesData[] = salesMovements.map((m: any) => {
        // Find item details
        const item = items.find((i: any) => i.nama === m.namaBarang);
        
        return {
          tanggal: m.tanggal,
          produk: m.namaBarang,
          kategori: item?.kategori || 'Produk',
          jumlah: m.jumlah,
          hargaSatuan: item?.hargaBeli || 0, // Use purchase price as estimate
        };
      }).filter(s => s.hargaSatuan > 0); // Only include items with price

      if (convertedSales.length === 0) {
        toast.error('Data tidak valid', {
          description: 'Inventory items tidak memiliki harga yang valid'
        });
        return;
      }

      saveSalesData(convertedSales, 'inventory');
      
      toast.success('Sync berhasil!', {
        description: `${convertedSales.length} pergerakan stok dari Inventory diimpor`
      });

      // Auto-trigger AI analysis
      setTimeout(() => {
        handleAIAnalysis();
      }, 500);

    } catch (error) {
      console.error('Error syncing from inventory:', error);
      toast.error('Gagal sync', {
        description: 'Terjadi kesalahan saat mengimpor data inventory'
      });
    }
  };

  const updateChart = (chartData: { dates: string[], historicalSales: number[], predictedSales: number[], movingAverage: number[] }) => {
    // Update the chart with new data
    // This function can be expanded to update the chart component directly
    console.log('Chart Data Updated:', chartData);
  };

  return (
    <div className="space-y-8 px-6 lg:px-8 pb-8 animate-fadeIn">
      {/* Breadcrumb */}
      <Breadcrumb items={[{ label: 'Trend Forecaster' }]} />
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-3 mb-2">
            <div className="w-12 h-12 bg-gradient-to-br from-purple-500 to-pink-600 rounded-xl flex items-center justify-center flex-shrink-0">
              <TrendingUp className="w-6 h-6 text-white" />
            </div>
            <h1 className="text-gray-900">Trend Forecaster AI</h1>
          </div>
          <p className="text-gray-600">Prediksi penjualan 30 hari ke depan dengan AI</p>
        </div>
        {analysis && (
          <button
            onClick={handleAIAnalysis}
            disabled={loadingAI}
            className="flex items-center justify-center gap-2 px-6 py-3 bg-gradient-to-r from-indigo-600 to-blue-600 text-white rounded-xl hover:from-indigo-700 hover:to-blue-700 transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-sm"
            style={{ fontWeight: 500 }}
          >
            <Sparkles className="w-5 h-5" />
            {loadingAI ? 'Menganalisis...' : 'AI Insight'}
          </button>
        )}
      </div>

      {/* Upload Section */}
      {!analysis && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Manual Upload */}
          <div className="bg-white rounded-xl p-8 border border-gray-200">
            <div className="max-w-md mx-auto text-center">
              <div className="w-16 h-16 bg-indigo-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <Upload className="w-8 h-8 text-indigo-600" />
              </div>
              <h3 className="text-gray-900 mb-2">Upload File Manual</h3>
              <p className="text-gray-600 text-sm mb-6">
                Upload file CSV/Excel dengan kolom: tanggal, produk, jumlah, harga_satuan
              </p>
              <button
                className="px-6 py-3 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors shadow-sm w-full"
                onClick={() => fileInputRef.current?.click()}
              >
                <div className="flex items-center justify-center gap-2">
                  <Upload className="w-5 h-5" />
                  <span style={{ fontWeight: 500 }}>Upload File</span>
                </div>
              </button>
              <input
                type="file"
                ref={fileInputRef}
                accept=".csv,.xlsx,.xls,.json"
                className="hidden"
                onChange={handleFileUpload}
              />
              {uploadStatus && (
                <div className={`mt-4 p-3 rounded-lg ${uploadStatus.includes('✅') ? 'bg-green-50 text-green-700 border border-green-200' : uploadStatus.includes('❌') ? 'bg-red-50 text-red-700 border border-red-200' : 'bg-blue-50 text-blue-700 border border-blue-200'}`}>
                  <p className="text-sm" style={{ fontWeight: 500 }}>{uploadStatus}</p>
                </div>
              )}
            </div>
          </div>

          {/* Auto-Sync from other modules */}
          <div className="bg-gradient-to-br from-blue-50 to-indigo-50 rounded-xl p-8 border border-blue-200">
            <div className="max-w-md mx-auto">
              <div className="w-16 h-16 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-full flex items-center justify-center mx-auto mb-4">
                <Zap className="w-8 h-8 text-white" />
              </div>
              <h3 className="text-gray-900 mb-2 text-center">Auto-Sync Data</h3>
              <p className="text-gray-600 text-sm mb-6 text-center">
                Impor otomatis dari data Finance atau Inventory yang sudah ada
              </p>
              
              <div className="space-y-3">
                <button
                  onClick={handleSyncFromFinance}
                  className="w-full px-6 py-3 bg-white border border-blue-300 text-blue-700 rounded-lg hover:bg-blue-50 transition-colors shadow-sm"
                >
                  <div className="flex items-center justify-center gap-2">
                    <TrendingUp className="w-5 h-5" />
                    <span style={{ fontWeight: 500 }}>Sync dari Finance</span>
                  </div>
                </button>
                
                <button
                  onClick={handleSyncFromInventory}
                  className="w-full px-6 py-3 bg-white border border-blue-300 text-blue-700 rounded-lg hover:bg-blue-50 transition-colors shadow-sm"
                >
                  <div className="flex items-center justify-center gap-2">
                    <RefreshCw className="w-5 h-5" />
                    <span style={{ fontWeight: 500 }}>Sync dari Inventory</span>
                  </div>
                </button>
              </div>

              <div className="mt-4 p-3 bg-blue-100 rounded-lg border border-blue-200">
                <p className="text-xs text-blue-800 text-center">
                  💡 Data akan otomatis dikonversi ke format sales untuk analisis trend
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Analysis Dashboard */}
      {analysis && (
        <>
          {/* Top Stats Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Predicted Revenue */}
            <div className={`bg-gradient-to-br from-${getTrendColor()}-50 to-${getTrendColor()}-100 rounded-xl p-6 border border-${getTrendColor()}-200`}>
              <div className="flex items-start justify-between mb-4">
                <div>
                  <p className={`text-${getTrendColor()}-600 text-sm mb-1`}>Prediksi 30 Hari</p>
                  <p className={`text-3xl text-${getTrendColor()}-900`}>
                    Rp {(analysis.predictedRevenue / 1000000).toFixed(1)}M
                  </p>
                </div>
                <div className={`p-3 bg-${getTrendColor()}-500 rounded-xl`}>
                  {getTrendIcon()}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className={`text-sm text-${getTrendColor()}-700`}>
                  Trend: {analysis.trendPercentage}
                </span>
              </div>
            </div>

            {/* Trend Direction */}
            <div className="bg-white rounded-xl p-6 border border-gray-200">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <p className="text-gray-600 text-sm mb-1">Arah Trend</p>
                  <p className="text-2xl text-gray-900">
                    {analysis.trendDirection === 'up' ? '📈 Naik' : analysis.trendDirection === 'down' ? '📉 Turun' : '➡️ Stabil'}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <div className="h-2 flex-1 bg-gray-200 rounded-full overflow-hidden">
                  <div
                    className={`h-full bg-${getTrendColor()}-500`}
                    style={{ width: `${analysis.confidence * 100}%` }}
                  />
                </div>
                <span className="text-sm text-gray-600">
                  {(analysis.confidence * 100).toFixed(0)}%
                </span>
              </div>
            </div>

            {/* Data Count */}
            <div className="bg-white rounded-xl p-6 border border-gray-200">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-gray-600 text-sm mb-1">Total Data</p>
                  <p className="text-3xl text-gray-900">{salesData.length}</p>
                </div>
                <div className="p-3 bg-gray-100 rounded-xl">
                  <Sparkles className="w-6 h-6 text-gray-600" />
                </div>
              </div>
            </div>
          </div>

          {/* AI Insight */}
          {aiInsight && (
            <div className="bg-gradient-to-br from-indigo-50 to-purple-50 rounded-xl p-6 border border-indigo-200">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-lg flex items-center justify-center flex-shrink-0">
                  <Sparkles className="w-5 h-5 text-white" />
                </div>
                <div className="flex-1">
                  <h3 className="text-indigo-900 mb-3">✨ AI Insight & Strategi</h3>
                  <div className="text-indigo-800 whitespace-pre-wrap text-sm leading-relaxed">
                    {aiInsight}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Chart Section */}
          <div className="bg-white rounded-xl p-6 border border-gray-200">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-gray-900">📈 Visualisasi Trend</h3>
              
              {/* Tab Switcher */}
              <div className="flex items-center gap-2 bg-gray-100 p-1 rounded-lg">
                <button
                  onClick={() => setActiveTab('historical')}
                  className={`px-4 py-2 rounded-lg text-sm transition-all ${
                    activeTab === 'historical'
                      ? 'bg-white text-gray-900 shadow-sm'
                      : 'text-gray-600 hover:text-gray-900'
                  }`}
                  style={{ fontWeight: 500 }}
                >
                  Historical
                </button>
                <button
                  onClick={() => setActiveTab('forecast')}
                  className={`px-4 py-2 rounded-lg text-sm transition-all ${
                    activeTab === 'forecast'
                      ? 'bg-white text-gray-900 shadow-sm'
                      : 'text-gray-600 hover:text-gray-900'
                  }`}
                  style={{ fontWeight: 500 }}
                >
                  Forecast
                </button>
              </div>
            </div>
            
            <TrendChart
              dates={analysis.chartData.dates}
              historicalSales={analysis.chartData.historicalSales}
              predictedSales={analysis.chartData.predictedSales}
              movingAverage={analysis.chartData.movingAverage}
              activeTab={activeTab}
            />
          </div>

          {/* Insight Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Rising Products */}
            <div className="bg-white rounded-xl p-6 border-l-4 border-emerald-500 shadow-sm">
              <div className="flex items-center gap-3 mb-4">
                <div className="p-2 bg-emerald-100 rounded-lg">
                  <TrendingUp className="w-5 h-5 text-emerald-600" />
                </div>
                <h3 className="text-gray-900 text-sm" style={{ fontWeight: 600 }}>Produk Naik</h3>
              </div>
              {analysis.topRisingProducts.length > 0 ? (
                <ul className="space-y-3">
                  {analysis.topRisingProducts.map((product, idx) => (
                    <li key={idx} className="flex items-center justify-between">
                      <span className="text-sm text-gray-700">{product.name}</span>
                      <span className="text-sm text-emerald-600" style={{ fontWeight: 600 }}>
                        {product.growth}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-gray-500">Belum ada data produk naik</p>
              )}
            </div>

            {/* Declining Products */}
            <div className="bg-white rounded-xl p-6 border-l-4 border-red-500 shadow-sm">
              <div className="flex items-center gap-3 mb-4">
                <div className="p-2 bg-red-100 rounded-lg">
                  <TrendingDown className="w-5 h-5 text-red-600" />
                </div>
                <h3 className="text-gray-900 text-sm" style={{ fontWeight: 600 }}>Produk Turun</h3>
              </div>
              {analysis.decliningProducts.length > 0 ? (
                <ul className="space-y-3">
                  {analysis.decliningProducts.map((product, idx) => (
                    <li key={idx} className="flex items-center justify-between">
                      <span className="text-sm text-gray-700">{product.name}</span>
                      <span className="text-sm text-red-600" style={{ fontWeight: 600 }}>
                        {product.decline}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-gray-500">Tidak ada produk turun</p>
              )}
            </div>

            {/* Stock Risk */}
            <div className="bg-white rounded-xl p-6 border-l-4 border-amber-500 shadow-sm">
              <div className="flex items-center gap-3 mb-4">
                <div className="p-2 bg-amber-100 rounded-lg">
                  <AlertTriangle className="w-5 h-5 text-amber-600" />
                </div>
                <h3 className="text-gray-900 text-sm" style={{ fontWeight: 600 }}>Risiko Stok Habis</h3>
              </div>
              {analysis.stockRisk.length > 0 ? (
                <ul className="space-y-3">
                  {analysis.stockRisk.map((risk, idx) => (
                    <li key={idx} className="flex items-center justify-between">
                      <span className="text-sm text-gray-700">{risk.product}</span>
                      <span className="text-sm text-amber-600" style={{ fontWeight: 600 }}>
                        ~{risk.daysUntilOut} hari
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-gray-500">Stok aman</p>
              )}
            </div>
          </div>

          {/* Summary */}
          <div className="bg-white rounded-xl p-6 border border-gray-200">
            <h3 className="text-gray-900 mb-4">📝 Ringkasan Analisis</h3>
            <div className="prose prose-sm max-w-none">
              <p className="text-gray-700 leading-relaxed whitespace-pre-wrap">
                {analysis.summary}
              </p>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-4">
            <button
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center gap-2 px-4 py-2 bg-white border border-gray-200 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
            >
              <Upload className="w-4 h-4" />
              <span className="text-sm">Upload Data Baru</span>
            </button>
            <input
              type="file"
              ref={fileInputRef}
              accept=".csv,.xlsx,.xls,.json"
              className="hidden"
              onChange={handleFileUpload}
            />
            
            <button
              onClick={() => toast.info('Fitur export segera hadir!')}
              className="flex items-center gap-2 px-4 py-2 bg-white border border-gray-200 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
            >
              <Download className="w-4 h-4" />
              <span className="text-sm">Export Report PDF</span>
            </button>
          </div>
        </>
      )}
    </div>
  );
}

export default TrendPage;