import { useState, useEffect, useRef } from 'react';
import { Plus, TrendingUp, TrendingDown, DollarSign, Download, Sparkles, Upload, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '../../utils/supabase';
import { FinanceChart } from '../charts/FinanceChart';
import { queryFinanceAI } from '../../utils/groqClient';
import { Breadcrumb } from '../ui/Breadcrumb';

interface Transaction {
  id?: string;
  tanggal: string;
  kategori: string;
  tipe: 'pemasukan' | 'pengeluaran';
  nominal: number;
  keterangan?: string;
  created_at?: string;
}

interface FinanceAnalysis {
  totalPemasukan: number;
  totalPengeluaran: number;
  saldo: number;
  categoryBreakdown: Record<string, number>;
}

export function FinancePage() {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [formData, setFormData] = useState({
    tanggal: new Date().toISOString().split('T')[0],
    kategori: '',
    tipe: 'pengeluaran' as 'pemasukan' | 'pengeluaran',
    nominal: '',
    keterangan: '',
  });
  const [analysis, setAnalysis] = useState<FinanceAnalysis>({
    totalPemasukan: 0,
    totalPengeluaran: 0,
    saldo: 0,
    categoryBreakdown: {}
  });
  const [aiInsight, setAiInsight] = useState('');
  const [loadingAI, setLoadingAI] = useState(false);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Load transactions from Supabase
  useEffect(() => {
    loadTransactions();
    
    // Set up real-time subscription
    const channel = supabase
      .channel('finance_realtime')
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'finance_transactions'
      }, (payload) => {
        loadTransactions();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const loadTransactions = async () => {
    try {
      setLoading(true);
      const { data: { user } } = await supabase.auth.getUser();
      
      if (!user) {
        console.log('No user logged in');
        setLoading(false);
        return;
      }

      const { data, error } = await supabase
        .from('finance_transactions')
        .select('*')
        .eq('user_id', user.id)
        .order('tanggal', { ascending: false });

      if (error) {
        console.error('Error loading transactions:', error);
        toast.error('Gagal memuat data transaksi');
        return;
      }

      setTransactions(data || []);
      calculateAnalysis(data || []);
    } catch (error) {
      console.error('Error in loadTransactions:', error);
      toast.error('Terjadi kesalahan saat memuat data');
    } finally {
      setLoading(false);
    }
  };

  const calculateAnalysis = (txs: Transaction[]) => {
    const pemasukan = txs
      .filter(t => t.tipe === 'pemasukan')
      .reduce((sum, t) => sum + Number(t.nominal), 0);

    const pengeluaran = txs
      .filter(t => t.tipe === 'pengeluaran')
      .reduce((sum, t) => sum + Number(t.nominal), 0);

    const categoryBreakdown: Record<string, number> = {};
    txs.forEach(t => {
      if (!categoryBreakdown[t.kategori]) {
        categoryBreakdown[t.kategori] = 0;
      }
      categoryBreakdown[t.kategori] += Number(t.nominal);
    });

    setAnalysis({
      totalPemasukan: pemasukan,
      totalPengeluaran: pengeluaran,
      saldo: pemasukan - pengeluaran,
      categoryBreakdown
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.kategori || !formData.nominal) {
      toast.error('Mohon lengkapi kategori dan nominal');
      return;
    }

    try {
      const { data: { user } } = await supabase.auth.getUser();
      
      if (!user) {
        toast.error('Anda harus login terlebih dahulu');
        return;
      }

      const newTransaction = {
        user_id: user.id,
        tanggal: formData.tanggal,
        kategori: formData.kategori,
        tipe: formData.tipe,
        nominal: parseFloat(formData.nominal),
        keterangan: formData.keterangan || null,
      };

      const { data, error } = await supabase
        .from('finance_transactions')
        .insert([newTransaction])
        .select()
        .single();

      if (error) {
        console.error('Error creating transaction:', error);
        toast.error('Gagal menambahkan transaksi');
        return;
      }

      toast.success('Transaksi berhasil ditambahkan!', {
        description: `${formData.tipe === 'pemasukan' ? 'Pemasukan' : 'Pengeluaran'} Rp ${parseFloat(formData.nominal).toLocaleString('id-ID')}`
      });

      // Reset form
      setFormData({
        tanggal: new Date().toISOString().split('T')[0],
        kategori: '',
        tipe: 'pengeluaran',
        nominal: '',
        keterangan: '',
      });

      // Reload will happen automatically via real-time subscription
    } catch (error) {
      console.error('Error in handleSubmit:', error);
      toast.error('Terjadi kesalahan');
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Hapus transaksi ini?')) return;

    try {
      const { error } = await supabase
        .from('finance_transactions')
        .delete()
        .eq('id', id);

      if (error) {
        console.error('Error deleting transaction:', error);
        toast.error('Gagal menghapus transaksi');
        return;
      }

      toast.success('Transaksi berhasil dihapus');
      // Reload will happen automatically via real-time subscription
    } catch (error) {
      console.error('Error in handleDelete:', error);
      toast.error('Terjadi kesalahan');
    }
  };

  const handleAIAnalysis = async () => {
    if (transactions.length === 0) {
      setAiInsight('Belum ada data transaksi untuk dianalisis. Tambahkan transaksi terlebih dahulu.');
      return;
    }

    setLoadingAI(true);
    try {
      const response = await queryFinanceAI(
        transactions,
        'Analisis keuangan saya dan berikan insight serta rekomendasi'
      );
      setAiInsight(response);
    } catch (error) {
      setAiInsight('Terjadi kesalahan saat menganalisis. Silakan coba lagi.');
      toast.error('Gagal melakukan analisis AI');
    } finally {
      setLoadingAI(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    toast.info('Memproses file...', { description: 'Mohon tunggu sebentar' });

    try {
      const reader = new FileReader();
      
      reader.onload = async (event) => {
        const content = event.target?.result;
        let parsedData: any[] = [];
        
        try {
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

          // Normalize data
          const { data: { user } } = await supabase.auth.getUser();
          if (!user) {
            toast.error('Anda harus login terlebih dahulu');
            return;
          }

          const normalizedTransactions = parsedData.map((row: any) => ({
            user_id: user.id,
            tanggal: row.tanggal || row.Tanggal || row.date || row.Date || new Date().toISOString().split('T')[0],
            kategori: row.kategori || row.Kategori || row.category || row.Category || 'Lainnya',
            tipe: (row.tipe || row.Tipe || row.type || row.Type || 'pengeluaran').toLowerCase(),
            nominal: parseFloat(row.nominal || row.Nominal || row.amount || row.Amount || '0'),
            keterangan: row.keterangan || row.Keterangan || row.description || row.Description || null,
          })).filter((t: any) => t.nominal > 0);

          if (normalizedTransactions.length === 0) {
            toast.error('Tidak ada data valid yang ditemukan');
            return;
          }

          // Bulk insert
          const { error } = await supabase
            .from('finance_transactions')
            .insert(normalizedTransactions);

          if (error) {
            console.error('Error bulk importing:', error);
            toast.error('Gagal mengimpor data');
            return;
          }

          toast.success(`Berhasil mengimpor ${normalizedTransactions.length} transaksi!`);
          
          // Reset file input
          if (fileInputRef.current) {
            fileInputRef.current.value = '';
          }
        } catch (parseError) {
          console.error('Error parsing file:', parseError);
          toast.error('Format file tidak valid');
        }
      };

      if (file.name.endsWith('.csv') || file.name.endsWith('.json')) {
        reader.readAsText(file);
      } else {
        reader.readAsBinaryString(file);
      }
    } catch (error) {
      console.error('Error in handleFileUpload:', error);
      toast.error('Terjadi kesalahan saat mengupload file');
    } finally {
      setUploading(false);
    }
  };

  const handleDownloadTemplate = () => {
    const template = `tanggal,kategori,tipe,nominal,keterangan
2024-12-01,Penjualan,pemasukan,500000,Penjualan produk A
2024-12-02,Bahan Baku,pengeluaran,200000,Pembelian bahan
2024-12-03,Gaji Karyawan,pengeluaran,1000000,Gaji bulan Desember`;

    const blob = new Blob([template], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'template-transaksi.csv';
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Template berhasil diunduh');
  };

  const kategoriOptions = [
    'Bahan Baku',
    'Gaji Karyawan',
    'Sewa Tempat',
    'Listrik & Air',
    'Marketing',
    'Packaging',
    'Transport',
    'Penjualan',
    'Lainnya',
  ];

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 0,
    }).format(value);
  };

  if (loading) {
    return (
      <div className="p-6 flex items-center justify-center min-h-screen">
        <div className="text-center">
          <RefreshCw className="w-8 h-8 animate-spin mx-auto mb-2 text-blue-600" />
          <p className="text-gray-600">Memuat data keuangan...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      {/* Breadcrumb */}
      <Breadcrumb items={[{ label: 'Keuangan', href: '#' }]} />

      {/* Header */}
      <div className="bg-gradient-to-r from-green-600 to-emerald-600 rounded-2xl p-6 text-white shadow-lg">
        <h1 className="text-2xl font-bold mb-1">💰 Manajemen Keuangan</h1>
        <p className="text-green-100">Kelola pemasukan dan pengeluaran bisnis Anda</p>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white border border-gray-200 rounded-xl p-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm text-gray-600">Total Pemasukan</span>
            <TrendingUp className="w-5 h-5 text-green-600" />
          </div>
          <div className="text-2xl font-bold text-green-600">
            {formatCurrency(analysis.totalPemasukan)}
          </div>
        </div>

        <div className="bg-white border border-gray-200 rounded-xl p-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm text-gray-600">Total Pengeluaran</span>
            <TrendingDown className="w-5 h-5 text-red-600" />
          </div>
          <div className="text-2xl font-bold text-red-600">
            {formatCurrency(analysis.totalPengeluaran)}
          </div>
        </div>

        <div className="bg-white border border-gray-200 rounded-xl p-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm text-gray-600">Saldo</span>
            <DollarSign className="w-5 h-5 text-blue-600" />
          </div>
          <div className={`text-2xl font-bold ${analysis.saldo >= 0 ? 'text-blue-600' : 'text-red-600'}`}>
            {formatCurrency(analysis.saldo)}
          </div>
        </div>
      </div>

      {/* Chart */}
      {transactions.length > 0 && (
        <div className="bg-white border border-gray-200 rounded-xl p-6">
          <h3 className="font-semibold mb-4">Grafik Keuangan</h3>
          <FinanceChart transactions={transactions} />
        </div>
      )}

      {/* Add Transaction Form */}
      <div className="bg-white border border-gray-200 rounded-xl p-6">
        <div className="flex items-center gap-2 mb-4">
          <Plus className="w-5 h-5 text-blue-600" />
          <h3 className="font-semibold">Tambah Transaksi</h3>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Tanggal
              </label>
              <input
                type="date"
                value={formData.tanggal}
                onChange={(e) => setFormData({ ...formData, tanggal: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Kategori
              </label>
              <select
                value={formData.kategori}
                onChange={(e) => setFormData({ ...formData, kategori: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                required
              >
                <option value="">Pilih kategori</option>
                {kategoriOptions.map((kat) => (
                  <option key={kat} value={kat}>{kat}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Tipe
              </label>
              <select
                value={formData.tipe}
                onChange={(e) => setFormData({ ...formData, tipe: e.target.value as 'pemasukan' | 'pengeluaran' })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                required
              >
                <option value="pemasukan">Pemasukan</option>
                <option value="pengeluaran">Pengeluaran</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Nominal (Rp)
              </label>
              <input
                type="number"
                value={formData.nominal}
                onChange={(e) => setFormData({ ...formData, nominal: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="0"
                min="0"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Keterangan (opsional)
            </label>
            <input
              type="text"
              value={formData.keterangan}
              onChange={(e) => setFormData({ ...formData, keterangan: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="Catatan transaksi"
            />
          </div>

          <button
            type="submit"
            className="w-full bg-blue-600 text-white py-2 px-4 rounded-lg hover:bg-blue-700 transition-colors font-medium"
          >
            Tambah Transaksi
          </button>
        </form>
      </div>

      {/* Import/Export */}
      <div className="bg-white border border-gray-200 rounded-xl p-6">
        <h3 className="font-semibold mb-4">Import / Export Data</h3>
        <div className="flex flex-wrap gap-3">
          <button
            onClick={handleDownloadTemplate}
            className="flex items-center gap-2 px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
          >
            <Download className="w-4 h-4" />
            Download Template
          </button>

          <label className={`flex items-center gap-2 px-4 py-2 border border-blue-600 text-blue-600 rounded-lg hover:bg-blue-50 transition-colors cursor-pointer ${uploading ? 'opacity-50' : ''}`}>
            <Upload className="w-4 h-4" />
            {uploading ? 'Mengupload...' : 'Import CSV/Excel'}
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,.xlsx,.xls,.json"
              onChange={handleFileUpload}
              className="hidden"
              disabled={uploading}
            />
          </label>
        </div>
      </div>

      {/* AI Analysis */}
      <div className="bg-gradient-to-br from-purple-50 to-pink-50 border border-purple-200 rounded-xl p-6">
        <div className="flex items-center gap-2 mb-4">
          <Sparkles className="w-5 h-5 text-purple-600" />
          <h3 className="font-semibold">AI Financial Insights</h3>
        </div>

        <button
          onClick={handleAIAnalysis}
          disabled={loadingAI || transactions.length === 0}
          className="mb-4 bg-purple-600 text-white px-4 py-2 rounded-lg hover:bg-purple-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {loadingAI ? 'Menganalisis...' : 'Dapatkan Insight AI'}
        </button>

        {aiInsight && (
          <div className="bg-white rounded-lg p-4 prose prose-sm max-w-none">
            <p className="whitespace-pre-wrap">{aiInsight}</p>
          </div>
        )}
      </div>

      {/* Transactions List */}
      <div className="bg-white border border-gray-200 rounded-xl p-6">
        <h3 className="font-semibold mb-4">Riwayat Transaksi ({transactions.length})</h3>
        
        {transactions.length === 0 ? (
          <div className="text-center py-8 text-gray-500">
            <DollarSign className="w-12 h-12 mx-auto mb-2 opacity-50" />
            <p>Belum ada transaksi. Mulai tambahkan transaksi Anda!</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-gray-200">
                  <th className="text-left py-3 px-4 text-sm font-semibold text-gray-700">Tanggal</th>
                  <th className="text-left py-3 px-4 text-sm font-semibold text-gray-700">Kategori</th>
                  <th className="text-left py-3 px-4 text-sm font-semibold text-gray-700">Tipe</th>
                  <th className="text-right py-3 px-4 text-sm font-semibold text-gray-700">Nominal</th>
                  <th className="text-left py-3 px-4 text-sm font-semibold text-gray-700">Keterangan</th>
                  <th className="text-center py-3 px-4 text-sm font-semibold text-gray-700">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {transactions.map((transaction) => (
                  <tr key={transaction.id} className="border-b border-gray-100 hover:bg-gray-50">
                    <td className="py-3 px-4 text-sm">
                      {new Date(transaction.tanggal).toLocaleDateString('id-ID')}
                    </td>
                    <td className="py-3 px-4 text-sm">{transaction.kategori}</td>
                    <td className="py-3 px-4">
                      <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${
                        transaction.tipe === 'pemasukan'
                          ? 'bg-green-100 text-green-700'
                          : 'bg-red-100 text-red-700'
                      }`}>
                        {transaction.tipe === 'pemasukan' ? 'Pemasukan' : 'Pengeluaran'}
                      </span>
                    </td>
                    <td className={`py-3 px-4 text-sm text-right font-medium ${
                      transaction.tipe === 'pemasukan' ? 'text-green-600' : 'text-red-600'
                    }`}>
                      {formatCurrency(transaction.nominal)}
                    </td>
                    <td className="py-3 px-4 text-sm text-gray-600">
                      {transaction.keterangan || '-'}
                    </td>
                    <td className="py-3 px-4 text-center">
                      <button
                        onClick={() => handleDelete(transaction.id!)}
                        className="text-red-600 hover:text-red-700 text-sm font-medium"
                      >
                        Hapus
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

export default FinancePage;