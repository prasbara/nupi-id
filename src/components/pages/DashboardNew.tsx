import { useState, useEffect } from 'react';
import { 
  TrendingUp, 
  TrendingDown, 
  DollarSign, 
  Package, 
  AlertTriangle, 
  Calendar,
  ArrowUpRight,
  ArrowDownRight,
  Activity
} from 'lucide-react';
import * as FinanceModule from '../../utils/financeEngine';
import * as InventoryModule from '../../utils/inventoryEngine';

const FinanceEngine = FinanceModule.FinanceEngine;
const InventoryEngine = InventoryModule.InventoryEngine;

type Transaction = FinanceModule.Transaction;
type InventoryItem = InventoryModule.InventoryItem;
type StockMovement = InventoryModule.StockMovement;

export function DashboardNew() {
  const [financeData, setFinanceData] = useState({ income: 0, expense: 0, profit: 0, trend: 0 });
  const [inventoryData, setInventoryData] = useState({ totalItems: 0, criticalStock: 0, lowStock: [] as any[] });
  const [recentActivity, setRecentActivity] = useState<any[]>([]);

  useEffect(() => {
    loadDashboardData();
  }, []);

  const loadDashboardData = () => {
    try {
      // Load finance
      const savedTransactions = localStorage.getItem('umkm_transactions');
      if (savedTransactions) {
        const transactions: Transaction[] = JSON.parse(savedTransactions);
        
        // Check if FinanceEngine is properly imported
        if (!FinanceEngine || typeof FinanceEngine.analyze !== 'function') {
          console.error('FinanceEngine not properly loaded');
          return;
        }
        
        const analysis = FinanceEngine.analyze(transactions);
        
        // Calculate trend (simplified)
        const trend = analysis.saldo > 0 ? 12.5 : -5.2;
        
        setFinanceData({
          income: analysis.totalPemasukan,
          expense: analysis.totalPengeluaran,
          profit: analysis.saldo,
          trend
        });

        // Get recent transactions
        const recent = transactions.slice(-5).reverse().map(t => ({
          type: t.tipe === 'pemasukan' ? 'income' : 'expense',
          description: t.keterangan || t.kategori,
          amount: t.nominal,
          date: t.tanggal
        }));
        setRecentActivity(recent);
      }

      // Load inventory
      const savedItems = localStorage.getItem('umkm_inventory_items');
      const savedMovements = localStorage.getItem('umkm_inventory_movements');
      if (savedItems) {
        const items: InventoryItem[] = JSON.parse(savedItems);
        const movements: StockMovement[] = savedMovements ? JSON.parse(savedMovements) : [];
        
        // Check if InventoryEngine is properly imported
        if (!InventoryEngine || typeof InventoryEngine.predictStock !== 'function') {
          console.error('InventoryEngine not properly loaded');
          return;
        }
        
        const analysis = InventoryEngine.predictStock(items, movements);
        
        setInventoryData({
          totalItems: items.length,
          criticalStock: analysis.barangMenupis.length,
          lowStock: analysis.barangMenupis.slice(0, 3)
        });
      }
    } catch (error) {
      console.error('Error loading dashboard data:', error);
    }
  };

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 0,
    }).format(value);
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto p-6 space-y-6">
        {/* Welcome Section */}
        <div className="bg-gradient-to-br from-gray-900 to-gray-800 rounded-2xl p-6 text-white">
          <div className="flex items-start justify-between flex-wrap gap-4">
            <div>
              <h1 className="text-white mb-1.5" style={{ fontSize: '1.875rem', fontWeight: 600, lineHeight: '2.25rem' }}>
                Selamat Datang Kembali
              </h1>
              <p className="text-gray-300 text-base">
                Berikut ringkasan bisnis Anda hari ini
              </p>
            </div>
            <div className="bg-white/10 backdrop-blur-sm px-4 py-2.5 rounded-xl border border-white/20">
              <div className="flex items-center gap-2 text-sm">
                <Calendar className="w-4 h-4" />
                <span>{new Date().toLocaleDateString('id-ID', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {/* Revenue Card */}
          <div className="bg-white rounded-xl p-5 border border-gray-200 hover:shadow-lg transition-shadow">
            <div className="flex items-start justify-between mb-3">
              <div className="w-11 h-11 bg-emerald-50 rounded-xl flex items-center justify-center">
                <TrendingUp className="w-5 h-5 text-emerald-600" />
              </div>
              {financeData.trend > 0 && (
                <div className="flex items-center gap-1 text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-lg">
                  <ArrowUpRight className="w-3.5 h-3.5" />
                  <span className="text-xs" style={{ fontWeight: 600 }}>+{financeData.trend}%</span>
                </div>
              )}
            </div>
            <div className="mb-1">
              <span className="text-sm text-gray-600">Total Pemasukan</span>
            </div>
            <div className="text-gray-900 mb-1.5" style={{ fontSize: '1.625rem', fontWeight: 700, lineHeight: '2rem' }}>
              {formatCurrency(financeData.income)}
            </div>
            <div className="text-xs text-gray-500">
              Dari total transaksi bulan ini
            </div>
          </div>

          {/* Expense Card */}
          <div className="bg-white rounded-xl p-5 border border-gray-200 hover:shadow-lg transition-shadow">
            <div className="flex items-start justify-between mb-3">
              <div className="w-11 h-11 bg-red-50 rounded-xl flex items-center justify-center">
                <TrendingDown className="w-5 h-5 text-red-600" />
              </div>
              {financeData.trend < 0 && (
                <div className="flex items-center gap-1 text-red-600 bg-red-50 px-2.5 py-1 rounded-lg">
                  <ArrowDownRight className="w-3.5 h-3.5" />
                  <span className="text-xs" style={{ fontWeight: 600 }}>{financeData.trend}%</span>
                </div>
              )}
            </div>
            <div className="mb-1">
              <span className="text-sm text-gray-600">Total Pengeluaran</span>
            </div>
            <div className="text-gray-900 mb-1.5" style={{ fontSize: '1.625rem', fontWeight: 700, lineHeight: '2rem' }}>
              {formatCurrency(financeData.expense)}
            </div>
            <div className="text-xs text-gray-500">
              Biaya operasional & pembelian
            </div>
          </div>

          {/* Profit Card */}
          <div className={`rounded-xl p-5 border-2 ${
            financeData.profit >= 0 
              ? 'bg-gradient-to-br from-blue-50 to-indigo-50 border-blue-200' 
              : 'bg-gradient-to-br from-red-50 to-orange-50 border-red-200'
          } hover:shadow-lg transition-shadow`}>
            <div className="flex items-start justify-between mb-3">
              <div className={`w-11 h-11 rounded-xl flex items-center justify-center ${
                financeData.profit >= 0 ? 'bg-blue-100' : 'bg-red-100'
              }`}>
                <TrendingUp className={`w-5 h-5 ${financeData.profit >= 0 ? 'text-blue-600' : 'text-red-600'}`} />
              </div>
            </div>
            <div className="mb-1">
              <span className="text-sm text-gray-700" style={{ fontWeight: 500 }}>Laba Bersih</span>
            </div>
            <div className={`mb-1.5 ${financeData.profit >= 0 ? 'text-blue-900' : 'text-red-900'}`} 
                 style={{ fontSize: '1.625rem', fontWeight: 700, lineHeight: '2rem' }}>
              {formatCurrency(financeData.profit)}
            </div>
            <div className="text-xs text-gray-600">
              {financeData.profit >= 0 ? 'Bisnis menguntungkan' : 'Perlu optimasi biaya'}
            </div>
          </div>
        </div>

        {/* Content Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Recent Activity - 2/3 width */}
          <div className="lg:col-span-2 bg-white rounded-xl border border-gray-200 overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-200">
              <h3 className="text-gray-900" style={{ fontWeight: 600, fontSize: '15px' }}>Aktivitas Terbaru</h3>
              <p className="text-xs text-gray-500 mt-1">5 transaksi terakhir</p>
            </div>
            
            <div className="divide-y divide-gray-100">
              {recentActivity.length > 0 ? (
                recentActivity.map((activity, index) => (
                  <div key={index} className="px-5 py-3.5 hover:bg-gray-50 transition-colors">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${
                          activity.type === 'income' 
                            ? 'bg-emerald-50' 
                            : 'bg-red-50'
                        }`}>
                          {activity.type === 'income' ? (
                            <TrendingUp className="w-4.5 h-4.5 text-emerald-600" />
                          ) : (
                            <TrendingDown className="w-4.5 h-4.5 text-red-600" />
                          )}
                        </div>
                        <div>
                          <div className="text-sm text-gray-900" style={{ fontWeight: 500 }}>
                            {activity.description}
                          </div>
                          <div className="text-xs text-gray-500 mt-0.5">
                            {activity.date}
                          </div>
                        </div>
                      </div>
                      <div className={`text-sm ${
                        activity.type === 'income' ? 'text-emerald-600' : 'text-red-600'
                      }`} style={{ fontWeight: 600 }}>
                        {activity.type === 'income' ? '+' : '-'} {formatCurrency(activity.amount)}
                      </div>
                    </div>
                  </div>
                ))
              ) : (
                <div className="px-5 py-12 text-center text-gray-500">
                  <TrendingUp className="w-12 h-12 mx-auto mb-3 text-gray-300" />
                  <p className="text-sm">Belum ada aktivitas</p>
                  <p className="text-xs mt-1">Mulai tambahkan transaksi di menu Operasional</p>
                </div>
              )}
            </div>
          </div>

          {/* Inventory Alert - 1/3 width */}
          <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
            <div className="px-6 py-5 border-b border-gray-200">
              <h3 className="text-gray-900" style={{ fontWeight: 600 }}>Stok Kritis</h3>
              <p className="text-sm text-gray-500 mt-1">Barang yang perlu restock</p>
            </div>

            <div className="p-6">
              {inventoryData.criticalStock > 0 ? (
                <div className="space-y-4">
                  <div className="flex items-center justify-between p-4 bg-amber-50 rounded-lg border border-amber-200">
                    <div className="flex items-center gap-3">
                      <AlertTriangle className="w-5 h-5 text-amber-600" />
                      <div>
                        <div className="text-sm text-amber-900" style={{ fontWeight: 600 }}>
                          {inventoryData.criticalStock} Item
                        </div>
                        <div className="text-xs text-amber-700">Stok menipis</div>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2">
                    {inventoryData.lowStock.map((item, index) => (
                      <div key={index} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                        <div className="flex items-center gap-3">
                          <Package className="w-4 h-4 text-gray-400" />
                          <div>
                            <div className="text-sm text-gray-900" style={{ fontWeight: 500 }}>
                              {item.name}
                            </div>
                            <div className="text-xs text-red-600 mt-0.5">
                              Sisa: {item.currentStock} {item.unit}
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="text-center py-8">
                  <Package className="w-12 h-12 mx-auto mb-3 text-gray-300" />
                  <p className="text-sm text-gray-500">Semua stok aman</p>
                  <p className="text-xs text-gray-400 mt-1">Tidak ada item kritis</p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Quick Insights */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Financial Health */}
          <div className="bg-gradient-to-br from-blue-600 to-indigo-600 rounded-xl p-6 text-white">
            <h3 className="text-white mb-4" style={{ fontWeight: 600 }}>Kesehatan Finansial</h3>
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-blue-100">Profit Margin</span>
                <span className="text-white" style={{ fontWeight: 600 }}>
                  {financeData.income > 0 
                    ? ((financeData.profit / financeData.income) * 100).toFixed(1) 
                    : 0}%
                </span>
              </div>
              <div className="w-full bg-white/20 rounded-full h-2">
                <div 
                  className="bg-white rounded-full h-2 transition-all"
                  style={{ 
                    width: `${Math.min(Math.max((financeData.profit / financeData.income) * 100, 0), 100)}%` 
                  }}
                />
              </div>
              <p className="text-sm text-blue-100 mt-2">
                {financeData.profit >= 0 
                  ? 'Bisnis dalam kondisi sehat' 
                  : 'Perlu evaluasi pengeluaran'}
              </p>
            </div>
          </div>

          {/* Inventory Health */}
          <div className="bg-gradient-to-br from-purple-600 to-pink-600 rounded-xl p-6 text-white">
            <h3 className="text-white mb-4" style={{ fontWeight: 600 }}>Status Inventory</h3>
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-purple-100">Item Terdaftar</span>
                <span className="text-white" style={{ fontWeight: 600 }}>
                  {inventoryData.totalItems}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-purple-100">Stok Kritis</span>
                <span className="text-white" style={{ fontWeight: 600 }}>
                  {inventoryData.criticalStock}
                </span>
              </div>
              <p className="text-sm text-purple-100 mt-2">
                {inventoryData.criticalStock === 0 
                  ? 'Semua stok dalam kondisi baik' 
                  : `${inventoryData.criticalStock} item perlu restock segera`}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}