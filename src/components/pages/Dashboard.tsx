import { useState, useEffect } from 'react';
import { TrendingUp, TrendingDown, Package, Plus, ArrowRight, AlertTriangle, Sparkles, Instagram, RefreshCw, ShieldCheck } from 'lucide-react';
import { supabase } from '../../utils/supabase';
import { toast } from 'sonner@2.0.3';

interface DashboardProps {
  userId?: string;
  profile: any;
}

export function Dashboard({ userId, profile }: DashboardProps) {
  const [financeData, setFinanceData] = useState({ total: 0, income: 0, expense: 0, profit: 0 });
  const [criticalStock, setCriticalStock] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadDashboardData();

    // Set up real-time subscriptions
    const channel = supabase
      .channel('finance_updates')
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'finance_transactions'
      }, () => {
        loadRecentTransactions();
      })
      .subscribe();
      
    const inventoryChannel = supabase
      .channel('dashboard_inventory')
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'inventory_items'
      }, () => {
        loadInventoryData();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
      supabase.removeChannel(inventoryChannel);
    };
  }, [userId]);

  const loadDashboardData = async () => {
    setLoading(true);
    await Promise.all([loadFinanceData(), loadInventoryData()]);
    setLoading(false);
  };

  const loadFinanceData = async () => {
    try {
      if (!userId) {
        console.log('No user ID provided');
        return;
      }

      const { data, error } = await supabase
        .from('finance_transactions')
        .select('*')
        .eq('user_id', userId);

      if (error) {
        console.error('Error loading finance data:', error);
        return;
      }

      const transactions = data || [];
      const income = transactions
        .filter(t => t.tipe === 'pemasukan')
        .reduce((sum, t) => sum + Number(t.nominal), 0);
      
      const expense = transactions
        .filter(t => t.tipe === 'pengeluaran')
        .reduce((sum, t) => sum + Number(t.nominal), 0);

      setFinanceData({
        total: transactions.length,
        income,
        expense,
        profit: income - expense,
      });
    } catch (error) {
      console.error('Error in loadFinanceData:', error);
    }
  };

  const loadRecentTransactions = async () => {
    try {
      if (!userId) {
        console.log('No user ID provided');
        return;
      }

      const { data, error } = await supabase
        .from('finance_transactions')
        .select('*')
        .eq('user_id', userId);

      if (error) {
        console.error('Error loading finance data:', error);
        return;
      }

      const transactions = data || [];
      const income = transactions
        .filter(t => t.tipe === 'pemasukan')
        .reduce((sum, t) => sum + Number(t.nominal), 0);
      
      const expense = transactions
        .filter(t => t.tipe === 'pengeluaran')
        .reduce((sum, t) => sum + Number(t.nominal), 0);

      setFinanceData({
        total: transactions.length,
        income,
        expense,
        profit: income - expense,
      });
    } catch (error) {
      console.error('Error in loadRecentTransactions:', error);
    }
  };

  const loadInventoryData = async () => {
    try {
      if (!userId) {
        console.log('No user ID provided');
        return;
      }

      const { data, error } = await supabase
        .from('inventory_items')
        .select('*')
        .eq('user_id', userId);

      if (error) {
        console.error('Error loading inventory data:', error);
        return;
      }

      const items = data || [];
      const lowStock = items
        .filter(item => item.stok_saat_ini <= item.stok_minimum)
        .slice(0, 3);

      setCriticalStock(lowStock);
    } catch (error) {
      console.error('Error in loadInventoryData:', error);
    }
  };

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 0,
    }).format(value);
  };

  const stats = [
    {
      label: 'Total Pemasukan',
      value: formatCurrency(financeData.income),
      icon: TrendingUp,
      color: 'text-green-600',
      bg: 'bg-green-50',
      change: '+12%',
    },
    {
      label: 'Total Pengeluaran',
      value: formatCurrency(financeData.expense),
      icon: TrendingDown,
      color: 'text-red-600',
      bg: 'bg-red-50',
      change: '+8%',
    },
    {
      label: 'Profit/Loss',
      value: formatCurrency(financeData.profit),
      icon: financeData.profit >= 0 ? TrendingUp : TrendingDown,
      color: financeData.profit >= 0 ? 'text-blue-600' : 'text-red-600',
      bg: financeData.profit >= 0 ? 'bg-blue-50' : 'bg-red-50',
      change: financeData.profit >= 0 ? '+4%' : '-4%',
    },
    {
      label: 'Items Stok Kritis',
      value: criticalStock.length.toString(),
      icon: Package,
      color: 'text-orange-600',
      bg: 'bg-orange-50',
      change: criticalStock.length > 0 ? 'Perlu Restock' : 'Aman',
    },
  ];

  if (loading) {
    return (
      <div className="p-6 flex items-center justify-center min-h-screen">
        <div className="text-center">
          <RefreshCw className="w-8 h-8 animate-spin mx-auto mb-2 text-blue-600" />
          <p className="text-gray-600">Memuat dashboard...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="bg-gradient-to-r from-blue-600 to-purple-600 rounded-2xl p-6 text-white shadow-lg">
        <h1 className="text-2xl mb-1" style={{ fontWeight: 700 }}>
          👋 Selamat Datang{profile?.name ? `, ${profile.name}` : ''}
        </h1>
        <p className="text-blue-100">
          {profile?.business_name ? `${profile.business_name} • ` : ''}Platform UMKM dengan AI & Blockchain
        </p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((stat, index) => {
          const Icon = stat.icon;
          return (
            <div
              key={index}
              className="bg-white border border-gray-200 rounded-xl p-4 hover:shadow-md transition-shadow"
            >
              <div className="flex items-center justify-between mb-3">
                <span className="text-sm text-gray-600" style={{ fontWeight: 500 }}>{stat.label}</span>
                <div className={`p-2 rounded-lg ${stat.bg}`}>
                  <Icon className={`w-5 h-5 ${stat.color}`} />
                </div>
              </div>
              <div className={`text-2xl mb-1 ${stat.color}`} style={{ fontWeight: 700 }}>
                {stat.value}
              </div>
              <div className="text-xs text-gray-500">{stat.change}</div>
            </div>
          );
        })}
      </div>

      {/* Critical Stock Alert */}
      {criticalStock.length > 0 && (
        <div className="bg-orange-50 border border-orange-200 rounded-xl p-4">
          <div className="flex items-center gap-2 mb-3">
            <AlertTriangle className="w-5 h-5 text-orange-600" />
            <h3 className="text-orange-900" style={{ fontWeight: 600 }}>Peringatan Stok Kritis</h3>
          </div>
          <div className="space-y-2">
            {criticalStock.map((item, index) => (
              <div key={index} className="flex items-center justify-between bg-white rounded-lg p-3">
                <div>
                  <p className="text-gray-900" style={{ fontWeight: 500 }}>{item.nama_barang}</p>
                  <p className="text-sm text-gray-600">
                    Stok: {item.stok_saat_ini} {item.satuan} (Min: {item.stok_minimum})
                  </p>
                </div>
                <span className="px-3 py-1 bg-orange-100 text-orange-700 rounded-full text-sm" style={{ fontWeight: 500 }}>
                  Perlu Restock
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Quick Actions */}
      <div className="bg-white border border-gray-200 rounded-xl p-6">
        <h3 className="mb-4" style={{ fontWeight: 600 }}>Quick Actions</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <QuickActionCard
            title="Tambah Transaksi"
            description="Catat pemasukan atau pengeluaran"
            icon={Plus}
            color="bg-green-600"
          />
          <QuickActionCard
            title="Kelola Inventory"
            description="Update stok barang"
            icon={Package}
            color="bg-blue-600"
          />
          <QuickActionCard
            title="AI Assistant"
            description="Tanya chatbot keuangan"
            icon={Sparkles}
            color="bg-purple-600"
          />
          <QuickActionCard
            title="Social Media AI"
            description="Generate konten marketing"
            icon={Instagram}
            color="bg-pink-600"
          />
        </div>
      </div>

      {/* Features Overview */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-white border border-gray-200 rounded-xl p-6">
          <h3 className="mb-3" style={{ fontWeight: 600 }}>🤖 AI Features</h3>
          <ul className="space-y-2 text-sm text-gray-600">
            <li className="flex items-center gap-2">
              <span className="w-2 h-2 bg-green-500 rounded-full"></span>
              Triple AI Failover (Groq → LLM7 → OpenAI)
            </li>
            <li className="flex items-center gap-2">
              <span className="w-2 h-2 bg-green-500 rounded-full"></span>
              Financial Analysis & Forecasting
            </li>
            <li className="flex items-center gap-2">
              <span className="w-2 h-2 bg-green-500 rounded-full"></span>
              Inventory Predictions
            </li>
            <li className="flex items-center gap-2">
              <span className="w-2 h-2 bg-green-500 rounded-full"></span>
              Social Media Content Generator
            </li>
          </ul>
        </div>

        <div className="bg-white border border-gray-200 rounded-xl p-6">
          <h3 className="mb-3" style={{ fontWeight: 600 }}>🔐 Trust & Security</h3>
          <ul className="space-y-2 text-sm text-gray-600">
            <li className="flex items-center gap-2">
              <span className="w-2 h-2 bg-blue-500 rounded-full"></span>
              Blockchain Ledger (Immutable)
            </li>
            <li className="flex items-center gap-2">
              <span className="w-2 h-2 bg-blue-500 rounded-full"></span>
              Supplier Verification
            </li>
            <li className="flex items-center gap-2">
              <span className="w-2 h-2 bg-blue-500 rounded-full"></span>
              Invoice Fraud Detection
            </li>
            <li className="flex items-center gap-2">
              <span className="w-2 h-2 bg-blue-500 rounded-full"></span>
              QR Supply Chain Tracking
            </li>
          </ul>
        </div>
      </div>

      {/* Real-time Status Indicator */}
      <div className="bg-gradient-to-r from-green-50 to-emerald-50 border border-green-200 rounded-xl p-4">
        <div className="flex items-center gap-3">
          <div className="w-3 h-3 bg-green-500 rounded-full animate-pulse"></div>
          <div>
            <p className="text-green-900" style={{ fontWeight: 600 }}>Real-time Sync Active</p>
            <p className="text-sm text-green-700">
              Data tersinkronisasi otomatis dengan cloud • Multi-device ready
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

// Quick Action Card Component
interface QuickActionCardProps {
  title: string;
  description: string;
  icon: any;
  color: string;
}

function QuickActionCard({ title, description, icon: Icon, color }: QuickActionCardProps) {
  return (
    <div className="flex items-center gap-4 p-4 border border-gray-200 rounded-xl hover:border-blue-300 hover:bg-blue-50 transition-all cursor-not-allowed opacity-60">
      <div className={`p-3 rounded-xl ${color} text-white`}>
        <Icon className="w-6 h-6" />
      </div>
      <div className="flex-1">
        <h4 className="text-gray-900" style={{ fontWeight: 600 }}>
          {title}
        </h4>
        <p className="text-sm text-gray-600">{description}</p>
      </div>
      <ArrowRight className="w-5 h-5 text-gray-400" />
    </div>
  );
}
