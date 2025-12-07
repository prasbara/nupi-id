import { useState, useEffect } from 'react';
import { X, CheckCircle, Database, Zap, Shield, Rocket } from 'lucide-react';
import { FEATURES } from '../../config/env';

export function WelcomeModal() {
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    // Show welcome modal only once for new users in demo mode
    const hasSeenWelcome = localStorage.getItem('has_seen_welcome');
    
    if (!hasSeenWelcome && !FEATURES.USE_SUPABASE) {
      // Delay to let the page load first
      const timer = setTimeout(() => {
        setIsOpen(true);
      }, 1000);
      
      return () => clearTimeout(timer);
    }
  }, []);

  const handleClose = () => {
    localStorage.setItem('has_seen_welcome', 'true');
    setIsOpen(false);
  };

  const handleGetStarted = () => {
    localStorage.setItem('has_seen_welcome', 'true');
    setIsOpen(false);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="bg-gradient-to-br from-blue-500 to-indigo-600 text-white p-8 relative">
          <button
            onClick={handleClose}
            className="absolute top-4 right-4 p-2 hover:bg-white/20 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
          
          <div className="flex items-center gap-4 mb-4">
            <div className="w-16 h-16 bg-white/20 backdrop-blur-sm rounded-2xl flex items-center justify-center">
              <Rocket className="w-8 h-8" />
            </div>
            <div>
              <h2 className="text-3xl font-bold">Selamat Datang di Nupi.id!</h2>
              <p className="text-blue-100 mt-1">Platform AI untuk UMKM Indonesia</p>
            </div>
          </div>
        </div>

        {/* Content */}
        <div className="p-8">
          {/* Demo Mode Info */}
          <div className="bg-blue-50 border border-blue-200 rounded-xl p-6 mb-6">
            <div className="flex items-start gap-3">
              <Zap className="w-6 h-6 text-blue-600 flex-shrink-0 mt-1" />
              <div className="flex-1">
                <h3 className="font-semibold text-blue-900 mb-2">Mode Demo Aktif</h3>
                <p className="text-blue-700 text-sm leading-relaxed">
                  Aplikasi sudah bisa langsung dipakai! Data disimpan di browser Anda (localStorage).
                  Cocok untuk testing dan demo. Tidak perlu registrasi atau setup apapun.
                </p>
              </div>
            </div>
          </div>

          {/* Features */}
          <div className="space-y-4 mb-6">
            <h3 className="font-semibold text-gray-900">Fitur Yang Tersedia:</h3>
            
            <div className="grid gap-3">
              <FeatureItem 
                icon={<CheckCircle className="w-5 h-5 text-green-600" />}
                title="Manajemen Keuangan"
                description="Catat pemasukan, pengeluaran, dan analisis keuangan"
              />
              <FeatureItem 
                icon={<CheckCircle className="w-5 h-5 text-green-600" />}
                title="Manajemen Inventory"
                description="Track stok produk, supplier, dan pergerakan barang"
              />
              <FeatureItem 
                icon={<CheckCircle className="w-5 h-5 text-green-600" />}
                title="AI Analysis"
                description="Analisis bisnis, trend forecasting, dan insights"
              />
              <FeatureItem 
                icon={<CheckCircle className="w-5 h-5 text-green-600" />}
                title="Social Media AI"
                description="Generate caption & content untuk media sosial"
              />
            </div>
          </div>

          {/* Upgrade Option */}
          <div className="bg-gradient-to-br from-gray-50 to-gray-100 border border-gray-200 rounded-xl p-6">
            <div className="flex items-start gap-3 mb-4">
              <Database className="w-6 h-6 text-gray-700 flex-shrink-0 mt-1" />
              <div className="flex-1">
                <h3 className="font-semibold text-gray-900 mb-2">Upgrade ke Production Mode</h3>
                <p className="text-gray-700 text-sm leading-relaxed mb-3">
                  Untuk data permanen di cloud, multi-device access, dan fitur lengkap:
                </p>
                <ul className="space-y-2 text-sm text-gray-600 mb-4">
                  <li className="flex items-center gap-2">
                    <Shield className="w-4 h-4 text-blue-600" />
                    <span>Setup Supabase (gratis, 5 menit)</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Shield className="w-4 h-4 text-blue-600" />
                    <span>Data tersimpan permanen di cloud</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Shield className="w-4 h-4 text-blue-600" />
                    <span>Akses dari device manapun</span>
                  </li>
                </ul>
                <a
                  href="/SETUP_NOW.md"
                  target="_blank"
                  className="inline-block text-sm text-blue-600 hover:text-blue-700 font-medium hover:underline"
                >
                  Lihat Panduan Setup →
                </a>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="border-t border-gray-200 p-6 bg-gray-50">
          <button
            onClick={handleGetStarted}
            className="w-full bg-gradient-to-r from-blue-500 to-indigo-600 text-white py-3 rounded-xl font-medium hover:from-blue-600 hover:to-indigo-700 transition-all duration-200 shadow-lg hover:shadow-xl"
          >
            Mulai Menggunakan Nupi.id
          </button>
          <p className="text-center text-sm text-gray-500 mt-3">
            Tidak ada biaya tersembunyi. 100% gratis untuk UMKM Indonesia.
          </p>
        </div>
      </div>
    </div>
  );
}

function FeatureItem({ icon, title, description }: { icon: React.ReactNode; title: string; description: string }) {
  return (
    <div className="flex items-start gap-3 p-3 rounded-lg hover:bg-gray-50 transition-colors">
      <div className="flex-shrink-0 mt-0.5">
        {icon}
      </div>
      <div className="flex-1">
        <h4 className="font-medium text-gray-900 text-sm">{title}</h4>
        <p className="text-gray-600 text-sm">{description}</p>
      </div>
    </div>
  );
}
