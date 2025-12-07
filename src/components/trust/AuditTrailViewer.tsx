import { useState, useEffect } from 'react';
import { Activity, Search, Filter, RefreshCw, Eye } from 'lucide-react';
import { auditAPI } from '../../utils/trustSecurityAPI';
import { toast } from 'sonner';

interface AuditLog {
  id: string;
  user_id: string;
  action: string;
  table_name: string;
  record_id: string;
  before_data: any;
  after_data: any;
  hash: string;
  timestamp: string;
}

export function AuditTrailViewer() {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [filters, setFilters] = useState({
    action: '',
    table: '',
    startDate: '',
    endDate: '',
  });
  const [showFilters, setShowFilters] = useState(false);
  const [selectedLog, setSelectedLog] = useState<AuditLog | null>(null);

  useEffect(() => {
    loadAuditTrail();
  }, []);

  const loadAuditTrail = async () => {
    try {
      setLoading(true);
      
      const filterParams: any = {};
      if (filters.action) filterParams.action = filters.action;
      if (filters.table) filterParams.table = filters.table;
      if (filters.startDate) filterParams.startDate = filters.startDate;
      if (filters.endDate) filterParams.endDate = filters.endDate;
      filterParams.limit = 100;
      filterParams.offset = 0;

      const result = await auditAPI.getAuditTrail(filterParams);
      setLogs(result || []);
    } catch (error: any) {
      console.error('Error loading audit trail:', error);
      toast.error('Gagal memuat audit trail');
    } finally {
      setLoading(false);
    }
  };

  const handleApplyFilters = () => {
    loadAuditTrail();
  };

  const handleResetFilters = () => {
    setFilters({
      action: '',
      table: '',
      startDate: '',
      endDate: '',
    });
    setSearchQuery('');
    loadAuditTrail();
  };

  const filteredLogs = searchQuery
    ? logs.filter(log => 
        JSON.stringify(log).toLowerCase().includes(searchQuery.toLowerCase())
      )
    : logs;

  const getActionColor = (action: string) => {
    switch (action?.toUpperCase()) {
      case 'INSERT':
        return 'bg-green-100 text-green-700';
      case 'UPDATE':
        return 'bg-blue-100 text-blue-700';
      case 'DELETE':
        return 'bg-red-100 text-red-700';
      default:
        return 'bg-gray-100 text-gray-700';
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="text-center">
          <RefreshCw className="w-8 h-8 animate-spin mx-auto mb-2 text-blue-600" />
          <p className="text-gray-600">Memuat audit trail...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Controls */}
      <div className="bg-white border border-gray-200 rounded-xl p-4">
        <div className="flex flex-wrap items-center gap-3 mb-3">
          <div className="flex-1 min-w-[200px]">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search audit trail..."
                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          <button
            onClick={() => setShowFilters(!showFilters)}
            className="flex items-center gap-2 px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
          >
            <Filter className="w-4 h-4" />
            Filters
          </button>

          <button
            onClick={loadAuditTrail}
            className="flex items-center gap-2 px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
          >
            <RefreshCw className="w-4 h-4" />
            Refresh
          </button>
        </div>

        {/* Filters Panel */}
        {showFilters && (
          <div className="border-t border-gray-200 pt-4 mt-4">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Action
                </label>
                <select
                  value={filters.action}
                  onChange={(e) => setFilters({ ...filters, action: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">All Actions</option>
                  <option value="INSERT">INSERT</option>
                  <option value="UPDATE">UPDATE</option>
                  <option value="DELETE">DELETE</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Table
                </label>
                <select
                  value={filters.table}
                  onChange={(e) => setFilters({ ...filters, table: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">All Tables</option>
                  <option value="finance_transactions">Finance Transactions</option>
                  <option value="inventory_items">Inventory Items</option>
                  <option value="inventory_movements">Inventory Movements</option>
                  <option value="supplier_scores">Supplier Scores</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Start Date
                </label>
                <input
                  type="date"
                  value={filters.startDate}
                  onChange={(e) => setFilters({ ...filters, startDate: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  End Date
                </label>
                <input
                  type="date"
                  value={filters.endDate}
                  onChange={(e) => setFilters({ ...filters, endDate: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            <div className="flex gap-3 mt-4">
              <button
                onClick={handleApplyFilters}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
              >
                Apply Filters
              </button>
              <button
                onClick={handleResetFilters}
                className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
              >
                Reset
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Audit Logs */}
      <div className="bg-white border border-gray-200 rounded-xl p-6">
        <h3 className="font-semibold mb-4">Audit Trail ({filteredLogs.length} logs)</h3>

        {filteredLogs.length === 0 ? (
          <div className="text-center py-8 text-gray-500">
            <Activity className="w-12 h-12 mx-auto mb-2 opacity-50" />
            <p>Tidak ada audit log ditemukan</p>
          </div>
        ) : (
          <div className="space-y-2">
            {filteredLogs.map((log) => (
              <div
                key={log.id}
                className="border border-gray-200 rounded-lg p-4 hover:border-blue-300 transition-colors"
              >
                <div className="flex items-start justify-between mb-3">
                  <div className="flex-1">
                    <div className="flex items-center gap-3 mb-2">
                      <span className={`px-3 py-1 rounded-full text-xs font-medium ${getActionColor(log.action)}`}>
                        {log.action}
                      </span>
                      <span className="text-sm font-medium text-gray-900">
                        {log.table_name}
                      </span>
                    </div>
                    <p className="text-xs text-gray-500">
                      {new Date(log.timestamp).toLocaleString('id-ID')}
                    </p>
                  </div>

                  <button
                    onClick={() => setSelectedLog(selectedLog?.id === log.id ? null : log)}
                    className="flex items-center gap-2 px-3 py-1 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors text-sm"
                  >
                    <Eye className="w-4 h-4" />
                    Details
                  </button>
                </div>

                {/* Show details if selected */}
                {selectedLog?.id === log.id && (
                  <div className="mt-3 pt-3 border-t border-gray-200 space-y-3">
                    <div>
                      <p className="text-xs text-gray-600 mb-1">Record ID:</p>
                      <p className="text-xs font-mono bg-gray-50 p-2 rounded">{log.record_id}</p>
                    </div>

                    <div>
                      <p className="text-xs text-gray-600 mb-1">Hash (Integrity):</p>
                      <p className="text-xs font-mono bg-gray-50 p-2 rounded break-all">{log.hash}</p>
                    </div>

                    {log.before_data && (
                      <div>
                        <p className="text-xs text-gray-600 mb-1">Before:</p>
                        <pre className="text-xs bg-red-50 p-2 rounded overflow-x-auto">
                          {JSON.stringify(log.before_data, null, 2)}
                        </pre>
                      </div>
                    )}

                    {log.after_data && (
                      <div>
                        <p className="text-xs text-gray-600 mb-1">After:</p>
                        <pre className="text-xs bg-green-50 p-2 rounded overflow-x-auto">
                          {JSON.stringify(log.after_data, null, 2)}
                        </pre>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white border border-gray-200 rounded-xl p-4">
          <div className="text-sm text-gray-600 mb-1">Total Logs</div>
          <div className="text-2xl font-bold text-gray-900">{filteredLogs.length}</div>
        </div>

        <div className="bg-white border border-gray-200 rounded-xl p-4">
          <div className="text-sm text-gray-600 mb-1">INSERT Actions</div>
          <div className="text-2xl font-bold text-green-600">
            {filteredLogs.filter(l => l.action === 'INSERT').length}
          </div>
        </div>

        <div className="bg-white border border-gray-200 rounded-xl p-4">
          <div className="text-sm text-gray-600 mb-1">UPDATE Actions</div>
          <div className="text-2xl font-bold text-blue-600">
            {filteredLogs.filter(l => l.action === 'UPDATE').length}
          </div>
        </div>
      </div>

      {/* Info */}
      <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
        <div className="flex items-start gap-3">
          <Activity className="w-5 h-5 text-blue-600 mt-0.5" />
          <div>
            <p className="font-semibold text-blue-900">Immutable Audit Trail</p>
            <p className="text-sm text-blue-700 mt-1">
              Setiap perubahan data (INSERT, UPDATE, DELETE) otomatis ter-log dengan hash untuk memastikan
              integrity. Audit trail tidak dapat diubah atau dihapus, memberikan transparansi penuh.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
