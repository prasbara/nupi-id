import { useState, useEffect } from 'react';
import { QrCode, Scan, Download, RefreshCw, Package } from 'lucide-react';
import { qrAPI } from '../../utils/trustSecurityAPI';
import { toast } from 'sonner';

interface QRCodeData {
  id: string;
  qr_id: string;
  product_id: string;
  product_name: string;
  batch_number: string;
  supplier_id?: string;
  supplier_name?: string;
  qr_image_url?: string;
  created_at: string;
}

export function QRCodeManager() {
  const [history, setHistory] = useState<QRCodeData[]>([]);
  const [generatedQR, setGeneratedQR] = useState<QRCodeData | null>(null);
  const [scanResult, setScanResult] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [scanning, setScanning] = useState(false);

  const [generateForm, setGenerateForm] = useState({
    productId: '',
    productName: '',
    batchNumber: '',
    supplierId: '',
    supplierName: '',
  });

  const [scanForm, setScanForm] = useState({
    qrId: '',
  });

  useEffect(() => {
    loadHistory();
  }, []);

  const loadHistory = async () => {
    try {
      setLoading(true);
      const result = await qrAPI.getQRHistory();
      setHistory(result.data || []);
    } catch (error: any) {
      console.error('Error loading QR history:', error);
      toast.error('Gagal memuat riwayat QR');
    } finally {
      setLoading(false);
    }
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!generateForm.productId || !generateForm.productName || !generateForm.batchNumber) {
      toast.error('Mohon lengkapi field yang diperlukan');
      return;
    }

    setGenerating(true);
    try {
      const result = await qrAPI.generateQR({
        productId: generateForm.productId,
        productName: generateForm.productName,
        batchNumber: generateForm.batchNumber,
        supplierId: generateForm.supplierId || undefined,
        supplierName: generateForm.supplierName || undefined,
      });

      setGeneratedQR(result.data);
      toast.success('QR Code berhasil di-generate!');

      // Reset form
      setGenerateForm({
        productId: '',
        productName: '',
        batchNumber: '',
        supplierId: '',
        supplierName: '',
      });

      // Reload history
      loadHistory();
    } catch (error: any) {
      console.error('Error generating QR:', error);
      toast.error('Gagal generate QR Code');
    } finally {
      setGenerating(false);
    }
  };

  const handleScan = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!scanForm.qrId) {
      toast.error('Masukkan QR Code ID');
      return;
    }

    setScanning(true);
    try {
      const result = await qrAPI.scanQR(scanForm.qrId);
      setScanResult(result.data);
      toast.success('QR Code berhasil discan!');
    } catch (error: any) {
      console.error('Error scanning QR:', error);
      toast.error('QR Code tidak ditemukan');
      setScanResult(null);
    } finally {
      setScanning(false);
    }
  };

  const handleDownloadQR = (qr: QRCodeData) => {
    if (qr.qr_image_url) {
      const a = document.createElement('a');
      a.href = qr.qr_image_url;
      a.download = `qr-${qr.qr_id}.png`;
      a.click();
      toast.success('QR Code downloaded');
    } else {
      toast.error('QR image tidak tersedia');
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="text-center">
          <RefreshCw className="w-8 h-8 animate-spin mx-auto mb-2 text-blue-600" />
          <p className="text-gray-600">Memuat data QR Code...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Generate QR Form */}
      <div className="bg-white border border-gray-200 rounded-xl p-6">
        <div className="flex items-center gap-2 mb-4">
          <QrCode className="w-5 h-5 text-blue-600" />
          <h3 className="font-semibold">Generate QR Code</h3>
        </div>

        <form onSubmit={handleGenerate} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Product ID *
              </label>
              <input
                type="text"
                value={generateForm.productId}
                onChange={(e) => setGenerateForm({ ...generateForm, productId: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="PRD-001"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Product Name *
              </label>
              <input
                type="text"
                value={generateForm.productName}
                onChange={(e) => setGenerateForm({ ...generateForm, productName: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="Beras Premium"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Batch Number *
              </label>
              <input
                type="text"
                value={generateForm.batchNumber}
                onChange={(e) => setGenerateForm({ ...generateForm, batchNumber: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="BATCH-2024-001"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Supplier ID
              </label>
              <input
                type="text"
                value={generateForm.supplierId}
                onChange={(e) => setGenerateForm({ ...generateForm, supplierId: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="SUP-001"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Supplier Name
              </label>
              <input
                type="text"
                value={generateForm.supplierName}
                onChange={(e) => setGenerateForm({ ...generateForm, supplierName: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="PT. Supplier ABC"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={generating}
            className="w-full bg-blue-600 text-white py-2 px-4 rounded-lg hover:bg-blue-700 transition-colors font-medium disabled:opacity-50"
          >
            {generating ? 'Generating...' : 'Generate QR Code'}
          </button>
        </form>
      </div>

      {/* Generated QR Display */}
      {generatedQR && (
        <div className="bg-white border border-gray-200 rounded-xl p-6">
          <h3 className="font-semibold mb-4">QR Code Terbaru</h3>

          <div className="flex flex-col md:flex-row items-center gap-6">
            {generatedQR.qr_image_url && (
              <div className="flex-shrink-0">
                <img
                  src={generatedQR.qr_image_url}
                  alt="QR Code"
                  className="w-48 h-48 border border-gray-300 rounded-lg"
                />
              </div>
            )}

            <div className="flex-1 space-y-2">
              <div>
                <p className="text-sm text-gray-600">QR ID</p>
                <p className="font-mono font-semibold">{generatedQR.qr_id}</p>
              </div>
              <div>
                <p className="text-sm text-gray-600">Product</p>
                <p className="font-semibold">{generatedQR.product_name}</p>
              </div>
              <div>
                <p className="text-sm text-gray-600">Batch</p>
                <p className="font-semibold">{generatedQR.batch_number}</p>
              </div>
              {generatedQR.supplier_name && (
                <div>
                  <p className="text-sm text-gray-600">Supplier</p>
                  <p className="font-semibold">{generatedQR.supplier_name}</p>
                </div>
              )}

              <button
                onClick={() => handleDownloadQR(generatedQR)}
                className="mt-4 flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
              >
                <Download className="w-4 h-4" />
                Download QR Code
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Scan QR Form */}
      <div className="bg-white border border-gray-200 rounded-xl p-6">
        <div className="flex items-center gap-2 mb-4">
          <Scan className="w-5 h-5 text-green-600" />
          <h3 className="font-semibold">Scan QR Code</h3>
        </div>

        <form onSubmit={handleScan} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              QR Code ID
            </label>
            <input
              type="text"
              value={scanForm.qrId}
              onChange={(e) => setScanForm({ qrId: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="Masukkan QR ID untuk melacak"
              required
            />
          </div>

          <button
            type="submit"
            disabled={scanning}
            className="w-full bg-green-600 text-white py-2 px-4 rounded-lg hover:bg-green-700 transition-colors font-medium disabled:opacity-50"
          >
            {scanning ? 'Scanning...' : 'Scan QR Code'}
          </button>
        </form>

        {/* Scan Result */}
        {scanResult && (
          <div className="mt-4 bg-green-50 border border-green-200 rounded-lg p-4">
            <h4 className="font-semibold text-green-900 mb-3">Scan Result</h4>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-600">Product:</span>
                <span className="font-semibold">{scanResult.product_name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">Batch:</span>
                <span className="font-semibold">{scanResult.batch_number}</span>
              </div>
              {scanResult.supplier_name && (
                <div className="flex justify-between">
                  <span className="text-gray-600">Supplier:</span>
                  <span className="font-semibold">{scanResult.supplier_name}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-gray-600">Created:</span>
                <span className="font-semibold">
                  {new Date(scanResult.created_at).toLocaleString('id-ID')}
                </span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* QR History */}
      <div className="bg-white border border-gray-200 rounded-xl p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-semibold">Riwayat QR Code ({history.length})</h3>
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
            <QrCode className="w-12 h-12 mx-auto mb-2 opacity-50" />
            <p>Belum ada QR Code yang di-generate</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {history.map((qr) => (
              <div
                key={qr.id}
                className="border border-gray-200 rounded-lg p-4 hover:border-blue-300 transition-colors"
              >
                {qr.qr_image_url && (
                  <img
                    src={qr.qr_image_url}
                    alt="QR Code"
                    className="w-full h-32 object-contain mb-3 bg-gray-50 rounded"
                  />
                )}

                <div className="space-y-1 text-sm">
                  <p className="font-semibold text-gray-900">{qr.product_name}</p>
                  <p className="text-xs text-gray-600">Batch: {qr.batch_number}</p>
                  <p className="text-xs text-gray-600">
                    {new Date(qr.created_at).toLocaleDateString('id-ID')}
                  </p>
                </div>

                <button
                  onClick={() => handleDownloadQR(qr)}
                  className="mt-3 w-full flex items-center justify-center gap-2 px-3 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors text-sm"
                >
                  <Download className="w-4 h-4" />
                  Download
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Info */}
      <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
        <div className="flex items-start gap-3">
          <Package className="w-5 h-5 text-blue-600 mt-0.5" />
          <div>
            <p className="font-semibold text-blue-900">Blockchain-Backed QR Codes</p>
            <p className="text-sm text-blue-700 mt-1">
              Setiap QR code tersimpan di blockchain untuk memastikan authenticity dan traceability.
              Scan QR code untuk melacak supply chain dari supplier hingga customer.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
