import { useState, useEffect, useRef } from 'react';
import { FileCheck, Upload, AlertTriangle, CheckCircle, XCircle, RefreshCw, FileText } from 'lucide-react';
import { invoiceAPI } from '../../utils/trustSecurityAPI';
import { toast } from 'sonner';

interface InvoiceAnalysis {
  id: string;
  file_name: string;
  fraud_score: number;
  risk_level: string;
  anomalies: string[];
  ai_analysis: string;
  created_at: string;
}

export function InvoiceFraudDetection() {
  const [history, setHistory] = useState<InvoiceAnalysis[]>([]);
  const [currentAnalysis, setCurrentAnalysis] = useState<InvoiceAnalysis | null>(null);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    loadHistory();
  }, []);

  const loadHistory = async () => {
    try {
      setLoading(true);
      const result = await invoiceAPI.getInvoiceHistory();
      setHistory(result.data || []);
    } catch (error: any) {
      console.error('Error loading invoice history:', error);
      toast.error('Gagal memuat riwayat invoice');
    } finally {
      setLoading(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate file type
    const validTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'application/pdf'];
    if (!validTypes.includes(file.type)) {
      toast.error('Format tidak didukung', {
        description: 'Upload file JPG, PNG, WEBP, atau PDF'
      });
      return;
    }

    // Validate file size (max 10MB)
    if (file.size > 10 * 1024 * 1024) {
      toast.error('File terlalu besar', {
        description: 'Maksimal 10MB'
      });
      return;
    }

    setUploading(true);
    toast.info('Mengupload invoice...', { description: 'Mohon tunggu' });

    try {
      // Upload file to Supabase Storage
      const fileUrl = await invoiceAPI.uploadInvoiceFile(file);
      
      toast.success('File berhasil diupload!');
      
      // Analyze invoice
      setAnalyzing(true);
      toast.info('Menganalisis invoice...', { description: 'AI sedang bekerja' });

      const result = await invoiceAPI.analyzeInvoice(fileUrl, file.name);
      
      setCurrentAnalysis(result.data);
      toast.success('Analisis selesai!');

      // Reload history
      loadHistory();

      // Reset file input
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    } catch (error: any) {
      console.error('Error analyzing invoice:', error);
      toast.error('Gagal menganalisis invoice', {
        description: error.message || 'Terjadi kesalahan'
      });
    } finally {
      setUploading(false);
      setAnalyzing(false);
    }
  };

  const getRiskColor = (riskLevel: string) => {
    switch (riskLevel?.toLowerCase()) {
      case 'low':
        return 'bg-green-100 text-green-700 border-green-200';
      case 'medium':
        return 'bg-orange-100 text-orange-700 border-orange-200';
      case 'high':
        return 'bg-red-100 text-red-700 border-red-200';
      default:
        return 'bg-gray-100 text-gray-700 border-gray-200';
    }
  };

  const getRiskIcon = (riskLevel: string) => {
    switch (riskLevel?.toLowerCase()) {
      case 'low':
        return <CheckCircle className="w-5 h-5" />;
      case 'medium':
        return <AlertTriangle className="w-5 h-5" />;
      case 'high':
        return <XCircle className="w-5 h-5" />;
      default:
        return <FileCheck className="w-5 h-5" />;
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="text-center">
          <RefreshCw className="w-8 h-8 animate-spin mx-auto mb-2 text-blue-600" />
          <p className="text-gray-600">Memuat data invoice...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Upload Section */}
      <div className="bg-white border border-gray-200 rounded-xl p-6">
        <div className="flex items-center gap-2 mb-4">
          <Upload className="w-5 h-5 text-blue-600" />
          <h3 className="font-semibold">Upload Invoice untuk Analisis</h3>
        </div>

        <div className="border-2 border-dashed border-gray-300 rounded-xl p-8 text-center">
          <FileText className="w-12 h-12 mx-auto mb-3 text-gray-400" />
          <p className="text-gray-600 mb-4">
            Upload invoice dalam format JPG, PNG, WEBP, atau PDF
          </p>
          
          <label className={`inline-flex items-center gap-2 px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors cursor-pointer ${
            uploading || analyzing ? 'opacity-50 cursor-not-allowed' : ''
          }`}>
            <Upload className="w-4 h-4" />
            {uploading ? 'Mengupload...' : analyzing ? 'Menganalisis...' : 'Pilih File'}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/jpg,image/png,image/webp,application/pdf"
              onChange={handleFileUpload}
              className="hidden"
              disabled={uploading || analyzing}
            />
          </label>

          <p className="text-sm text-gray-500 mt-3">
            Maksimal 10MB • AI akan menganalisis untuk mendeteksi fraud
          </p>
        </div>
      </div>

      {/* Current Analysis */}
      {currentAnalysis && (
        <div className="bg-white border border-gray-200 rounded-xl p-6">
          <h3 className="font-semibold mb-4">Hasil Analisis Terbaru</h3>

          <div className={`border-2 rounded-xl p-4 mb-4 ${getRiskColor(currentAnalysis.risk_level)}`}>
            <div className="flex items-center gap-3 mb-3">
              {getRiskIcon(currentAnalysis.risk_level)}
              <div className="flex-1">
                <p className="font-semibold">
                  Risk Level: {currentAnalysis.risk_level?.toUpperCase() || 'UNKNOWN'}
                </p>
                <p className="text-sm">
                  Fraud Score: {currentAnalysis.fraud_score}/100
                </p>
              </div>
            </div>

            {currentAnalysis.anomalies && currentAnalysis.anomalies.length > 0 && (
              <div className="mt-3 pt-3 border-t border-current/20">
                <p className="font-semibold text-sm mb-2">Anomalies Detected:</p>
                <ul className="space-y-1">
                  {currentAnalysis.anomalies.map((anomaly, idx) => (
                    <li key={idx} className="text-sm flex items-start gap-2">
                      <span>•</span>
                      <span>{anomaly}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {currentAnalysis.ai_analysis && (
            <div className="bg-purple-50 border border-purple-200 rounded-lg p-4">
              <p className="text-sm font-semibold text-purple-900 mb-2">AI Analysis:</p>
              <p className="text-sm text-purple-800 whitespace-pre-wrap">
                {currentAnalysis.ai_analysis}
              </p>
            </div>
          )}

          <div className="mt-4 text-xs text-gray-500">
            <p>File: {currentAnalysis.file_name}</p>
            <p>Analyzed: {new Date(currentAnalysis.created_at).toLocaleString('id-ID')}</p>
          </div>
        </div>
      )}

      {/* History */}
      <div className="bg-white border border-gray-200 rounded-xl p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-semibold">Riwayat Analisis ({history.length})</h3>
          <button
            onClick={loadHistory}
            className="flex items-center gap-2 px-3 py-1 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors text-sm"
          >
            <RefreshCw className="w-4 h-4" />
            Refresh
          </button>
        </div>

        {history.length === 0 ? (
          <div className="text-center py-8 text-gray-500">
            <FileCheck className="w-12 h-12 mx-auto mb-2 opacity-50" />
            <p>Belum ada invoice yang dianalisis</p>
          </div>
        ) : (
          <div className="space-y-3">
            {history.map((item) => (
              <div
                key={item.id}
                className="border border-gray-200 rounded-lg p-4 hover:border-blue-300 transition-colors cursor-pointer"
                onClick={() => setCurrentAnalysis(item)}
              >
                <div className="flex items-start justify-between mb-2">
                  <div className="flex-1">
                    <p className="font-semibold text-gray-900">{item.file_name}</p>
                    <p className="text-xs text-gray-500">
                      {new Date(item.created_at).toLocaleString('id-ID')}
                    </p>
                  </div>
                  <div className={`px-3 py-1 rounded-full text-xs font-medium border ${getRiskColor(item.risk_level)}`}>
                    {item.risk_level?.toUpperCase() || 'UNKNOWN'}
                  </div>
                </div>

                <div className="flex items-center gap-4 text-sm">
                  <div>
                    <span className="text-gray-600">Fraud Score:</span>
                    <span className="ml-1 font-semibold">{item.fraud_score}/100</span>
                  </div>
                  {item.anomalies && item.anomalies.length > 0 && (
                    <div>
                      <span className="text-gray-600">Anomalies:</span>
                      <span className="ml-1 font-semibold text-red-600">{item.anomalies.length}</span>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Info */}
      <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
        <div className="flex items-start gap-3">
          <FileCheck className="w-5 h-5 text-blue-600 mt-0.5" />
          <div>
            <p className="font-semibold text-blue-900">AI-Powered Fraud Detection</p>
            <p className="text-sm text-blue-700 mt-1">
              Sistem menggunakan OCR + AI untuk mengekstrak data invoice dan mendeteksi anomali seperti duplikasi,
              harga tidak wajar, atau informasi tidak konsisten. Hasil tersimpan di blockchain.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
