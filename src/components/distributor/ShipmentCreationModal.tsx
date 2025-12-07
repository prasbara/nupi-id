import { useState } from 'react';
import { X, Package, Truck, CheckCircle, AlertCircle, Loader2 } from 'lucide-react';
import { supabase, projectId, publicAnonKey } from '../../utils/supabase';

interface SupplyRequest {
  id: string;
  request_number: string;
  umkm_id: string;
  distributor_id: string;
  items: Array<{
    product_name: string;
    quantity: number;
    unit: string;
    notes?: string;
  }>;
  estimated_total_idr: number;
  delivery_address: string;
  delivery_city: string;
  delivery_contact_name: string;
  delivery_contact_phone: string;
  requested_delivery_date: string;
  payment_method: string;
  umkm_notes: string;
  umkm_business_name?: string;
}

interface ShipmentCreationModalProps {
  supplyRequest: SupplyRequest;
  onClose: () => void;
  onSuccess: () => void;
}

export function ShipmentCreationModal({ supplyRequest, onClose, onSuccess }: ShipmentCreationModalProps) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  // Form State
  const [items, setItems] = useState(
    supplyRequest.items.map(item => ({
      ...item,
      price: 0 // Distributor will set price
    }))
  );
  
  const [pricing, setPricing] = useState({
    discount: 0,
    shipping: 0,
    tax: 0
  });
  
  const [delivery, setDelivery] = useState({
    method: 'DELIVERY' as 'DELIVERY' | 'PICKUP',
    address: supplyRequest.delivery_address,
    city: supplyRequest.delivery_city,
    contactName: supplyRequest.delivery_contact_name,
    contactPhone: supplyRequest.delivery_contact_phone,
    estimatedDate: supplyRequest.requested_delivery_date || '',
    notes: ''
  });
  
  const [payment, setPayment] = useState({
    method: supplyRequest.payment_method || 'COD',
    terms: 'COD' as 'COD' | 'NET7' | 'NET14' | 'NET30'
  });
  
  // Calculate totals
  const subtotal = items.reduce((sum, item) => sum + (item.quantity * item.price), 0);
  const taxAmount = subtotal * 0.11; // PPN 11%
  const total = subtotal - pricing.discount + pricing.shipping + taxAmount;
  
  // Update item price
  const updateItemPrice = (index: number, price: string) => {
    const newItems = [...items];
    newItems[index].price = parseFloat(price) || 0;
    setItems(newItems);
  };
  
  // Update item quantity
  const updateItemQuantity = (index: number, quantity: string) => {
    const newItems = [...items];
    newItems[index].quantity = parseFloat(quantity) || 0;
    setItems(newItems);
  };
  
  // Generate blockchain hash (simple SHA-256 simulation)
  const generateBlockchainHash = (data: any): string => {
    const str = JSON.stringify(data);
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash;
    }
    return Math.abs(hash).toString(16).padStart(16, '0');
  };
  
  // Create shipment
  const handleCreateShipment = async () => {
    setIsLoading(true);
    setError(null);
    
    try {
      const { data: { user } } = await supabase.auth.getUser();
      
      if (!user) {
        throw new Error('User not authenticated');
      }
      
      // Generate blockchain hash for QR code
      const blockchainData = {
        distributor_id: user.id,
        umkm_id: supplyRequest.umkm_id,
        items: items,
        timestamp: Date.now(),
        total: total
      };
      const blockchainHash = generateBlockchainHash(blockchainData);
      const qrCodeData = JSON.stringify({
        hash: blockchainHash,
        supply_request_id: supplyRequest.id,
        timestamp: new Date().toISOString()
      });
      
      // 1. Create shipment
      const { data: shipment, error: shipmentError } = await supabase
        .from('distributor_shipments')
        .insert({
          distributor_id: user.id,
          umkm_id: supplyRequest.umkm_id,
          link_id: null, // Optional: link to partnership
          items: items,
          subtotal_idr: subtotal,
          discount_idr: pricing.discount,
          shipping_cost_idr: pricing.shipping,
          tax_idr: taxAmount,
          total_idr: total,
          delivery_method: delivery.method,
          delivery_address: delivery.address,
          delivery_city: delivery.city,
          delivery_contact_name: delivery.contactName,
          delivery_contact_phone: delivery.contactPhone,
          delivery_notes: delivery.notes,
          estimated_delivery_date: delivery.estimatedDate,
          payment_method: payment.method,
          payment_status: 'UNPAID',
          blockchain_hash: blockchainHash,
          qr_code_data: qrCodeData,
          status: 'CONFIRMED'
        })
        .select()
        .single();
      
      if (shipmentError) throw shipmentError;
      
      // 2. Update supply request status
      const { error: updateError } = await supabase
        .from('umkm_supply_requests')
        .update({
          status: 'CONFIRMED',
          linked_shipment_id: shipment.id,
          confirmed_at: new Date().toISOString(),
          quoted_subtotal_idr: subtotal,
          quoted_discount_idr: pricing.discount,
          quoted_shipping_idr: pricing.shipping,
          quoted_total_idr: total
        })
        .eq('id', supplyRequest.id);
      
      if (updateError) throw updateError;
      
      // 3. Create notification for UMKM
      await supabase
        .from('umkm_notifications')
        .insert({
          user_id: supplyRequest.umkm_id,
          type: 'SHIPMENT_CONFIRMED',
          title: 'Pesanan Dikonfirmasi ✅',
          message: `Pesanan Anda (${supplyRequest.request_number}) telah dikonfirmasi senilai Rp ${total.toLocaleString('id-ID')}`,
          priority: 'HIGH',
          action_url: `/supply-requests/${supplyRequest.id}`,
          related_entity_type: 'SUPPLY_REQUEST',
          related_entity_id: supplyRequest.id
        });
      
      // 4. Create event log
      await supabase
        .from('distributor_events')
        .insert({
          event_type: 'SHIPMENT_CONFIRMED',
          distributor_id: user.id,
          umkm_id: supplyRequest.umkm_id,
          shipment_id: shipment.id,
          title: `Shipment Created: ${shipment.shipment_number}`,
          description: `Confirmed order from ${supplyRequest.umkm_business_name || 'UMKM'} - Rp ${total.toLocaleString('id-ID')}`,
          severity: 'INFO',
          is_notification: true
        });
      
      onSuccess();
      
    } catch (err) {
      console.error('Error creating shipment:', err);
      setError(err instanceof Error ? err.message : 'Failed to create shipment');
    } finally {
      setIsLoading(false);
    }
  };
  
  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl max-w-4xl w-full max-h-[90vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="p-6 border-b border-gray-200 flex items-center justify-between">
          <div>
            <h2 className="text-gray-900 flex items-center gap-2">
              <Package className="w-6 h-6 text-blue-600" />
              Create Shipment
            </h2>
            <p className="text-gray-600 text-sm mt-1">
              Request #{supplyRequest.request_number} from {supplyRequest.umkm_business_name || 'UMKM'}
            </p>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-full transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>
        
        {/* Progress Bar */}
        <div className="px-6 pt-6">
          <div className="flex items-center gap-2">
            <div className={`flex-1 h-2 rounded-full ${step >= 1 ? 'bg-blue-600' : 'bg-gray-200'}`} />
            <div className={`flex-1 h-2 rounded-full ${step >= 2 ? 'bg-blue-600' : 'bg-gray-200'}`} />
            <div className={`flex-1 h-2 rounded-full ${step >= 3 ? 'bg-blue-600' : 'bg-gray-200'}`} />
          </div>
          <div className="flex items-center justify-between mt-2 text-xs text-gray-600">
            <span className={step === 1 ? 'font-semibold text-blue-600' : ''}>Items & Pricing</span>
            <span className={step === 2 ? 'font-semibold text-blue-600' : ''}>Delivery</span>
            <span className={step === 3 ? 'font-semibold text-blue-600' : ''}>Confirm</span>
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
          
          {/* Step 1: Items & Pricing */}
          {step === 1 && (
            <div className="space-y-6">
              <div>
                <h3 className="text-gray-900 mb-4">Order Items</h3>
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="border-b border-gray-200">
                        <th className="text-left py-3 px-2 text-sm font-semibold text-gray-700">Product</th>
                        <th className="text-left py-3 px-2 text-sm font-semibold text-gray-700">Qty</th>
                        <th className="text-left py-3 px-2 text-sm font-semibold text-gray-700">Unit Price (Rp)</th>
                        <th className="text-right py-3 px-2 text-sm font-semibold text-gray-700">Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {items.map((item, idx) => (
                        <tr key={idx} className="border-b border-gray-100">
                          <td className="py-3 px-2">
                            <p className="font-medium text-gray-900">{item.product_name}</p>
                            {item.notes && <p className="text-xs text-gray-500 mt-1">{item.notes}</p>}
                          </td>
                          <td className="py-3 px-2">
                            <input
                              type="number"
                              value={item.quantity}
                              onChange={(e) => updateItemQuantity(idx, e.target.value)}
                              className="w-20 px-2 py-1 border border-gray-300 rounded text-sm"
                              min="0"
                              step="0.01"
                            />
                            <span className="ml-1 text-sm text-gray-600">{item.unit}</span>
                          </td>
                          <td className="py-3 px-2">
                            <input
                              type="number"
                              value={item.price}
                              onChange={(e) => updateItemPrice(idx, e.target.value)}
                              className="w-32 px-2 py-1 border border-gray-300 rounded text-sm"
                              min="0"
                              step="100"
                              placeholder="0"
                            />
                          </td>
                          <td className="py-3 px-2 text-right font-medium text-gray-900">
                            Rp {(item.quantity * item.price).toLocaleString('id-ID')}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
              
              {/* Pricing Summary */}
              <div className="bg-gray-50 rounded-xl p-6 space-y-3">
                <h4 className="font-semibold text-gray-900 mb-4">Pricing Summary</h4>
                
                <div className="flex justify-between text-gray-700">
                  <span>Subtotal</span>
                  <span className="font-medium">Rp {subtotal.toLocaleString('id-ID')}</span>
                </div>
                
                <div className="flex justify-between items-center text-gray-700">
                  <span>Discount</span>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      value={pricing.discount}
                      onChange={(e) => setPricing({...pricing, discount: parseFloat(e.target.value) || 0})}
                      className="w-32 px-2 py-1 border border-gray-300 rounded text-sm text-right"
                      min="0"
                      step="1000"
                    />
                  </div>
                </div>
                
                <div className="flex justify-between items-center text-gray-700">
                  <span>Shipping Cost</span>
                  <input
                    type="number"
                    value={pricing.shipping}
                    onChange={(e) => setPricing({...pricing, shipping: parseFloat(e.target.value) || 0})}
                    className="w-32 px-2 py-1 border border-gray-300 rounded text-sm text-right"
                    min="0"
                    step="1000"
                  />
                </div>
                
                <div className="flex justify-between text-gray-700">
                  <span>Tax (PPN 11%)</span>
                  <span className="font-medium">Rp {taxAmount.toLocaleString('id-ID')}</span>
                </div>
                
                <div className="border-t border-gray-300 pt-3 mt-3">
                  <div className="flex justify-between items-center">
                    <span className="text-lg font-bold text-gray-900">TOTAL</span>
                    <span className="text-2xl font-bold text-blue-600">Rp {total.toLocaleString('id-ID')}</span>
                  </div>
                </div>
              </div>
            </div>
          )}
          
          {/* Step 2: Delivery */}
          {step === 2 && (
            <div className="space-y-6">
              <div>
                <h3 className="text-gray-900 mb-4">Delivery Information</h3>
                
                <div className="grid md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Delivery Method
                    </label>
                    <select
                      value={delivery.method}
                      onChange={(e) => setDelivery({...delivery, method: e.target.value as 'DELIVERY' | 'PICKUP'})}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                    >
                      <option value="DELIVERY">🚚 Delivery (Courier)</option>
                      <option value="PICKUP">🏪 Pickup (Self Collect)</option>
                    </select>
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Estimated Delivery Date
                    </label>
                    <input
                      type="date"
                      value={delivery.estimatedDate}
                      onChange={(e) => setDelivery({...delivery, estimatedDate: e.target.value})}
                      min={new Date().toISOString().split('T')[0]}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                    />
                  </div>
                  
                  <div className="md:col-span-2">
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Delivery Address
                    </label>
                    <textarea
                      value={delivery.address}
                      onChange={(e) => setDelivery({...delivery, address: e.target.value})}
                      rows={3}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                    />
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Contact Name
                    </label>
                    <input
                      type="text"
                      value={delivery.contactName}
                      onChange={(e) => setDelivery({...delivery, contactName: e.target.value})}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                    />
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Contact Phone
                    </label>
                    <input
                      type="tel"
                      value={delivery.contactPhone}
                      onChange={(e) => setDelivery({...delivery, contactPhone: e.target.value})}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                    />
                  </div>
                  
                  <div className="md:col-span-2">
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Internal Notes (Optional)
                    </label>
                    <textarea
                      value={delivery.notes}
                      onChange={(e) => setDelivery({...delivery, notes: e.target.value})}
                      rows={2}
                      placeholder="e.g., Packing instructions, special handling"
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}
          
          {/* Step 3: Confirm */}
          {step === 3 && (
            <div className="space-y-6">
              <div className="bg-blue-50 rounded-xl p-6 border border-blue-200">
                <div className="flex items-center gap-3 mb-4">
                  <CheckCircle className="w-6 h-6 text-blue-600" />
                  <h3 className="text-blue-900 font-semibold">Review Shipment Details</h3>
                </div>
                
                <div className="space-y-4">
                  <div className="grid md:grid-cols-2 gap-4">
                    <div>
                      <p className="text-sm text-blue-700 mb-1">UMKM Customer</p>
                      <p className="font-semibold text-blue-900">{supplyRequest.umkm_business_name || 'UMKM'}</p>
                    </div>
                    
                    <div>
                      <p className="text-sm text-blue-700 mb-1">Request Number</p>
                      <p className="font-semibold text-blue-900">{supplyRequest.request_number}</p>
                    </div>
                    
                    <div>
                      <p className="text-sm text-blue-700 mb-1">Total Items</p>
                      <p className="font-semibold text-blue-900">{items.length} products</p>
                    </div>
                    
                    <div>
                      <p className="text-sm text-blue-700 mb-1">Total Amount</p>
                      <p className="font-semibold text-2xl text-blue-900">Rp {total.toLocaleString('id-ID')}</p>
                    </div>
                    
                    <div>
                      <p className="text-sm text-blue-700 mb-1">Delivery Method</p>
                      <p className="font-semibold text-blue-900">{delivery.method}</p>
                    </div>
                    
                    <div>
                      <p className="text-sm text-blue-700 mb-1">Estimated Delivery</p>
                      <p className="font-semibold text-blue-900">
                        {delivery.estimatedDate ? new Date(delivery.estimatedDate).toLocaleDateString('id-ID') : '-'}
                      </p>
                    </div>
                  </div>
                  
                  <div className="pt-4 border-t border-blue-200">
                    <p className="text-sm text-blue-700 mb-1">Delivery Address</p>
                    <p className="font-medium text-blue-900">{delivery.address}</p>
                    <p className="text-sm text-blue-700 mt-2">
                      Contact: {delivery.contactName} ({delivery.contactPhone})
                    </p>
                  </div>
                </div>
              </div>
              
              <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-4">
                <p className="text-sm text-yellow-800">
                  ⚠️ <strong>Important:</strong> Once confirmed, a shipment will be created and the UMKM will be notified. 
                  Make sure all details are correct before proceeding.
                </p>
              </div>
            </div>
          )}
        </div>
        
        {/* Footer */}
        <div className="p-6 border-t border-gray-200 flex items-center justify-between">
          <div>
            {step > 1 && (
              <button
                onClick={() => setStep((prev) => (prev - 1) as 1 | 2 | 3)}
                className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
                disabled={isLoading}
              >
                ← Back
              </button>
            )}
          </div>
          
          <div className="flex gap-3">
            {step < 3 ? (
              <button
                onClick={() => setStep((prev) => (prev + 1) as 1 | 2 | 3)}
                className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
              >
                Next →
              </button>
            ) : (
              <button
                onClick={handleCreateShipment}
                disabled={isLoading}
                className="px-6 py-2 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Creating...
                  </>
                ) : (
                  <>
                    <CheckCircle className="w-4 h-4" />
                    Confirm & Create Shipment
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