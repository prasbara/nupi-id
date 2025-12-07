import { useState, useEffect } from 'react';
import { Bell, Package, AlertTriangle, TrendingDown, Calendar, Mail, CheckCircle, XCircle, Loader2 } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { projectId, publicAnonKey } from '../../utils/supabase/info';

interface StockAlert {
  id: string;
  item_name: string;
  kategori: string;
  stock_current: number;
  stock_minimum: number;
  alert_type: 'event' | 'scheduled';
  email_sent: boolean;
  email_sent_at: string | null;
  created_at: string;
}

export function StockAlertsPage() {
  const { session } = useAuth();
  const [alerts, setAlerts] = useState<StockAlert[]>([]);
  const [loading, setLoading] = useState(true);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [limit] = useState(20);

  useEffect(() => {
    loadAlertHistory();
  }, [page]);

  const loadAlertHistory = async () => {
    if (!session) return;

    setLoading(true);
    try {
      const offset = page * limit;
      const response = await fetch(
        `https://${projectId}.supabase.co/functions/v1/make-server-0de2bb3b/inventory/stock-alerts-history?limit=${limit}&offset=${offset}`,
        {
          headers: {
            'Authorization': `Bearer ${session.access_token}`,
            'Content-Type': 'application/json',
          },
        }
      );

      const data = await response.json();

      if (data.success) {
        setAlerts(data.data || []);
        setTotal(data.total || 0);
      } else {
        console.error('Error loading alerts:', data.error);
      }
    } catch (error) {
      console.error('Error loading alerts:', error);
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return new Intl.DateTimeFormat('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(date);
  };

  const getAlertTypeLabel = (type: string) => {
    return type === 'event' ? 'Real-time' : 'Terjadwal';
  };

  const getAlertTypeBadgeColor = (type: string) => {
    return type === 'event' ? 'bg-blue-100 text-blue-800' : 'bg-purple-100 text-purple-800';
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-6 py-8">
          <div className="flex items-center justify-between">
            <div>
              <div className="flex items-center gap-3 mb-2">
                <div className="w-12 h-12 bg-gradient-to-br from-orange-500 to-red-500 rounded-xl flex items-center justify-center shadow-lg">
                  <Bell className="w-6 h-6 text-white" />
                </div>
                <h1 className="text-gray-900" style={{ fontSize: '1.75rem', fontWeight: 600 }}>
                  Riwayat Alert Stok
                </h1>
              </div>
              <p className="text-gray-600">
                Pantau semua notifikasi stok menipis yang telah dikirim
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="max-w-7xl mx-auto px-6 py-6">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
          {/* Total Alerts */}
          <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-soft">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-gray-600 text-sm mb-1">Total Alerts</p>
                <p className="text-gray-900" style={{ fontSize: '2rem', fontWeight: 600 }}>
                  {total}
                </p>
              </div>
              <div className="w-12 h-12 bg-orange-100 rounded-xl flex items-center justify-center">
                <AlertTriangle className="w-6 h-6 text-orange-600" />
              </div>
            </div>
          </div>

          {/* Email Sent */}
          <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-soft">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-gray-600 text-sm mb-1">Email Terkirim</p>
                <p className="text-gray-900" style={{ fontSize: '2rem', fontWeight: 600 }}>
                  {alerts.filter(a => a.email_sent).length}
                </p>
              </div>
              <div className="w-12 h-12 bg-emerald-100 rounded-xl flex items-center justify-center">
                <Mail className="w-6 h-6 text-emerald-600" />
              </div>
            </div>
          </div>

          {/* Unique Items */}
          <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-soft">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-gray-600 text-sm mb-1">Produk Berbeda</p>
                <p className="text-gray-900" style={{ fontSize: '2rem', fontWeight: 600 }}>
                  {new Set(alerts.map(a => a.item_name)).size}
                </p>
              </div>
              <div className="w-12 h-12 bg-blue-100 rounded-xl flex items-center justify-center">
                <Package className="w-6 h-6 text-blue-600" />
              </div>
            </div>
          </div>
        </div>

        {/* Alerts Table */}
        <div className="bg-white rounded-xl border border-gray-200 shadow-soft overflow-hidden">
          {/* Table Header */}
          <div className="px-6 py-4 border-b border-gray-200">
            <h2 className="text-gray-900" style={{ fontSize: '1.125rem', fontWeight: 600 }}>
              Daftar Alert
            </h2>
          </div>

          {/* Loading State */}
          {loading && (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="w-8 h-8 text-blue-600 animate-spin" />
            </div>
          )}

          {/* Empty State */}
          {!loading && alerts.length === 0 && (
            <div className="flex flex-col items-center justify-center py-12">
              <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mb-4">
                <Bell className="w-8 h-8 text-gray-400" />
              </div>
              <p className="text-gray-600 mb-2" style={{ fontWeight: 500 }}>
                Belum ada riwayat alert
              </p>
              <p className="text-gray-500 text-sm">
                Alert akan muncul ketika stok produk menipis
              </p>
            </div>
          )}

          {/* Table Content */}
          {!loading && alerts.length > 0 && (
            <>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-gray-50 border-b border-gray-200">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs text-gray-600" style={{ fontWeight: 600 }}>
                        PRODUK
                      </th>
                      <th className="px-6 py-3 text-center text-xs text-gray-600" style={{ fontWeight: 600 }}>
                        STOK SAAT INI
                      </th>
                      <th className="px-6 py-3 text-center text-xs text-gray-600" style={{ fontWeight: 600 }}>
                        STOK MINIMUM
                      </th>
                      <th className="px-6 py-3 text-center text-xs text-gray-600" style={{ fontWeight: 600 }}>
                        TIPE ALERT
                      </th>
                      <th className="px-6 py-3 text-center text-xs text-gray-600" style={{ fontWeight: 600 }}>
                        STATUS EMAIL
                      </th>
                      <th className="px-6 py-3 text-left text-xs text-gray-600" style={{ fontWeight: 600 }}>
                        WAKTU
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {alerts.map((alert) => (
                      <tr key={alert.id} className="hover:bg-gray-50 transition-colors">
                        {/* Product */}
                        <td className="px-6 py-4">
                          <div>
                            <p className="text-gray-900" style={{ fontWeight: 500 }}>
                              {alert.item_name}
                            </p>
                            <p className="text-gray-500 text-sm">
                              {alert.kategori}
                            </p>
                          </div>
                        </td>

                        {/* Current Stock */}
                        <td className="px-6 py-4 text-center">
                          <span className="text-red-600" style={{ fontSize: '1.125rem', fontWeight: 600 }}>
                            {alert.stock_current}
                          </span>
                        </td>

                        {/* Minimum Stock */}
                        <td className="px-6 py-4 text-center">
                          <span className="text-gray-600" style={{ fontSize: '1.125rem' }}>
                            {alert.stock_minimum}
                          </span>
                        </td>

                        {/* Alert Type */}
                        <td className="px-6 py-4 text-center">
                          <span className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs ${getAlertTypeBadgeColor(alert.alert_type)}`} style={{ fontWeight: 600 }}>
                            {alert.alert_type === 'event' ? (
                              <TrendingDown className="w-3 h-3" />
                            ) : (
                              <Calendar className="w-3 h-3" />
                            )}
                            {getAlertTypeLabel(alert.alert_type)}
                          </span>
                        </td>

                        {/* Email Status */}
                        <td className="px-6 py-4 text-center">
                          {alert.email_sent ? (
                            <div className="flex items-center justify-center gap-2">
                              <CheckCircle className="w-4 h-4 text-emerald-600" />
                              <span className="text-emerald-600 text-sm" style={{ fontWeight: 500 }}>
                                Terkirim
                              </span>
                            </div>
                          ) : (
                            <div className="flex items-center justify-center gap-2">
                              <XCircle className="w-4 h-4 text-red-600" />
                              <span className="text-red-600 text-sm" style={{ fontWeight: 500 }}>
                                Gagal
                              </span>
                            </div>
                          )}
                        </td>

                        {/* Timestamp */}
                        <td className="px-6 py-4">
                          <div>
                            <p className="text-gray-900 text-sm">
                              {formatDate(alert.created_at)}
                            </p>
                            {alert.email_sent_at && (
                              <p className="text-gray-500 text-xs">
                                Email: {formatDate(alert.email_sent_at)}
                              </p>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Pagination */}
              {total > limit && (
                <div className="px-6 py-4 border-t border-gray-200 flex items-center justify-between">
                  <p className="text-gray-600 text-sm">
                    Menampilkan {page * limit + 1} - {Math.min((page + 1) * limit, total)} dari {total} alert
                  </p>
                  <div className="flex gap-2">
                    <button
                      onClick={() => setPage(Math.max(0, page - 1))}
                      disabled={page === 0}
                      className="px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                      style={{ fontWeight: 500 }}
                    >
                      Sebelumnya
                    </button>
                    <button
                      onClick={() => setPage(page + 1)}
                      disabled={(page + 1) * limit >= total}
                      className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                      style={{ fontWeight: 500 }}
                    >
                      Selanjutnya
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Info Box */}
        <div className="mt-6 bg-blue-50 border border-blue-200 rounded-xl p-6">
          <div className="flex gap-4">
            <div className="flex-shrink-0">
              <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
                <AlertTriangle className="w-5 h-5 text-blue-600" />
              </div>
            </div>
            <div>
              <h3 className="text-blue-900 mb-2" style={{ fontWeight: 600 }}>
                Tentang Stock Alerts
              </h3>
              <ul className="space-y-2 text-sm text-gray-600">
                <li className="flex items-start gap-2">
                  <span className="mt-1">•</span>
                  <span>Alert otomatis dikirim saat stok mencapai batas minimum</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="mt-1">•</span>
                  <span>Notifikasi real-time untuk mencegah kehabisan stok</span>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}