import { useState } from 'react';
import { FileText, CheckCircle, AlertCircle, Download, Sparkles, ExternalLink, FileDown } from 'lucide-react';
import { LegalitasEngine, IzinRequirement } from '../../utils/legalitasEngine';
import { queryLegalitasAI, queryDocumentGeneratorAI } from '../../utils/groqClient';

interface LegalitasPageProps {
  businessType?: string;
}

export function LegalitasPage({ businessType: userBusinessType }: LegalitasPageProps) {
  const [jenisUsaha, setJenisUsaha] = useState(userBusinessType || '');
  const [analysis, setAnalysis] = useState<any>(null);
  const [selectedTemplate, setSelectedTemplate] = useState('');
  const [templateData, setTemplateData] = useState<any>({});
  const [generatedTemplate, setGeneratedTemplate] = useState('');
  const [aiInsight, setAiInsight] = useState('');
  const [loadingAI, setLoadingAI] = useState(false);
  const [generatingDoc, setGeneratingDoc] = useState(false);

  const handleAnalyze = (e: React.FormEvent) => {
    e.preventDefault();
    if (!jenisUsaha) return;

    const result = LegalitasEngine.analyze(jenisUsaha);
    setAnalysis(result);
  };

  const handleAIAnalysis = async () => {
    if (!jenisUsaha) {
      setAiInsight('Masukkan jenis usaha terlebih dahulu.');
      return;
    }

    setLoadingAI(true);
    try {
      const response = await queryLegalitasAI(
        jenisUsaha,
        'Berikan informasi lengkap tentang legalitas dan izin yang diperlukan'
      );
      setAiInsight(response);
    } catch (error) {
      setAiInsight('Terjadi kesalahan saat menganalisis. Menggunakan rule-based engine.');
    } finally {
      setLoadingAI(false);
    }
  };

  const handleGenerateTemplate = async () => {
    if (!selectedTemplate) return;
    setGeneratingDoc(true);
    try {
      const response = await queryDocumentGeneratorAI(
        selectedTemplate,
        templateData
      );
      setGeneratedTemplate(response);
    } catch (error) {
      setGeneratedTemplate('Terjadi kesalahan saat menghasilkan template.');
    } finally {
      setGeneratingDoc(false);
    }
  };

  const jenisUsahaExamples = [
    'Makanan & Minuman',
    'Katering',
    'Kue & Roti',
    'Kosmetik & Skincare',
    'Fashion & Pakaian',
    'Konveksi',
    'Toko Online',
    'Jasa Konsultan',
  ];

  const templateOptions = [
    { value: 'surat pernyataan', label: 'Surat Pernyataan', icon: '📄' },
    { value: 'daftar bahan', label: 'Daftar Bahan Baku', icon: '📋' },
    { value: 'sop produksi', label: 'SOP Produksi', icon: '📝' },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-gray-900 mb-2">📋 Perizinan Copilot</h1>
          <p className="text-gray-600">Panduan lengkap legalitas dan izin UMKM dengan AI</p>
        </div>
        <button
          onClick={handleAIAnalysis}
          disabled={loadingAI || !jenisUsaha}
          className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-green-600 to-emerald-600 text-white rounded-lg hover:from-green-700 hover:to-emerald-700 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <Sparkles className="w-5 h-5" />
          {loadingAI ? 'Menganalisis...' : 'AI Insight'}
        </button>
      </div>

      {/* AI Insight */}
      {aiInsight && (
        <div className="bg-gradient-to-br from-green-50 to-emerald-50 rounded-xl p-6 border border-green-200">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 bg-gradient-to-br from-green-500 to-emerald-600 rounded-lg flex items-center justify-center flex-shrink-0">
              <Sparkles className="w-5 h-5 text-white" />
            </div>
            <div className="flex-1">
              <h3 className="text-green-900 mb-3">✨ AI Insight Legalitas</h3>
              <div className="text-green-800 whitespace-pre-wrap text-sm leading-relaxed">
                {aiInsight}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Input Form */}
      <div className="bg-white rounded-xl p-6 border border-gray-200">
        <h3 className="text-gray-900 mb-4">🔍 Cek Legalitas Usaha Anda</h3>
        <form onSubmit={handleAnalyze} className="space-y-4">
          <div>
            <label className="block text-gray-700 text-sm mb-2">
              Jenis Usaha <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              list="jenis-usaha-examples"
              value={jenisUsaha}
              onChange={(e) => setJenisUsaha(e.target.value)}
              placeholder="Contoh: Makanan & Minuman, Kosmetik, Fashion"
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
              required
            />
            <datalist id="jenis-usaha-examples">
              {jenisUsahaExamples.map((ex) => (
                <option key={ex} value={ex} />
              ))}
            </datalist>
            <p className="text-gray-500 text-sm mt-2">
              💡 Ketik jenis usaha Anda untuk mendapatkan daftar izin yang diperlukan
            </p>
          </div>

          <button
            type="submit"
            className="w-full bg-green-600 text-white py-3 rounded-lg hover:bg-green-700 transition-colors flex items-center justify-center gap-2"
          >
            <FileText className="w-5 h-5" />
            Analisis Legalitas
          </button>
        </form>
      </div>

      {/* Analysis Results */}
      {analysis && (
        <>
          {/* Summary */}
          <div className="bg-blue-50 rounded-xl p-6 border border-blue-200">
            <h3 className="text-blue-900 mb-3">📊 Summary</h3>
            <p className="text-blue-800 text-sm mb-4">{analysis.summary}</p>

            {analysis.prioritas.length > 0 && (
              <div className="bg-white rounded-lg p-4">
                <p className="text-blue-900 mb-2">🎯 Prioritas Izin Wajib:</p>
                <ul className="space-y-1">
                  {analysis.prioritas.map((izin: string, idx: number) => (
                    <li key={idx} className="flex items-center gap-2 text-blue-700 text-sm">
                      <CheckCircle className="w-4 h-4 text-blue-600" />
                      {izin}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* Izin Cards */}
          <div className="space-y-4">
            <h3 className="text-gray-900">📄 Detail Izin yang Diperlukan</h3>
            {analysis.izinDiperlukan.map((izin: IzinRequirement, idx: number) => (
              <div
                key={idx}
                className="bg-white rounded-xl p-6 border-2 border-gray-200 hover:border-green-300 hover:shadow-lg transition-all"
              >
                {/* Header */}
                <div className="flex items-start justify-between mb-4">
                  <div className="flex-1">
                    <div className="flex items-center gap-3 mb-2">
                      {izin.wajib ? (
                        <div className="w-10 h-10 bg-red-100 rounded-lg flex items-center justify-center">
                          <AlertCircle className="w-5 h-5 text-red-600" />
                        </div>
                      ) : (
                        <div className="w-10 h-10 bg-gray-100 rounded-lg flex items-center justify-center">
                          <FileText className="w-5 h-5 text-gray-600" />
                        </div>
                      )}
                      <div>
                        <h4 className="text-gray-900">{izin.nama}</h4>
                        {izin.keterangan && (
                          <p className="text-gray-600 text-sm mt-1">{izin.keterangan}</p>
                        )}
                      </div>
                    </div>
                  </div>
                  <span
                    className={`px-3 py-1 rounded-full text-sm ${
                      izin.wajib
                        ? 'bg-red-100 text-red-700 border border-red-300'
                        : 'bg-gray-100 text-gray-700 border border-gray-300'
                    }`}
                  >
                    {izin.wajib ? '⚠️ Wajib' : 'Opsional'}
                  </span>
                </div>

                {/* Stats */}
                <div className="grid grid-cols-2 gap-4 mb-4 p-4 bg-gray-50 rounded-lg">
                  <div>
                    <p className="text-gray-500 text-xs mb-1">💰 Estimasi Biaya</p>
                    <p className="text-gray-900">{izin.estimasiBiaya}</p>
                  </div>
                  <div>
                    <p className="text-gray-500 text-xs mb-1">⏱️ Estimasi Waktu</p>
                    <p className="text-gray-900">{izin.estimasiWaktu}</p>
                  </div>
                </div>

                {/* Content Grid */}
                <div className="grid md:grid-cols-2 gap-6">
                  {/* Syarat */}
                  <div>
                    <h5 className="text-gray-900 mb-3 flex items-center gap-2">
                      <span className="w-6 h-6 bg-blue-100 rounded flex items-center justify-center text-xs">📌</span>
                      Syarat Dokumen
                    </h5>
                    <ul className="space-y-2">
                      {izin.syarat.map((s, i) => (
                        <li key={i} className="flex items-start gap-2 text-gray-700 text-sm">
                          <span className="text-green-500 mt-0.5">✓</span>
                          <span>{s}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Langkah */}
                  <div>
                    <h5 className="text-gray-900 mb-3 flex items-center gap-2">
                      <span className="w-6 h-6 bg-green-100 rounded flex items-center justify-center text-xs">📝</span>
                      Langkah-langkah
                    </h5>
                    <ol className="space-y-2">
                      {izin.langkah.map((l, i) => (
                        <li key={i} className="flex items-start gap-2 text-gray-700 text-sm">
                          <span className="text-green-600 font-semibold">{i + 1}.</span>
                          <span>{l}</span>
                        </li>
                      ))}
                    </ol>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Quick Links */}
          <div className="bg-gradient-to-br from-indigo-50 to-blue-50 rounded-xl p-6 border border-indigo-200">
            <h3 className="text-indigo-900 mb-4">🔗 Link Berguna</h3>
            <div className="grid md:grid-cols-2 gap-3">
              <a
                href="https://oss.go.id"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between p-3 bg-white rounded-lg hover:shadow-md transition-shadow border border-indigo-100"
              >
                <div>
                  <p className="text-gray-900 text-sm">OSS - Sistem Perizinan</p>
                  <p className="text-gray-500 text-xs">Daftar NIB & izin lainnya</p>
                </div>
                <ExternalLink className="w-4 h-4 text-indigo-600" />
              </a>

              <a
                href="https://halal.go.id"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between p-3 bg-white rounded-lg hover:shadow-md transition-shadow border border-indigo-100"
              >
                <div>
                  <p className="text-gray-900 text-sm">SIHALAL - BPJPH</p>
                  <p className="text-gray-500 text-xs">Sertifikasi halal</p>
                </div>
                <ExternalLink className="w-4 h-4 text-indigo-600" />
              </a>

              <a
                href="https://cekbpom.pom.go.id"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between p-3 bg-white rounded-lg hover:shadow-md transition-shadow border border-indigo-100"
              >
                <div>
                  <p className="text-gray-900 text-sm">BPOM Online</p>
                  <p className="text-gray-500 text-xs">Notifikasi produk</p>
                </div>
                <ExternalLink className="w-4 h-4 text-indigo-600" />
              </a>

              <a
                href="https://www.indonesia.go.id"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between p-3 bg-white rounded-lg hover:shadow-md transition-shadow border border-indigo-100"
              >
                <div>
                  <p className="text-gray-900 text-sm">Portal Indonesia</p>
                  <p className="text-gray-500 text-xs">Informasi umum</p>
                </div>
                <ExternalLink className="w-4 h-4 text-indigo-600" />
              </a>
            </div>
          </div>
        </>
      )}

      {/* Template Generator */}
      <div className="bg-white rounded-xl p-6 border-2 border-violet-200">
        <h3 className="text-gray-900 mb-4">📝 Generator Template Dokumen</h3>

        <div className="space-y-4">
          <div>
            <label className="block text-gray-700 text-sm mb-2">Pilih Template</label>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {templateOptions.map((opt) => (
                <button
                  key={opt.value}
                  onClick={() => {
                    setSelectedTemplate(opt.value);
                    setGeneratedTemplate('');
                    setTemplateData({});
                  }}
                  className={`p-4 border-2 rounded-lg transition-all text-left ${
                    selectedTemplate === opt.value
                      ? 'border-violet-500 bg-violet-50'
                      : 'border-gray-200 hover:border-violet-300'
                  }`}
                >
                  <div className="text-2xl mb-2">{opt.icon}</div>
                  <p className="text-gray-900 text-sm">{opt.label}</p>
                </button>
              ))}
            </div>
          </div>

          {/* Template Forms */}
          {selectedTemplate === 'surat pernyataan' && (
            <div className="grid md:grid-cols-2 gap-4 p-4 bg-gray-50 rounded-lg">
              <input
                type="text"
                placeholder="Nama Pemilik"
                onChange={(e) => setTemplateData({ ...templateData, nama: e.target.value })}
                className="px-4 py-2 border border-gray-300 rounded-lg"
              />
              <input
                type="text"
                placeholder="NIK"
                onChange={(e) => setTemplateData({ ...templateData, nik: e.target.value })}
                className="px-4 py-2 border border-gray-300 rounded-lg"
              />
              <input
                type="text"
                placeholder="Alamat Lengkap"
                onChange={(e) => setTemplateData({ ...templateData, alamat: e.target.value })}
                className="px-4 py-2 border border-gray-300 rounded-lg"
              />
              <input
                type="text"
                placeholder="Nama Usaha"
                onChange={(e) => setTemplateData({ ...templateData, namaUsaha: e.target.value })}
                className="px-4 py-2 border border-gray-300 rounded-lg"
              />
              <input
                type="text"
                placeholder="Bidang Usaha"
                onChange={(e) => setTemplateData({ ...templateData, bidangUsaha: e.target.value })}
                className="px-4 py-2 border border-gray-300 rounded-lg"
              />
              <input
                type="text"
                placeholder="Lokasi Usaha"
                onChange={(e) => setTemplateData({ ...templateData, lokasiUsaha: e.target.value })}
                className="px-4 py-2 border border-gray-300 rounded-lg"
              />
              <input
                type="text"
                placeholder="Kota"
                onChange={(e) => setTemplateData({ ...templateData, kota: e.target.value })}
                className="px-4 py-2 border border-gray-300 rounded-lg"
              />
            </div>
          )}

          {selectedTemplate === 'daftar bahan' && (
            <div className="grid md:grid-cols-2 gap-4 p-4 bg-gray-50 rounded-lg">
              <input
                type="text"
                placeholder="Nama Produk"
                onChange={(e) => setTemplateData({ ...templateData, namaProduk: e.target.value })}
                className="px-4 py-2 border border-gray-300 rounded-lg"
              />
              <input
                type="text"
                placeholder="Nama Produsen"
                onChange={(e) => setTemplateData({ ...templateData, produsen: e.target.value })}
                className="px-4 py-2 border border-gray-300 rounded-lg"
              />
              <div className="md:col-span-2">
                <textarea
                  placeholder="Daftar bahan (pisahkan dengan enter)"
                  onChange={(e) =>
                    setTemplateData({ ...templateData, bahan: e.target.value.split('\n') })
                  }
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg"
                  rows={4}
                />
              </div>
            </div>
          )}

          {selectedTemplate && (
            <button
              onClick={handleGenerateTemplate}
              disabled={generatingDoc}
              className="w-full bg-violet-600 text-white py-3 rounded-lg hover:bg-violet-700 transition-colors flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Sparkles className="w-5 h-5" />
              {generatingDoc ? 'Generating...' : 'Generate Template dengan AI'}
            </button>
          )}

          {/* Generated Template */}
          {generatedTemplate && (
            <div className="bg-white rounded-lg p-6 border border-gray-200">
              <div className="flex justify-between items-center mb-4">
                <h4 className="text-gray-900">Template Generated</h4>
                <button
                  onClick={() => {
                    // Fallback copy method for when Clipboard API is blocked
                    try {
                      const textarea = document.createElement('textarea');
                      textarea.value = generatedTemplate;
                      textarea.style.position = 'fixed';
                      textarea.style.opacity = '0';
                      document.body.appendChild(textarea);
                      textarea.select();
                      document.execCommand('copy');
                      document.body.removeChild(textarea);
                      alert('Template disalin ke clipboard!');
                    } catch (err) {
                      console.error('Copy failed:', err);
                      alert('Gagal menyalin. Silakan copy manual dari text area.');
                    }
                  }}
                  className="flex items-center gap-2 px-4 py-2 bg-violet-600 text-white rounded-lg hover:bg-violet-700 transition-colors"
                >
                  <Download className="w-4 h-4" />
                  Copy
                </button>
              </div>
              <pre className="bg-gray-50 p-4 rounded border border-gray-200 overflow-x-auto whitespace-pre-wrap text-sm text-gray-700">
                {generatedTemplate}
              </pre>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default LegalitasPage;