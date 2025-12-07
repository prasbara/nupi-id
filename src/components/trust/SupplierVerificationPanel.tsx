import { useState, useEffect } from 'react';
import { Users, Shield, AlertTriangle, CheckCircle, RefreshCw } from 'lucide-react';
import { supplierAPI } from '../../utils/trustSecurityAPI';
import { toast } from 'sonner';

export function SupplierVerificationPanel() {
  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [formData, setFormData] = useState({
    nama: '',
    npwp: '',
    alamat: '',
    phone: '',
    email: '',
  });

  useEffect(() => {
    loadSuppliers();
  }, []);

  const loadSuppliers = async () => {
    try {
      setLoading(true);
      const result = await supplierAPI.getSupplierScores();
      setSuppliers(result.data || []);
    } catch (error: any) {
      console.error('Error loading suppliers:', error);
      toast.error('Gagal memuat data supplier');
    } finally {
      setLoading(false);
    }
  };

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.nama) {
      toast.error('Nama supplier wajib diisi');
      return;
    }

    setVerifying(true);
    try {
      const result = await supplierAPI.verifySupplier(formData);

      toast.success('Supplier berhasil diverifikasi!');
      
      // Reset form
      setFormData({
        nama: '',
        npwp: '',
        alamat: '',
        phone: '',
        email: '',
      });

      // Reload list
      loadSuppliers();
    } catch (error: any) {
      console.error('Error verifying supplier:', error);
      toast.error('Gagal memverifikasi supplier');
    } finally {
      setVerifying(false);
    }
  };

  const getTrustBadge = (score: number) => {
    if (score >= 85) return { label: 'Verified', color: 'bg-green-100 text-green-700' };
    if (score >= 70) return { label: 'Trusted', color: 'bg-blue-100 text-blue-700' };
    return { label: 'Warning', color: 'bg-orange-100 text-orange-700' };
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="text-center">
          <RefreshCw className="w-8 h-8 animate-spin mx-auto mb-2 text-blue-600" />
          <p className="text-gray-600">Memuat data supplier...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Verify New Supplier Form */}
      <div className="bg-white border border-gray-200 rounded-xl p-6">
        <div className="flex items-center gap-2 mb-4">
          <Shield className="w-5 h-5 text-blue-600" />
          <h3 className="font-semibold">Verify New Supplier</h3>
        </div>

        <form onSubmit={handleVerify} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Nama Supplier *
              </label>
              <input
                type="text"
                value={formData.nama}
                onChange={(e) => setFormData({ ...formData, nama: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="PT. Supplier ABC"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                NPWP
              </label>
              <input
                type="text"
                value={formData.npwp}
                onChange={(e) => setFormData({ ...formData, npwp: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="12.345.678.9-012.000"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Email
              </label>
              <input
                type="email"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="supplier@example.com"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Phone
              </label>
              <input
                type="tel"
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="081234567890"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Alamat
            </label>
            <textarea
              value={formData.alamat}
              onChange={(e) => setFormData({ ...formData, alamat: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              rows={2}
              placeholder="Alamat lengkap supplier"
            />
          </div>

          <button
            type="submit"
            disabled={verifying}
            className="w-full bg-blue-600 text-white py-2 px-4 rounded-lg hover:bg-blue-700 transition-colors font-medium disabled:opacity-50"
          >
            {verifying ? 'Memverifikasi...' : 'Verify Supplier'}
          </button>
        </form>
      </div>

      {/* Suppliers List */}
      <div className="bg-white border border-gray-200 rounded-xl p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-semibold">Verified Suppliers ({suppliers.length})</h3>
          <button
            onClick={loadSuppliers}
            className="flex items-center gap-2 px-3 py-1 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors text-sm"
          >
            <RefreshCw className="w-4 h-4" />
            Refresh
          </button>
        </div>

        {suppliers.length === 0 ? (
          <div className="text-center py-8 text-gray-500">
            <Users className="w-12 h-12 mx-auto mb-2 opacity-50" />
            <p>Belum ada supplier yang diverifikasi</p>
          </div>
        ) : (
          <div className="space-y-3">
            {suppliers.map((supplier) => {
              const badge = getTrustBadge(supplier.score_final || 0);
              
              return (
                <div
                  key={supplier.id}
                  className="border border-gray-200 rounded-lg p-4 hover:border-blue-300 transition-colors"
                >
                  <div className="flex items-start justify-between mb-3">
                    <div>
                      <h4 className="font-semibold text-gray-900">{supplier.supplier_name}</h4>
                      <p className="text-sm text-gray-600">ID: {supplier.supplier_id}</p>
                    </div>
                    <span className={`px-3 py-1 rounded-full text-xs font-medium ${badge.color}`}>
                      {badge.label}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-3">
                    <div>
                      <p className="text-xs text-gray-600">Trust Score</p>
                      <p className="font-bold text-lg text-blue-600">{supplier.score_final || 0}/100</p>
                    </div>
                    <div>
                      <p className="text-xs text-gray-600">On-Time Rate</p>
                      <p className="font-semibold text-gray-900">
                        {((supplier.on_time_rate || 0) * 100).toFixed(0)}%
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-gray-600">Transactions</p>
                      <p className="font-semibold text-gray-900">{supplier.total_transactions || 0}</p>
                    </div>
                    <div>
                      <p className="text-xs text-gray-600">Fraud Flag</p>
                      <p className="font-semibold">
                        {supplier.fraud_flag ? (
                          <span className="text-red-600">⚠ Yes</span>
                        ) : (
                          <span className="text-green-600">✓ No</span>
                        )}
                      </p>
                    </div>
                  </div>

                  {supplier.ai_insights && (
                    <div className="bg-purple-50 rounded-lg p-3">
                      <p className="text-xs text-gray-600 mb-1">AI Insights:</p>
                      <p className="text-sm text-gray-800">{supplier.ai_insights}</p>
                    </div>
                  )}

                  {supplier.breakdown && (
                    <div className="mt-3 pt-3 border-t border-gray-200">
                      <p className="text-xs text-gray-600 mb-2">Score Breakdown:</p>
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-xs">
                        <div>
                          <span className="text-gray-600">Delivery:</span>
                          <span className="ml-1 font-semibold">{supplier.breakdown.deliveryReliability}%</span>
                        </div>
                        <div>
                          <span className="text-gray-600">Price:</span>
                          <span className="ml-1 font-semibold">{supplier.breakdown.priceConsistency}%</span>
                        </div>
                        <div>
                          <span className="text-gray-600">History:</span>
                          <span className="ml-1 font-semibold">{supplier.breakdown.transactionHistory}%</span>
                        </div>
                        <div>
                          <span className="text-gray-600">Quality:</span>
                          <span className="ml-1 font-semibold">{supplier.breakdown.qualityScore}%</span>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Info */}
      <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
        <div className="flex items-start gap-3">
          <Shield className="w-5 h-5 text-blue-600 mt-0.5" />
          <div>
            <p className="font-semibold text-blue-900">AI-Powered Verification</p>
            <p className="text-sm text-blue-700 mt-1">
              Supplier verification menggunakan AI untuk menganalisis reliability, pricing, dan transaction history.
              Semua hasil tersimpan di blockchain untuk transparansi.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
