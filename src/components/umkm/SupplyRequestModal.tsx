import { useState } from 'react';
import { X, ShoppingCart, Truck, CheckCircle, AlertCircle, Loader2, Plus, Minus } from 'lucide-react';
import { supabase, projectId, publicAnonKey } from '../../utils/supabase';

interface Distributor {
  id: string;
  user_id: string;
  warehouse_city: string;
  profiles?: {
    business_name: string;
  };
}

interface CartItem {
  product_name: string;
  quantity: number;
  unit: string;
  notes: string;
}

interface SupplyRequestModalProps {
  distributor: Distributor;
  onClose: () => void;
  onSuccess: () => void;
}

export function SupplyRequestModal({ distributor, onClose, onSuccess }: SupplyRequestModalProps) {
  const [cart, setCart] = useState<CartItem[]>([]);
  const [newItem, setNewItem] = useState({
    product_name: '',
    quantity: 1,
    unit: 'pcs',
    notes: ''
  });
  
  const [delivery, setDelivery] = useState({
    method: 'DELIVERY' as 'DELIVERY' | 'PICKUP',
    address: '',
    city: '',
    postalCode: '',
    contactName: '',
    contactPhone: '',
    requestedDate: '',
    paymentMethod: 'COD' as 'COD' | 'TRANSFER' | 'CREDIT',
    notes: ''
  });
  
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [step, setStep] = useState<1 | 2>(1);
  
  // Add item to cart
  const addToCart = () => {
    if (!newItem.product_name || newItem.quantity <= 0) {
      setError('Nama produk dan quantity harus diisi');
      return;
    }
    
    setCart([...cart, { ...newItem }]);
    setNewItem({ product_name: '', quantity: 1, unit: 'pcs', notes: '' });
    setError(null);
  };
  
  // Remove item from cart
  const removeFromCart = (index: number) => {
    setCart(cart.filter((_, i) => i !== index));
  };
  
  // Update cart item quantity
  const updateQuantity = (index: number, delta: number) => {
    const newCart = [...cart];
    newCart[index].quantity = Math.max(1, newCart[index].quantity + delta);
    setCart(newCart);
  };
  
  // Submit supply request
  const handleSubmit = async () => {
    // Validation
    if (cart.length === 0) {
      setError('Tambahkan minimal 1 produk ke keranjang');
      return;
    }
    
    if (!delivery.address || !delivery.city || !delivery.contactName || !delivery.contactPhone) {
      setError('Lengkapi semua field delivery yang wajib diisi');
      return;
    }
    
    setIsLoading(true);
    setError(null);
    
    try {
      const { data: { user } } = await supabase.auth.getUser();
      
      if (!user) {
        throw new Error('User not authenticated');
      }
      
      // Get UMKM business name
      const { data: profile } = await supabase
        .from('profiles')
        .select('business_name')
        .eq('id', user.id)
        .single();
      
      // Create supply request
      const { data: request, error: requestError } = await supabase
        .from('umkm_supply_requests')
        .insert({
          umkm_id: user.id,
          distributor_id: distributor.user_id,
          items: cart,
          estimated_total_idr: 0, // Distributor will quote
          delivery_method: delivery.method,
          delivery_address: delivery.address,
          delivery_city: delivery.city,
          delivery_postal_code: delivery.postalCode,
          delivery_contact_name: delivery.contactName,
          delivery_contact_phone: delivery.contactPhone,
          requested_delivery_date: delivery.requestedDate || null,
          payment_method: delivery.paymentMethod,
          umkm_notes: delivery.notes,
          status: 'PENDING'
        })
        .select()
        .single();
      
      if (requestError) throw requestError;
      
      // Create notification for distributor
      await supabase
        .from('distributor_notifications')
        .insert({
          user_id: distributor.user_id,
          type: 'PARTNERSHIP_REQUESTED',
          title: '🛒 Pesanan Baru dari UMKM',
          message: `${profile?.business_name || 'UMKM'} mengajukan pesanan dengan ${cart.length} item`,
          priority: 'HIGH',
          action_label: 'Lihat Pesanan',
          action_url: `/supply-requests/${request.id}`,
          related_entity_type: 'SUPPLY_REQUEST',
          related_entity_id: request.id
        });
      
      // Create notification for UMKM
      await supabase
        .from('umkm_notifications')
        .insert({
          user_id: user.id,
          type: 'SUPPLY_REQUEST_SENT',
          title: '✅ Permintaan Supply Terkirim',
          message: `Permintaan supply ke ${distributor.profiles?.business_name} berhasil dikirim. Tunggu konfirmasi dari distributor.`,
          priority: 'NORMAL',
          action_url: `/supply-requests/${request.id}`,
          related_entity_type: 'SUPPLY_REQUEST',
          related_entity_id: request.id
        });
      
      onSuccess();
      
    } catch (err) {
      console.error('Error creating supply request:', err);
      setError(err instanceof Error ? err.message : 'Failed to create supply request');
    } finally {
      setIsLoading(false);
    }
  };
  
  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl max-w-3xl w-full max-h-[90vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="p-6 border-b border-gray-200 flex items-center justify-between">
          <div>
            <h2 className="text-gray-900 flex items-center gap-2">
              <ShoppingCart className="w-6 h-6 text-purple-600" />
              Buat Pesanan
            </h2>
            <p className="text-gray-600 text-sm mt-1">
              Ke: {distributor.profiles?.business_name || 'Distributor'}
            </p>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-full transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>
        
        {/* Progress */}
        <div className="px-6 pt-4">
          <div className="flex items-center gap-2">
            <div className={`flex-1 h-2 rounded-full ${step >= 1 ? 'bg-purple-600' : 'bg-gray-200'}`} />
            <div className={`flex-1 h-2 rounded-full ${step >= 2 ? 'bg-purple-600' : 'bg-gray-200'}`} />
          </div>
          <div className="flex items-center justify-between mt-2 text-xs text-gray-600">
            <span className={step === 1 ? 'font-semibold text-purple-600' : ''}>Pilih Produk</span>
            <span className={step === 2 ? 'font-semibold text-purple-600' : ''}>Detail Pengiriman</span>
          </div>
        </div>
        
        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6">
          {error && (
            <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-xl flex items-center gap-3">
              <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0" />
              <p className="text-red-700 text-sm">{error}</p>
            </div>
          )}
          
          {/* Step 1: Products */}
          {step === 1 && (
            <div className="space-y-6">
              {/* Add Product Form */}
              <div className="bg-gray-50 rounded-xl p-4 space-y-4">
                <h3 className="font-semibold text-gray-900">Tambah Produk</h3>
                
                <div className="grid md:grid-cols-2 gap-4">
                  <div className="md:col-span-2">
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Nama Produk *
                    </label>
                    <input
                      type="text"
                      value={newItem.product_name}
                      onChange={(e) => setNewItem({...newItem, product_name: e.target.value})}
                      placeholder="e.g., Gula Pasir, Tepung Terigu, Minyak Goreng"
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                    />
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Quantity *
                    </label>
                    <input
                      type="number"
                      value={newItem.quantity}
                      onChange={(e) => setNewItem({...newItem, quantity: parseFloat(e.target.value) || 1})}
                      min="1"
                      step="0.01"
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                    />
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Unit *
                    </label>
                    <select
                      value={newItem.unit}
                      onChange={(e) => setNewItem({...newItem, unit: e.target.value})}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                    >
                      <option value="pcs">pcs (pieces)</option>
                      <option value="kg">kg (kilogram)</option>
                      <option value="liter">liter</option>
                      <option value="box">box</option>
                      <option value="karton">karton</option>
                      <option value="lusin">lusin</option>
                      <option value="pack">pack</option>
                    </select>
                  </div>
                  
                  <div className="md:col-span-2">
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Catatan (Opsional)
                    </label>
                    <input
                      type="text"
                      value={newItem.notes}
                      onChange={(e) => setNewItem({...newItem, notes: e.target.value})}
                      placeholder="e.g., Merek tertentu, spesifikasi"
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                    />
                  </div>
                </div>
                
                <button
                  onClick={addToCart}
                  className="w-full px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors"
                >
                  <Plus className="w-4 h-4 inline mr-2" />
                  Tambah ke Keranjang
                </button>
              </div>
              
              {/* Cart */}
              {cart.length > 0 ? (
                <div className="space-y-4">
                  <h3 className="font-semibold text-gray-900">
                    Keranjang ({cart.length} items)
                  </h3>
                  
                  {cart.map((item, idx) => (
                    <div key={idx} className="bg-white border border-gray-200 rounded-xl p-4">
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex-1">
                          <p className="font-medium text-gray-900">{item.product_name}</p>
                          {item.notes && (
                            <p className="text-sm text-gray-500 mt-1">{item.notes}</p>
                          )}
                        </div>
                        
                        <div className="flex items-center gap-3">
                          <div className="flex items-center gap-2 bg-gray-100 rounded-lg px-2 py-1">
                            <button
                              onClick={() => updateQuantity(idx, -1)}
                              className="p-1 hover:bg-gray-200 rounded"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="font-medium min-w-[40px] text-center">
                              {item.quantity} {item.unit}
                            </span>
                            <button
                              onClick={() => updateQuantity(idx, 1)}
                              className="p-1 hover:bg-gray-200 rounded"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                          
                          <button
                            onClick={() => removeFromCart(idx)}
                            className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-12 text-gray-500">
                  <ShoppingCart className="w-12 h-12 mx-auto mb-4 text-gray-400" />
                  <p>Keranjang masih kosong</p>
                  <p className="text-sm mt-1">Tambahkan produk yang ingin Anda pesan</p>
                </div>
              )}
            </div>
          )}
          
          {/* Step 2: Delivery */}
          {step === 2 && (
            <div className="space-y-6">
              <h3 className="font-semibold text-gray-900">Detail Pengiriman</h3>
              
              <div className="grid md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Metode Pengiriman *
                  </label>
                  <select
                    value={delivery.method}
                    onChange={(e) => setDelivery({...delivery, method: e.target.value as 'DELIVERY' | 'PICKUP'})}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                  >
                    <option value="DELIVERY">🚚 Delivery (Dikirim ke alamat)</option>
                    <option value="PICKUP">🏪 Pickup (Ambil sendiri)</option>
                  </select>
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Metode Pembayaran *
                  </label>
                  <select
                    value={delivery.paymentMethod}
                    onChange={(e) => setDelivery({...delivery, paymentMethod: e.target.value as any})}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                  >
                    <option value="COD">💵 Cash on Delivery</option>
                    <option value="TRANSFER">🏦 Transfer Bank</option>
                    <option value="CREDIT">📝 Kredit (jika tersedia)</option>
                  </select>
                </div>
                
                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Alamat Lengkap *
                  </label>
                  <textarea
                    value={delivery.address}
                    onChange={(e) => setDelivery({...delivery, address: e.target.value})}
                    rows={3}
                    placeholder="Jl. Contoh No. 123, RT/RW 01/02, Kelurahan ABC"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                    required
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Kota *
                  </label>
                  <input
                    type="text"
                    value={delivery.city}
                    onChange={(e) => setDelivery({...delivery, city: e.target.value})}
                    placeholder="e.g., Jakarta"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                    required
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Kode Pos
                  </label>
                  <input
                    type="text"
                    value={delivery.postalCode}
                    onChange={(e) => setDelivery({...delivery, postalCode: e.target.value})}
                    placeholder="12345"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Nama Penerima *
                  </label>
                  <input
                    type="text"
                    value={delivery.contactName}
                    onChange={(e) => setDelivery({...delivery, contactName: e.target.value})}
                    placeholder="Nama lengkap"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                    required
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    No. HP Penerima *
                  </label>
                  <input
                    type="tel"
                    value={delivery.contactPhone}
                    onChange={(e) => setDelivery({...delivery, contactPhone: e.target.value})}
                    placeholder="08123456789"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                    required
                  />
                </div>
                
                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Tanggal Pengiriman Diinginkan
                  </label>
                  <input
                    type="date"
                    value={delivery.requestedDate}
                    onChange={(e) => setDelivery({...delivery, requestedDate: e.target.value})}
                    min={new Date().toISOString().split('T')[0]}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                  />
                </div>
                
                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Catatan untuk Distributor (Opsional)
                  </label>
                  <textarea
                    value={delivery.notes}
                    onChange={(e) => setDelivery({...delivery, notes: e.target.value})}
                    rows={2}
                    placeholder="e.g., Instruksi khusus, permintaan packaging"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                  />
                </div>
              </div>
              
              {/* Summary */}
              <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
                <h4 className="font-semibold text-blue-900 mb-3">Ringkasan Pesanan</h4>
                <div className="space-y-2 text-sm text-blue-800">
                  <div className="flex justify-between">
                    <span>Total Item:</span>
                    <span className="font-semibold">{cart.length} produk</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Distributor:</span>
                    <span className="font-semibold">{distributor.profiles?.business_name}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Pengiriman ke:</span>
                    <span className="font-semibold">{delivery.city || '-'}</span>
                  </div>
                </div>
                <p className="text-xs text-blue-700 mt-3">
                  💡 Harga akan dikonfirmasi oleh distributor setelah permintaan dikirim
                </p>
              </div>
            </div>
          )}
        </div>
        
        {/* Footer */}
        <div className="p-6 border-t border-gray-200 flex items-center justify-between">
          <div>
            {step === 2 && (
              <button
                onClick={() => setStep(1)}
                className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
                disabled={isLoading}
              >
                ← Kembali
              </button>
            )}
          </div>
          
          <div className="flex gap-3">
            {step === 1 ? (
              <button
                onClick={() => {
                  if (cart.length === 0) {
                    setError('Tambahkan minimal 1 produk');
                    return;
                  }
                  setStep(2);
                }}
                className="px-6 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors"
              >
                Lanjut ke Pengiriman →
              </button>
            ) : (
              <button
                onClick={handleSubmit}
                disabled={isLoading}
                className="px-6 py-2 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Mengirim...
                  </>
                ) : (
                  <>
                    <CheckCircle className="w-4 h-4" />
                    Kirim Permintaan
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}