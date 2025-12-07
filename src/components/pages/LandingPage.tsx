import { ArrowRight, CheckCircle, TrendingUp, Package, FileText, MessageCircle, BarChart3, Sparkles, Users, Target, Clock, Award, ShoppingCart, LineChart, Shield, Bot, Camera, Upload, Bell, Zap } from 'lucide-react';
import logoImage from 'figma:asset/13aa9302a9ffa2be877e654c508cf51a52549164.png';
import { useState, useEffect, useRef } from 'react';

interface LandingPageProps {
  onLogin: () => void;
  onRegister: () => void;
}

// Custom hook for counter animation
function useCounterAnimation(end: number, duration: number = 2000, shouldStart: boolean = false) {
  const [count, setCount] = useState(0);

  useEffect(() => {
    if (!shouldStart) return;

    let startTime: number | null = null;
    let animationFrame: number;

    const animate = (currentTime: number) => {
      if (!startTime) startTime = currentTime;
      const progress = Math.min((currentTime - startTime) / duration, 1);
      
      // Easing function for smooth animation
      const easeOutQuart = 1 - Math.pow(1 - progress, 4);
      setCount(Math.floor(easeOutQuart * end));

      if (progress < 1) {
        animationFrame = requestAnimationFrame(animate);
      }
    };

    animationFrame = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(animationFrame);
  }, [end, duration, shouldStart]);

  return count;
}

// Counter component with intersection observer
function AnimatedStat({ value, label }: { value: string; label: string }) {
  const [isVisible, setIsVisible] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true);
        }
      },
      { threshold: 0.3 }
    );

    if (ref.current) {
      observer.observe(ref.current);
    }

    return () => {
      if (ref.current) {
        observer.unobserve(ref.current);
      }
    };
  }, []);

  // Parse the value to extract number
  let displayValue = value;
  let animatedNumber = 0;

  if (value === '1000+') {
    animatedNumber = useCounterAnimation(1000, 2000, isVisible);
    displayValue = isVisible ? `${animatedNumber}+` : '0+';
  } else if (value === '95%') {
    animatedNumber = useCounterAnimation(95, 2000, isVisible);
    displayValue = isVisible ? `${animatedNumber}%` : '0%';
  } else if (value === '10 Jam') {
    animatedNumber = useCounterAnimation(10, 2000, isVisible);
    displayValue = isVisible ? `${animatedNumber} Jam` : '0 Jam';
  }

  return (
    <div ref={ref} className="bg-white rounded-2xl p-6 border border-gray-200 shadow-sm">
      <div className="text-4xl bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent mb-2" style={{ fontWeight: 700 }}>
        {displayValue}
      </div>
      <div className="text-sm text-gray-600" style={{ fontWeight: 500 }}>
        {label}
      </div>
    </div>
  );
}

