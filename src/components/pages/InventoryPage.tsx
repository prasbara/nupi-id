import { useState, useEffect } from 'react';
import { Plus, Package, AlertTriangle, TrendingDown, Sparkles, RefreshCw, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '../../utils/supabase';
import { queryInventoryAI } from '../../utils/groqClient';
import { InventoryMatePage } from './InventoryMatePage';

interface InventoryItem {
  id?: string;
  nama_barang: string;
  kategori: string;
  stok_saat_ini: number;
  stok_minimum: number;
  harga_satuan: number;
  satuan: string;
  created_at?: string;
}

interface InventoryMovement {
  id?: string;
  item_id: string;
  tanggal: string;
  tipe: 'masuk' | 'keluar';
  qty: number;
  keterangan?: string;
  created_at?: string;
}

export function InventoryPage() {
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [movements, setMovements] = useState<InventoryMovement[]>([]);
  const [activeTab, setActiveTab] = useState<'overview' | 'add-item' | 'movement' | 'inventorymate'>('overview');
  const [loading, setLoading] = useState(true);
  const [loadingAI, setLoadingAI] = useState(false);
  const [aiInsight, setAiInsight] = useState('');

  const [itemForm, setItemForm] = useState({
    nama_barang: '',
    kategori: '',
    stok_saat_ini: '',
    stok_minimum: '',
    harga_satuan: '',
    satuan: '',
  });

  const [movementForm, setMovementForm] = useState({
    item_id: '',
    tanggal: new Date().toISOString().split('T')[0],
    tipe: 'keluar' as 'masuk' | 'keluar',
    qty: '',
    keterangan: '',
  });

  useEffect(() => {
    loadData();

    // Real-time subscription for items
    const itemsChannel = supabase
      .channel('inventory_items_changes')
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'inventory_items'
      }, () => {
        console.log('Inventory items changed');
        loadData();
      })
      .subscribe();

    // Real-time subscription for movements
    const movementsChannel = supabase
      .channel('inventory_movements_changes')
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'inventory_movements'
      }, () => {
        console.log('Inventory movements changed');
        loadData();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(itemsChannel);
      supabase.removeChannel(movementsChannel);
    };
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      const { data: { user } } = await supabase.auth.getUser();

      if (!user) {
        console.log('No user logged in');
        setLoading(false);
        return;
      }

      // Load items
      const { data: itemsData, error: itemsError } = await supabase
        .from('inventory_items')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });

      if (itemsError) {
        console.error('Error loading items:', itemsError);
        toast.error('Gagal memuat data inventory');
      } else {
        setItems(itemsData || []);
      }

      // Load movements
      const { data: movementsData, error: movementsError } = await supabase
        .from('inventory_movements')
        .select('*')
        .eq('user_id', user.id)
        .order('tanggal', { ascending: false })
        .limit(100);

      if (movementsError) {
        console.error('Error loading movements:', movementsError);
      } else {
        setMovements(movementsData || []);
      }
    } catch (error) {
      console.error('Error in loadData:', error);
      toast.error('Terjadi kesalahan saat memuat data');
    } finally {
      setLoading(false);
    }
  };

  const handleAddItem = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!itemForm.nama_barang || !itemForm.kategori || !itemForm.satuan) {
      toast.error('Mohon lengkapi semua field yang diperlukan');
      return;
    }

    try {
      const { data: { user } } = await supabase.auth.getUser();

      if (!user) {
        toast.error('Anda harus login terlebih dahulu');
        return;
      }

      const newItem = {
        user_id: user.id,
        nama_barang: itemForm.nama_barang,
        kategori: itemForm.kategori,
        stok_saat_ini: parseInt(itemForm.stok_saat_ini) || 0,
        stok_minimum: parseInt(itemForm.stok_minimum) || 0,
        harga_satuan: parseFloat(itemForm.harga_satuan) || 0,
        satuan: itemForm.satuan,
      };

      const { error } = await supabase
        .from('inventory_items')
        .insert([newItem]);

      if (error) {
        console.error('Error adding item:', error);
        toast.error('Gagal menambahkan barang');
        return;
      }

      toast.success('Barang berhasil ditambahkan!');

      // Reset form
      setItemForm({
        nama_barang: '',
        kategori: '',
        stok_saat_ini: '',
        stok_minimum: '',
        harga_satuan: '',
        satuan: '',
      });

      setActiveTab('overview');
    } catch (error) {
      console.error('Error in handleAddItem:', error);
      toast.error('Terjadi kesalahan');
    }
  };

  const handleAddMovement = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!movementForm.item_id || !movementForm.qty) {
      toast.error('Mohon lengkapi semua field');
      return;
    }

    try {
      const { data: { user } } = await supabase.auth.getUser();

      if (!user) {
        toast.error('Anda harus login terlebih dahulu');
        return;
      }

      const newMovement = {
        user_id: user.id,
        item_id: movementForm.item_id,
        tanggal: movementForm.tanggal,
        tipe: movementForm.tipe,
        qty: parseInt(movementForm.qty),
        keterangan: movementForm.keterangan || null,
      };

      const { error } = await supabase
        .from('inventory_movements')
        .insert([newMovement]);

      if (error) {
        console.error('Error adding movement:', error);
        toast.error('Gagal menambahkan pergerakan stok');
        return;
      }

      toast.success('Pergerakan stok berhasil dicatat!');

      // Reset form
      setMovementForm({
        item_id: '',
        tanggal: new Date().toISOString().split('T')[0],
        tipe: 'keluar',
        qty: '',
        keterangan: '',
      });

      setActiveTab('overview');
    } catch (error) {
      console.error('Error in handleAddMovement:', error);
      toast.error('Terjadi kesalahan');
    }
  };

  const handleDeleteItem = async (id: string) => {
    if (!confirm('Hapus barang ini? Semua riwayat pergerakan juga akan terhapus.')) return;

    try {
      const { error } = await supabase
        .from('inventory_items')
        .delete()
        .eq('id', id);

      if (error) {
        console.error('Error deleting item:', error);
        toast.error('Gagal menghapus barang');
        return;
      }

      toast.success('Barang berhasil dihapus');
    } catch (error) {
      console.error('Error in handleDeleteItem:', error);
      toast.error('Terjadi kesalahan');
    }
  };

  const handleAIAnalysis = async () => {
    if (items.length === 0) {
      setAiInsight('Belum ada data inventory untuk dianalisis.');
      return;
    }

    setLoadingAI(true);
    try {
      const response = await queryInventoryAI(
        items,
        movements,
        'Analisis inventory saya dan berikan rekomendasi restock'
      );
      setAiInsight(response);
    } catch (error) {
      setAiInsight('Terjadi kesalahan saat menganalisis. Silakan coba lagi.');
      toast.error('Gagal melakukan analisis AI');
    } finally {
      setLoadingAI(false);
    }
  };

  const lowStockItems = items.filter(item => item.stok_saat_ini <= item.stok_minimum);
  const outOfStockItems = items.filter(item => item.stok_saat_ini === 0);
  const totalValue = items.reduce((sum, item) => sum + (item.stok_saat_ini * item.harga_satuan), 0);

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
          <p className="text-gray-600">Memuat data inventory...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="bg-gradient-to-r from-blue-600 to-indigo-600 rounded-2xl p-6 text-white shadow-lg">
        <h1 className="text-2xl font-bold mb-1">📦 Manajemen Inventory</h1>
        <p className="text-blue-100">Kelola stok barang dan pergerakan inventory</p>
      </div>

      {/* Tabs */}
      <div className="bg-white border border-gray-200 rounded-xl p-2">
        <div className="flex gap-2">
          {[
            { id: 'overview', label: 'Overview' },
            { id: 'add-item', label: 'Tambah Barang' },
            { id: 'movement', label: 'Pergerakan Stok' },
            { id: 'inventorymate', label: 'InventoryMate AI' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`px-4 py-2 rounded-lg transition-colors font-medium ${
                activeTab === tab.id
                  ? 'bg-blue-600 text-white'
                  : 'text-gray-600 hover:bg-gray-100'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Overview Tab */}
      {activeTab === 'overview' && (
        <>
          {/* Stats */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="bg-white border border-gray-200 rounded-xl p-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm text-gray-600">Total Barang</span>
                <Package className="w-5 h-5 text-blue-600" />
              </div>
              <div className="text-2xl font-bold text-gray-900">{items.length}</div>
            </div>

            <div className="bg-white border border-gray-200 rounded-xl p-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm text-gray-600">Nilai Total</span>
                <Package className="w-5 h-5 text-green-600" />
              </div>
              <div className="text-2xl font-bold text-gray-900">{formatCurrency(totalValue)}</div>
            </div>

            <div className="bg-white border border-gray-200 rounded-xl p-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm text-gray-600">Stok Menipis</span>
                <AlertTriangle className="w-5 h-5 text-orange-600" />
              </div>
              <div className="text-2xl font-bold text-orange-600">{lowStockItems.length}</div>
            </div>

            <div className="bg-white border border-gray-200 rounded-xl p-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm text-gray-600">Stok Habis</span>
                <TrendingDown className="w-5 h-5 text-red-600" />
              </div>
              <div className="text-2xl font-bold text-red-600">{outOfStockItems.length}</div>
            </div>
          </div>

          {/* Low Stock Alert */}
          {lowStockItems.length > 0 && (
            <div className="bg-orange-50 border border-orange-200 rounded-xl p-4">
              <div className="flex items-center gap-2 mb-3">
                <AlertTriangle className="w-5 h-5 text-orange-600" />
                <h3 className="font-semibold text-orange-900">Peringatan Stok Menipis</h3>
              </div>
              <div className="space-y-2">
                {lowStockItems.slice(0, 5).map((item) => (
                  <div key={item.id} className="flex items-center justify-between bg-white rounded-lg p-3">
                    <div>
                      <p className="font-medium text-gray-900">{item.nama_barang}</p>
                      <p className="text-sm text-gray-600">
                        Stok: {item.stok_saat_ini} {item.satuan} (Min: {item.stok_minimum})
                      </p>
                    </div>
                    <span className="px-3 py-1 bg-orange-100 text-orange-700 rounded-full text-sm font-medium">
                      Perlu Restock
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Items List */}
          <div className="bg-white border border-gray-200 rounded-xl p-6">
            <h3 className="font-semibold mb-4">Daftar Barang ({items.length})</h3>

            {items.length === 0 ? (
              <div className="text-center py-8 text-gray-500">
                <Package className="w-12 h-12 mx-auto mb-2 opacity-50" />
                <p>Belum ada barang. Mulai tambahkan inventory Anda!</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-gray-200">
                      <th className="text-left py-3 px-4 text-sm font-semibold text-gray-700">Nama Barang</th>
                      <th className="text-left py-3 px-4 text-sm font-semibold text-gray-700">Kategori</th>
                      <th className="text-right py-3 px-4 text-sm font-semibold text-gray-700">Stok</th>
                      <th className="text-right py-3 px-4 text-sm font-semibold text-gray-700">Harga</th>
                      <th className="text-right py-3 px-4 text-sm font-semibold text-gray-700">Nilai</th>
                      <th className="text-center py-3 px-4 text-sm font-semibold text-gray-700">Status</th>
                      <th className="text-center py-3 px-4 text-sm font-semibold text-gray-700">Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((item) => {
                      const status = item.stok_saat_ini === 0 ? 'out' : 
                                    item.stok_saat_ini <= item.stok_minimum ? 'low' : 'ok';
                      
                      return (
                        <tr key={item.id} className="border-b border-gray-100 hover:bg-gray-50">
                          <td className="py-3 px-4 text-sm font-medium">{item.nama_barang}</td>
                          <td className="py-3 px-4 text-sm text-gray-600">{item.kategori}</td>
                          <td className="py-3 px-4 text-sm text-right">
                            {item.stok_saat_ini} {item.satuan}
                          </td>
                          <td className="py-3 px-4 text-sm text-right">
                            {formatCurrency(item.harga_satuan)}
                          </td>
                          <td className="py-3 px-4 text-sm text-right font-medium">
                            {formatCurrency(item.stok_saat_ini * item.harga_satuan)}
                          </td>
                          <td className="py-3 px-4 text-center">
                            <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${
                              status === 'out' ? 'bg-red-100 text-red-700' :
                              status === 'low' ? 'bg-orange-100 text-orange-700' :
                              'bg-green-100 text-green-700'
                            }`}>
                              {status === 'out' ? 'Habis' :
                               status === 'low' ? 'Menipis' : 'Aman'}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-center">
                            <button
                              onClick={() => handleDeleteItem(item.id!)}
                              className="text-red-600 hover:text-red-700"
                            >
                              <Trash2 className="w-4 h-4 inline" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      {/* Add Item Tab */}
      {activeTab === 'add-item' && (
        <div className="bg-white border border-gray-200 rounded-xl p-6">
          <div className="flex items-center gap-2 mb-4">
            <Plus className="w-5 h-5 text-blue-600" />
            <h3 className="font-semibold">Tambah Barang Baru</h3>
          </div>

          <form onSubmit={handleAddItem} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Nama Barang *
                </label>
                <input
                  type="text"
                  value={itemForm.nama_barang}
                  onChange={(e) => setItemForm({ ...itemForm, nama_barang: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="Contoh: Beras Premium"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Kategori *
                </label>
                <input
                  type="text"
                  value={itemForm.kategori}
                  onChange={(e) => setItemForm({ ...itemForm, kategori: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="Contoh: Bahan Pokok"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Stok Awal
                </label>
                <input
                  type="number"
                  value={itemForm.stok_saat_ini}
                  onChange={(e) => setItemForm({ ...itemForm, stok_saat_ini: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="0"
                  min="0"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Stok Minimum
                </label>
                <input
                  type="number"
                  value={itemForm.stok_minimum}
                  onChange={(e) => setItemForm({ ...itemForm, stok_minimum: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="0"
                  min="0"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Harga Satuan (Rp)
                </label>
                <input
                  type="number"
                  value={itemForm.harga_satuan}
                  onChange={(e) => setItemForm({ ...itemForm, harga_satuan: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="0"
                  min="0"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Satuan *
                </label>
                <input
                  type="text"
                  value={itemForm.satuan}
                  onChange={(e) => setItemForm({ ...itemForm, satuan: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="Contoh: kg, pcs, liter"
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full bg-blue-600 text-white py-2 px-4 rounded-lg hover:bg-blue-700 transition-colors font-medium"
            >
              Tambah Barang
            </button>
          </form>
        </div>
      )}

      {/* Movement Tab */}
      {activeTab === 'movement' && (
        <div className="bg-white border border-gray-200 rounded-xl p-6">
          <h3 className="font-semibold mb-4">Catat Pergerakan Stok</h3>

          <form onSubmit={handleAddMovement} className="space-y-4 mb-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Pilih Barang *
                </label>
                <select
                  value={movementForm.item_id}
                  onChange={(e) => setMovementForm({ ...movementForm, item_id: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  required
                >
                  <option value="">-- Pilih Barang --</option>
                  {items.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.nama_barang} (Stok: {item.stok_saat_ini} {item.satuan})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Tanggal *
                </label>
                <input
                  type="date"
                  value={movementForm.tanggal}
                  onChange={(e) => setMovementForm({ ...movementForm, tanggal: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Tipe *
                </label>
                <select
                  value={movementForm.tipe}
                  onChange={(e) => setMovementForm({ ...movementForm, tipe: e.target.value as 'masuk' | 'keluar' })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  required
                >
                  <option value="masuk">Stok Masuk</option>
                  <option value="keluar">Stok Keluar</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Jumlah *
                </label>
                <input
                  type="number"
                  value={movementForm.qty}
                  onChange={(e) => setMovementForm({ ...movementForm, qty: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="0"
                  min="1"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Keterangan
              </label>
              <input
                type="text"
                value={movementForm.keterangan}
                onChange={(e) => setMovementForm({ ...movementForm, keterangan: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="Catatan pergerakan"
              />
            </div>

            <button
              type="submit"
              className="w-full bg-blue-600 text-white py-2 px-4 rounded-lg hover:bg-blue-700 transition-colors font-medium"
            >
              Catat Pergerakan
            </button>
          </form>

          {/* Movements History */}
          <div className="border-t border-gray-200 pt-6">
            <h4 className="font-semibold mb-4">Riwayat Pergerakan ({movements.length})</h4>
            {movements.length === 0 ? (
              <p className="text-gray-500 text-center py-4">Belum ada riwayat pergerakan</p>
            ) : (
              <div className="space-y-2 max-h-96 overflow-y-auto">
                {movements.map((movement) => {
                  const item = items.find(i => i.id === movement.item_id);
                  return (
                    <div key={movement.id} className="bg-gray-50 rounded-lg p-3">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="font-medium">{item?.nama_barang || 'Unknown'}</p>
                          <p className="text-sm text-gray-600">
                            {new Date(movement.tanggal).toLocaleDateString('id-ID')} • {movement.keterangan || '-'}
                          </p>
                        </div>
                        <div className="text-right">
                          <span className={`font-bold ${movement.tipe === 'masuk' ? 'text-green-600' : 'text-red-600'}`}>
                            {movement.tipe === 'masuk' ? '+' : '-'}{movement.qty}
                          </span>
                          <p className="text-xs text-gray-500">{item?.satuan}</p>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* InventoryMate AI Tab */}
      {activeTab === 'inventorymate' && <InventoryMatePage />}

      {/* AI Analysis (show on overview) */}
      {activeTab === 'overview' && (
        <div className="bg-gradient-to-br from-purple-50 to-pink-50 border border-purple-200 rounded-xl p-6">
          <div className="flex items-center gap-2 mb-4">
            <Sparkles className="w-5 h-5 text-purple-600" />
            <h3 className="font-semibold">AI Inventory Insights</h3>
          </div>

          <button
            onClick={handleAIAnalysis}
            disabled={loadingAI || items.length === 0}
            className="mb-4 bg-purple-600 text-white px-4 py-2 rounded-lg hover:bg-purple-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loadingAI ? 'Menganalisis...' : 'Dapatkan Rekomendasi AI'}
          </button>

          {aiInsight && (
            <div className="bg-white rounded-lg p-4 prose prose-sm max-w-none">
              <p className="whitespace-pre-wrap">{aiInsight}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default InventoryPage;