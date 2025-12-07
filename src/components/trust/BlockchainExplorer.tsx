import { useState, useEffect } from 'react';
import { Lock, Search, Download, RefreshCw, CheckCircle, XCircle, AlertTriangle } from 'lucide-react';
import { supabase, supabaseUrl } from '../../utils/supabase';
import { toast } from 'sonner';

const API_BASE = `${supabaseUrl}/functions/v1/make-server-0de2bb3b`;

interface BlockchainBlock {
  id: string;
  index: number;
  timestamp: string;
  data: any;
  hash: string;
  previous_hash: string;
  category: string;
  user_id: string;
}

export function BlockchainExplorer() {
  const [chain, setChain] = useState<BlockchainBlock[]>([]);
  const [stats, setStats] = useState({
    totalBlocks: 0,
    chainSize: 0,
    firstBlockTime: new Date().toISOString(),
    lastBlockTime: new Date().toISOString(),
  });
  const [searchQuery, setSearchQuery] = useState('');
  const [verificationStatus, setVerificationStatus] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [verifying, setVerifying] = useState(false);

  useEffect(() => {
    loadData();

    // Real-time subscription
    const channel = supabase
      .channel('blockchain_changes')
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'ledger_blocks'
      }, () => {
        console.log('Blockchain changed');
        loadData();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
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

      // Load blockchain blocks
      const { data, error } = await supabase
        .from('ledger_blocks')
        .select('*')
        .order('index', { ascending: false })
        .limit(100);

      if (error) {
        console.error('Error loading blockchain:', error);
        toast.error('Gagal memuat blockchain');
        setLoading(false);
        return;
      }

      const blocks = data || [];
      setChain(blocks);

      // Calculate stats
      if (blocks.length > 0) {
        const timestamps = blocks.map(b => new Date(b.timestamp).getTime());
        setStats({
          totalBlocks: blocks.length,
          chainSize: JSON.stringify(blocks).length,
          firstBlockTime: new Date(Math.min(...timestamps)).toISOString(),
          lastBlockTime: new Date(Math.max(...timestamps)).toISOString(),
        });
      }
    } catch (error) {
      console.error('Error in loadData:', error);
      toast.error('Terjadi kesalahan');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyChain = async () => {
    setVerifying(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      
      if (!session) {
        toast.error('Anda harus login terlebih dahulu');
        setVerifying(false);
        return;
      }

      const response = await fetch(
        `${API_BASE}/blockchain/verify`,
        {
          method: 'GET',
          headers: {
            'Authorization': `Bearer ${session.access_token}`,
            'Content-Type': 'application/json',
          },
        }
      );

      if (!response.ok) {
        throw new Error('Verification failed');
      }

      const result = await response.json();
      setVerificationStatus(result);

      if (result.isValid) {
        toast.success('Blockchain verified - No tampering detected!');
      } else {
        toast.error('Blockchain verification failed - Tampering detected!');
      }
    } catch (error) {
      console.error('Error verifying chain:', error);
      toast.error('Gagal memverifikasi blockchain');
    } finally {
      setVerifying(false);
    }
  };

  const handleExportChain = () => {
    const exported = JSON.stringify(chain, null, 2);
    const blob = new Blob([exported], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `blockchain-export-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Blockchain exported successfully');
  };

  const filteredChain = searchQuery
    ? chain.filter(block => 
        JSON.stringify(block).toLowerCase().includes(searchQuery.toLowerCase())
      )
    : chain;

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="text-center">
          <RefreshCw className="w-8 h-8 animate-spin mx-auto mb-2 text-blue-600" />
          <p className="text-gray-600">Memuat blockchain...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-white border border-gray-200 rounded-xl p-4">
          <div className="text-sm text-gray-600 mb-1">Total Blocks</div>
          <div className="text-2xl font-bold text-gray-900">{stats.totalBlocks}</div>
        </div>
        <div className="bg-white border border-gray-200 rounded-xl p-4">
          <div className="text-sm text-gray-600 mb-1">Chain Size</div>
          <div className="text-2xl font-bold text-gray-900">
            {(stats.chainSize / 1024).toFixed(1)} KB
          </div>
        </div>
        <div className="bg-white border border-gray-200 rounded-xl p-4">
          <div className="text-sm text-gray-600 mb-1">First Block</div>
          <div className="text-sm font-semibold text-gray-900">
            {new Date(stats.firstBlockTime).toLocaleDateString('id-ID')}
          </div>
        </div>
        <div className="bg-white border border-gray-200 rounded-xl p-4">
          <div className="text-sm text-gray-600 mb-1">Latest Block</div>
          <div className="text-sm font-semibold text-gray-900">
            {new Date(stats.lastBlockTime).toLocaleDateString('id-ID')}
          </div>
        </div>
      </div>

      {/* Controls */}
      <div className="bg-white border border-gray-200 rounded-xl p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex-1 min-w-[200px]">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search blockchain..."
                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          <button
            onClick={handleVerifyChain}
            disabled={verifying}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50"
          >
            <Lock className="w-4 h-4" />
            {verifying ? 'Verifying...' : 'Verify Chain'}
          </button>

          <button
            onClick={handleExportChain}
            className="flex items-center gap-2 px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
          >
            <Download className="w-4 h-4" />
            Export
          </button>

          <button
            onClick={loadData}
            className="flex items-center gap-2 px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
          >
            <RefreshCw className="w-4 h-4" />
            Refresh
          </button>
        </div>
      </div>

      {/* Verification Status */}
      {verificationStatus && (
        <div className={`border rounded-xl p-4 ${
          verificationStatus.isValid
            ? 'bg-green-50 border-green-200'
            : 'bg-red-50 border-red-200'
        }`}>
          <div className="flex items-center gap-3">
            {verificationStatus.isValid ? (
              <CheckCircle className="w-6 h-6 text-green-600" />
            ) : (
              <XCircle className="w-6 h-6 text-red-600" />
            )}
            <div className="flex-1">
              <p className={`font-semibold ${
                verificationStatus.isValid ? 'text-green-900' : 'text-red-900'
              }`}>
                {verificationStatus.isValid
                  ? 'Blockchain Verified ✓'
                  : 'Verification Failed ✗'}
              </p>
              {verificationStatus.errors && verificationStatus.errors.length > 0 && (
                <ul className="mt-2 text-sm text-red-700 space-y-1">
                  {verificationStatus.errors.map((error: string, idx: number) => (
                    <li key={idx}>• {error}</li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Blockchain Blocks */}
      <div className="bg-white border border-gray-200 rounded-xl p-6">
        <h3 className="font-semibold mb-4">Blockchain Ledger ({filteredChain.length} blocks)</h3>

        {filteredChain.length === 0 ? (
          <div className="text-center py-8 text-gray-500">
            <Lock className="w-12 h-12 mx-auto mb-2 opacity-50" />
            <p>Blockchain kosong atau tidak ditemukan</p>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredChain.map((block, index) => (
              <div
                key={block.id}
                className="border border-gray-200 rounded-lg p-4 hover:border-blue-300 transition-colors"
              >
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
                      <span className="font-bold text-blue-600">#{block.index}</span>
                    </div>
                    <div>
                      <p className="font-semibold text-gray-900">
                        Block {block.index}
                      </p>
                      <p className="text-xs text-gray-500">
                        {new Date(block.timestamp).toLocaleString('id-ID')}
                      </p>
                    </div>
                  </div>
                  <span className={`px-3 py-1 rounded-full text-xs font-medium ${
                    block.category === 'genesis'
                      ? 'bg-purple-100 text-purple-700'
                      : block.category === 'transaction_income'
                      ? 'bg-green-100 text-green-700'
                      : block.category === 'transaction_expense'
                      ? 'bg-red-100 text-red-700'
                      : block.category === 'inventory_in'
                      ? 'bg-blue-100 text-blue-700'
                      : block.category === 'inventory_out'
                      ? 'bg-orange-100 text-orange-700'
                      : 'bg-gray-100 text-gray-700'
                  }`}>
                    {block.category.replace(/_/g, ' ')}
                  </span>
                </div>

                <div className="bg-gray-50 rounded-lg p-3 mb-3">
                  <p className="text-xs text-gray-600 mb-1">Data:</p>
                  <pre className="text-xs text-gray-800 overflow-x-auto">
                    {JSON.stringify(block.data, null, 2)}
                  </pre>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs">
                  <div>
                    <span className="text-gray-600">Hash:</span>
                    <p className="font-mono text-gray-900 break-all">{block.hash}</p>
                  </div>
                  <div>
                    <span className="text-gray-600">Previous Hash:</span>
                    <p className="font-mono text-gray-900 break-all">{block.previous_hash}</p>
                  </div>
                </div>

                {/* Link indicator */}
                {index < filteredChain.length - 1 && (
                  <div className="flex justify-center mt-3">
                    <div className="w-px h-4 bg-blue-300"></div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Real-time Status */}
      <div className="bg-gradient-to-r from-green-50 to-emerald-50 border border-green-200 rounded-xl p-4">
        <div className="flex items-center gap-3">
          <div className="w-3 h-3 bg-green-500 rounded-full animate-pulse"></div>
          <div>
            <p className="font-semibold text-green-900">Real-time Blockchain Sync</p>
            <p className="text-sm text-green-700">
              Semua transaksi dan inventory movements otomatis ter-log ke blockchain
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}