export function LandingPage({ onLogin, onRegister }: LandingPageProps) {
  const stats = [
    { value: '1000+', label: 'UMKM Terdaftar' },
    { value: '95%', label: 'Akurasi Prediksi' },
    { value: '10 Jam', label: 'Waktu Dihemat/Minggu' },
  ];

  const modules = [
    {
      icon: BarChart3,
      title: 'Dashboard Cerdas',
      features: [
        'Ringkasan keuangan real-time',
        'Insight AI otomatis',
        'Notifikasi penting',
        'Highlight performa bisnis'
      ],
      gradient: 'from-blue-500 to-indigo-600'
    },
    {
      icon: TrendingUp,
      title: 'Manajemen Keuangan',
      features: [
        'Input pemasukan & pengeluaran',
        'Upload Excel transaksi',
        'Grafik pendapatan & pengeluaran',
        'Analisis laba/rugi otomatis',
        'Prediksi cashflow'
      ],
      gradient: 'from-emerald-500 to-green-600'
    },
    {
      icon: Package,
      title: 'Inventory Management',
      features: [
        'Tambah & update barang',
        'Scan foto/Excel/nota',
        'Tracking barang masuk/keluar',
        'Alert stok menipis',
        'Auto-kategori AI'
      ],
      gradient: 'from-orange-500 to-red-600'
    },
    {
      icon: LineChart,
      title: 'Trend & Forecasting AI',
      features: [
        'Prediksi tren penjualan 30 hari',
        'Insight kategori naik/turun',
        'Forecast per produk',
        'Rekomendasi strategi bisnis'
      ],
      gradient: 'from-purple-500 to-pink-600'
    },
    {
      icon: Sparkles,
      title: 'Social Media AI',
      features: [
        'Analisis performa artis endorsement',
        'Analisis feed sosial media',
        'Caption generator (foto/video)',
        'Jadwal upload optimal'
      ],
      gradient: 'from-pink-500 to-rose-600'
    },
    {
      icon: Shield,
      title: 'Legal & Compliance',
      features: [
        'Cek status legalitas',
        'Rekomendasi izin (NIB, PIRT, Halal, BPOM)',
        'Pantauan progress',
        'Template dokumen'
      ],
      gradient: 'from-cyan-500 to-blue-600'
    },
    {
      icon: Bot,
      title: 'AI Assistant',
      features: [
        'Tanya apa saja',
        'Penjelasan data real-time',
        'Saran bisnis personal',
        'Panduan operasional'
      ],
      gradient: 'from-violet-500 to-purple-600'
    }
  ];

  const benefits = [
    { icon: Clock, text: 'Hemat waktu 10 jam/minggu' },
    { icon: Target, text: 'Prediksi akurat 95%' },
    { icon: Zap, text: 'Insight AI real-time' },
    { icon: FileText, text: 'Template legalitas gratis' },
    { icon: Upload, text: 'Export laporan otomatis' },
    { icon: CheckCircle, text: '100% gratis untuk UMKM' },
  ];

  const insights = [
    { label: 'Pemasukan Bulan Ini', value: '+25%', color: 'text-emerald-600 bg-emerald-50' },
    { label: 'Stok Terkelola', value: '98%', color: 'text-blue-600 bg-blue-50' },
    { label: 'Izin Lengkap', value: '4/4', color: 'text-purple-600 bg-purple-50' },
  ];

  const testimonials = [
    {
      name: 'Ibu Siti',
      business: 'Kue & Roti',
      quote: 'Inventory auto-predict sangat membantu, saya tidak pernah kehabisan stok lagi.'
    },
    {
      name: 'Pak Budi',
      business: 'Warung Makan',
      quote: 'Keuntungan naik 30% setelah pakai AI forecasting. Game changer untuk bisnis saya.'
    },
    {
      name: 'Mba Rina',
      business: 'Skincare',
      quote: 'Legalitas selesai dalam 2 minggu dengan panduan lengkap dari platform ini.'
    }
  ];

  return (
    <div className="min-h-screen bg-white">
      {/* Navigation */}
      <nav className="border-b border-gray-200 bg-white/80 backdrop-blur-lg fixed w-full top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 flex items-center justify-center flex-shrink-0">
                <img 
                  src={logoImage} 
                  alt="Nupi.id Logo" 
                  className="w-10 h-10 object-contain"
                />
              </div>
              <span className="text-gray-900" style={{ fontWeight: 600 }}>Nupi.id</span>
            </div>
            <div className="flex items-center gap-4">
              <button
                onClick={onLogin}
                className="px-6 py-2 text-gray-700 hover:text-gray-900 transition-colors"
                style={{ fontWeight: 500 }}
              >
                Masuk
              </button>
              <button
                onClick={onRegister}
                className="px-6 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-xl hover:shadow-lg transition-all"
                style={{ fontWeight: 600 }}
              >
                Daftar Gratis
              </button>
            </div>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="pt-32 pb-20 px-6 lg:px-8 bg-gradient-to-b from-gray-50 to-white">
        <div className="max-w-7xl mx-auto">
          <div className="text-center max-w-4xl mx-auto">
            <div className="inline-flex items-center gap-2 px-4 py-2 bg-blue-50 border border-blue-200 rounded-full mb-8">
              <Sparkles className="w-4 h-4 text-blue-600" />
              <span className="text-sm text-blue-700" style={{ fontWeight: 500 }}>Platform AI Terlengkap untuk UMKM</span>
            </div>
            
            <h1 className="text-5xl lg:text-6xl text-gray-900 mb-6 leading-tight">
              Advanced AI Technology<br />
              <span className="bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent">
                for UMKM Indonesia
              </span>
            </h1>
            
            <p className="text-xl text-gray-600 mb-10 leading-relaxed">
              Platform AI lengkap untuk mengelola keuangan, inventory, legalitas,<br />
              dan strategi penjualan bisnis Anda.
            </p>

            <div className="flex items-center justify-center gap-4 mb-16">
              <button
                onClick={onRegister}
                className="px-8 py-4 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-xl hover:shadow-xl transition-all flex items-center gap-2"
                style={{ fontWeight: 600 }}
              >
                Mulai Gratis Sekarang
                <ArrowRight className="w-5 h-5" />
              </button>
              <button
                onClick={onLogin}
                className="px-8 py-4 bg-white border-2 border-gray-200 text-gray-700 rounded-xl hover:border-gray-300 transition-all"
                style={{ fontWeight: 600 }}
              >
                Masuk
              </button>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              {stats.map((stat, index) => (
                <AnimatedStat key={index} value={stat.value} label={stat.label} />
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Modules Section */}
      <section className="py-20 px-6 lg:px-8 bg-white">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-4xl text-gray-900 mb-4">Modul AI Lengkap</h2>
            <p className="text-xl text-gray-600">
              7 modul powerful untuk mengelola semua aspek bisnis Anda
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {modules.map((module, index) => (
              <div
                key={index}
                className="bg-white rounded-2xl p-8 border border-gray-200 hover:border-gray-300 hover:shadow-xl transition-all group"
              >
                <div className={`w-14 h-14 bg-gradient-to-br ${module.gradient} rounded-2xl flex items-center justify-center mb-6 group-hover:scale-110 transition-transform`}>
                  <module.icon className="w-7 h-7 text-white" />
                </div>
                
                <h3 className="text-xl text-gray-900 mb-4" style={{ fontWeight: 600 }}>
                  {module.title}
                </h3>
                
                <ul className="space-y-3">
                  {module.features.map((feature, idx) => (
                    <li key={idx} className="flex items-start gap-3">
                      <CheckCircle className="w-5 h-5 text-emerald-500 flex-shrink-0 mt-0.5" />
                      <span className="text-gray-600 text-sm leading-relaxed">{feature}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Benefits Section */}
      <section className="py-20 px-6 lg:px-8 bg-gradient-to-b from-gray-50 to-white">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-4xl text-gray-900 mb-4">Kenapa Memilih Nupi.id</h2>
            <p className="text-xl text-gray-600">
              Platform yang dirancang khusus untuk kebutuhan UMKM Indonesia
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-12">
            {benefits.map((benefit, index) => (
              <div
                key={index}
                className="bg-white rounded-2xl p-6 border border-gray-200 flex items-center gap-4 hover:shadow-lg transition-all"
              >
                <div className="w-12 h-12 bg-blue-50 rounded-xl flex items-center justify-center flex-shrink-0">
                  <benefit.icon className="w-6 h-6 text-blue-600" />
                </div>
                <span className="text-gray-700" style={{ fontWeight: 500 }}>
                  {benefit.text}
                </span>
              </div>
            ))}
          </div>

          <div className="text-center">
            <button
              onClick={onRegister}
              className="px-8 py-4 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-xl hover:shadow-xl transition-all inline-flex items-center gap-2"
              style={{ fontWeight: 600 }}
            >
              Coba Gratis Sekarang
              <ArrowRight className="w-5 h-5" />
            </button>
          </div>
        </div>
      </section>

      {/* AI Insights Section */}
      <section className="py-20 px-6 lg:px-8 bg-white">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-4xl text-gray-900 mb-4">AI-Powered Insights</h2>
            <p className="text-xl text-gray-600">
              Dapatkan insight bisnis yang actionable setiap hari
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {insights.map((insight, index) => (
              <div
                key={index}
                className="bg-white rounded-2xl p-8 border-2 border-gray-200 text-center hover:shadow-xl transition-all"
              >
                <div className="text-sm text-gray-600 mb-3" style={{ fontWeight: 500 }}>
                  {insight.label}
                </div>
                <div className={`text-5xl mb-2 inline-flex px-6 py-3 rounded-2xl ${insight.color}`} style={{ fontWeight: 700 }}>
                  {insight.value}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Testimonials Section */}
      <section className="py-20 px-6 lg:px-8 bg-gradient-to-b from-gray-50 to-white">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-4xl text-gray-900 mb-4">Dipercaya UMKM di Indonesia</h2>
            <p className="text-xl text-gray-600">
              Ribuan UMKM telah berkembang bersama kami
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {testimonials.map((testimonial, index) => (
              <div
                key={index}
                className="bg-white rounded-2xl p-8 border border-gray-200 hover:shadow-xl transition-all"
              >
                <div className="flex items-center gap-1 mb-4">
                  {[...Array(5)].map((_, i) => (
                    <Award key={i} className="w-5 h-5 text-yellow-400 fill-yellow-400" />
                  ))}
                </div>
                
                <p className="text-gray-600 mb-6 leading-relaxed">
                  "{testimonial.quote}"
                </p>
                
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-full flex items-center justify-center">
                    <Users className="w-6 h-6 text-white" />
                  </div>
                  <div>
                    <div className="text-gray-900" style={{ fontWeight: 600 }}>
                      {testimonial.name}
                    </div>
                    <div className="text-sm text-gray-500">
                      {testimonial.business}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Final CTA Section */}
      <section className="py-20 px-6 lg:px-8 bg-gradient-to-br from-blue-600 to-indigo-700">
        <div className="max-w-4xl mx-auto text-center">
          <h2 className="text-4xl lg:text-5xl text-white mb-6">
            Siap scale bisnis Anda dengan AI?
          </h2>
          <p className="text-xl text-blue-100 mb-10">
            Gratis untuk UMKM. Tanpa kartu kredit.
          </p>
          
          <button
            onClick={onRegister}
            className="px-8 py-4 bg-white text-blue-600 rounded-xl hover:shadow-2xl transition-all inline-flex items-center gap-2"
            style={{ fontWeight: 600 }}
          >
            Daftar Gratis Sekarang
            <ArrowRight className="w-5 h-5" />
          </button>

          <div className="mt-8 flex items-center justify-center gap-8 text-blue-100 text-sm">
            <div className="flex items-center gap-2">
              <CheckCircle className="w-5 h-5" />
              <span>Gratis selamanya</span>
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle className="w-5 h-5" />
              <span>Tanpa kartu kredit</span>
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle className="w-5 h-5" />
              <span>Setup 5 menit</span>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-gray-900 text-white py-12 px-6 lg:px-8">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-col md:flex-row items-center justify-between gap-6">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 flex items-center justify-center flex-shrink-0">
                <img 
                  src={logoImage} 
                  alt="Nupi.id Logo" 
                  className="w-10 h-10 object-contain"
                />
              </div>
              <div>
                <div className="text-white" style={{ fontWeight: 600 }}>
                  Nupi.id
                </div>
                <div className="text-sm text-gray-400">
                  Platform AI untuk UMKM Indonesia
                </div>
              </div>
            </div>
            
            <div className="text-sm text-gray-400">
              © 2025 Nupi.id. All rights reserved.
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}