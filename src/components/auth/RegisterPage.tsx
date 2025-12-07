import { useState } from 'react';
import { Mail, Lock, User, Building, ArrowLeft, Shield, CheckCircle } from 'lucide-react';
import { supabase } from '../../utils/supabase';

interface RegisterPageProps {
  onBack: () => void;
  onLogin: () => void;
}

export function RegisterPage({ onBack, onLogin }: RegisterPageProps) {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
    businessName: '',
    businessType: '',
    userRole: 'umkm', // DEFAULT: UMKM
  });
  const [isLoading, setIsLoading] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // Validate passwords match
    if (formData.password !== formData.confirmPassword) {
      alert('Password tidak cocok!');
      return;
    }

    // Validate password length
    if (formData.password.length < 6) {
      alert('Password minimal 6 karakter!');
      return;
    }

    setIsLoading(true);
    
    try {
      // Determine final business_type based on user_role
      const finalBusinessType = formData.userRole === 'distributor' 
        ? 'distributor' 
        : (formData.businessType || 'umkm');

      console.log('[REGISTER] Starting registration:', {
        email: formData.email,
        user_role: formData.userRole,
        business_type: finalBusinessType
      });

      // Sign up with auto-confirmed email
      const { data, error } = await supabase.auth.signUp({
        email: formData.email,
        password: formData.password,
        options: {
          data: {
            name: formData.name,
            business_name: formData.businessName,
            business_type: finalBusinessType,
            user_role: formData.userRole, // CRITICAL: Trigger checks this first!
            phone: '',
          },
        }
      });

      if (error) {
        console.error('[REGISTER] Registration error:', error);
        if (error.message.includes('already registered')) {
          alert('Email sudah terdaftar. Silakan login atau gunakan email lain.');
        } else {
          alert(error.message || 'Gagal mendaftar. Silakan coba lagi.');
        }
        return;
      }

      if (data.user) {
        console.log('[REGISTER] User created:', data.user.id);
        
        // Wait for trigger to complete profile creation
        await new Promise(resolve => setTimeout(resolve, 1500));
        
        // If Distributor, create distributor_info
        if (formData.userRole === 'distributor') {
          console.log('[REGISTER] Creating distributor_info...');
          const { error: distInfoError } = await supabase
            .from('distributor_info')
            .insert({
              user_id: data.user.id,
              warehouse_city: 'Jakarta',
              warehouse_address: '',
              is_verified: false,
              is_active: true,
              is_accepting_orders: true,
              average_rating: 0,
              total_reviews: 0,
              on_time_delivery_rate_percent: 0,
              fulfillment_rate_percent: 0,
              active_umkm_partnerships: 0,
              minimum_order_value_idr: 100000,
              delivery_coverage_radius_km: 50
            });

          if (distInfoError) {
            console.error('[REGISTER] distributor_info error:', distInfoError);
            // Continue anyway, this can be created later
          }
        }
        
        // AUTO-LOGIN: Sign in immediately
        const { data: signInData, error: signInError } = await supabase.auth.signInWithPassword({
          email: formData.email,
          password: formData.password,
        });

        if (signInError) {
          console.error('[REGISTER] Auto-login error:', signInError);
          alert('Pendaftaran berhasil! Silakan login.');
          onLogin();
          return;
        }

        if (signInData.user) {
          console.log('[REGISTER] Auto-login successful:', signInData.user.id);
          
          // Get profile to verify business_type
          const { data: profile } = await supabase
            .from('profiles')
            .select('business_type')
            .eq('id', signInData.user.id)
            .single();

          console.log('[REGISTER] Profile business_type:', profile?.business_type);

          // Verify business_type matches expected role
          if (profile?.business_type !== finalBusinessType) {
            console.error('[REGISTER] Business type mismatch!', {
              expected: finalBusinessType,
              actual: profile?.business_type
            });
            alert('Terjadi kesalahan sistem. Silakan hubungi support.');
            await supabase.auth.signOut();
            return;
          }

          // Show success message
          setShowSuccess(true);
          
          // Wait for animation
          await new Promise(resolve => setTimeout(resolve, 500));
          
          // Redirect based on role after 1 second
          setTimeout(() => {
            if (profile?.business_type === 'distributor') {
              console.log('[REGISTER] Redirecting to distributor dashboard...');
              window.location.href = '/distributor/dashboard';
            } else {
              console.log('[REGISTER] Redirecting to UMKM dashboard...');
              window.location.href = '/dashboard';
            }
          }, 1000);
        }
      }
    } catch (error: any) {
      console.error('[REGISTER] Registration error:', error);
      alert('Terjadi kesalahan. Silakan coba lagi.');
    } finally {
      setIsLoading(false);
    }
  };

  const businessTypes = [
    'Warung',
    'Toko',
    'Makanan & Minuman',
    'Fashion & Pakaian',
    'Kosmetik & Kecantikan',
    'Retail',
    'Jasa',
    'Lainnya',
  ];

  if (showSuccess) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 flex items-center justify-center p-6">
        <div className="w-full max-w-md">
          <div className="bg-white rounded-2xl shadow-xl border border-gray-200 p-8">
            {/* Success Icon */}
            <div className="flex justify-center mb-6">
              <div className="w-20 h-20 bg-emerald-100 rounded-full flex items-center justify-center animate-scale-in">
                <CheckCircle className="w-10 h-10 text-emerald-600" />
              </div>
            </div>

            {/* Success Message */}
            <h1 className="text-center text-gray-900 mb-3" style={{ fontSize: '1.75rem', fontWeight: 600 }}>
              Pendaftaran Berhasil!
            </h1>
            
            <p className="text-center text-gray-600 mb-6">
              Akun Anda telah dibuat. Mengalihkan ke dashboard...
            </p>

            {/* Loading indicator */}
            <div className="flex justify-center mb-6">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
            </div>

            <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 text-center">
              <p className="text-blue-900 text-sm">
                ⏳ Mohon tunggu sebentar...
              </p>
            </div>
          </div>
        </div>

        <style>{`
          @keyframes scale-in {
            0% {
              transform: scale(0);
            }
            50% {
              transform: scale(1.1);
            }
            100% {
              transform: scale(1);
            }
          }

          .animate-scale-in {
            animation: scale-in 0.5s ease-out;
          }
        `}</style>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 flex items-center justify-center p-6">
      {/* Back Button */}
      <button
        onClick={onBack}
        className="absolute top-6 left-6 flex items-center gap-2 text-gray-600 hover:text-gray-900 transition-colors group"
      >
        <ArrowLeft className="w-5 h-5 group-hover:-translate-x-1 transition-transform" />
        <span style={{ fontWeight: 500 }}>Kembali</span>
      </button>

      {/* Register Card */}
      <div className="w-full max-w-md">
        <div className="bg-white rounded-2xl shadow-xl border border-gray-200 p-8">
          {/* Logo */}
          <div className="text-center mb-8">
            <div className="inline-flex items-center justify-center w-14 h-14 bg-gradient-to-br from-blue-600 to-indigo-600 rounded-2xl mb-4 shadow-lg shadow-blue-500/30">
              <Shield className="w-7 h-7 text-white" />
            </div>
            <h1 className="text-gray-900 mb-2" style={{ fontSize: '1.75rem', fontWeight: 600, lineHeight: '2.125rem' }}>
              Daftar Sekarang
            </h1>
            <p className="text-gray-600 text-sm">Buat akun gratis dan mulai kelola bisnis Anda</p>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Name */}
            <div>
              <label className="block text-gray-700 text-sm mb-2" style={{ fontWeight: 500 }}>Nama Lengkap</label>
              <div className="relative">
                <User className="absolute left-4 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="Nama Anda"
                  className="w-full pl-12 pr-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white text-gray-900 placeholder-gray-400"
                  required
                />
              </div>
            </div>

            {/* Email */}
            <div>
              <label className="block text-gray-700 text-sm mb-2" style={{ fontWeight: 500 }}>Email</label>
              <div className="relative">
                <Mail className="absolute left-4 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
                <input
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  placeholder="nama@email.com"
                  className="w-full pl-12 pr-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white text-gray-900 placeholder-gray-400"
                  required
                />
              </div>
            </div>

            {/* Password */}
            <div>
              <label className="block text-gray-700 text-sm mb-2" style={{ fontWeight: 500 }}>Password</label>
              <div className="relative">
                <Lock className="absolute left-4 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
                <input
                  type="password"
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  placeholder="Min. 6 karakter"
                  className="w-full pl-12 pr-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white text-gray-900 placeholder-gray-400"
                  required
                  minLength={6}
                />
              </div>
            </div>

            {/* Confirm Password */}
            <div>
              <label className="block text-gray-700 text-sm mb-2" style={{ fontWeight: 500 }}>Konfirmasi Password</label>
              <div className="relative">
                <Lock className="absolute left-4 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
                <input
                  type="password"
                  value={formData.confirmPassword}
                  onChange={(e) => setFormData({ ...formData, confirmPassword: e.target.value })}
                  placeholder="Ketik ulang password"
                  className="w-full pl-12 pr-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white text-gray-900 placeholder-gray-400"
                  required
                  minLength={6}
                />
              </div>
            </div>

            {/* Business Name */}
            <div>
              <label className="block text-gray-700 text-sm mb-2" style={{ fontWeight: 500 }}>Nama Usaha</label>
              <div className="relative">
                <Building className="absolute left-4 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
                <input
                  type="text"
                  value={formData.businessName}
                  onChange={(e) => setFormData({ ...formData, businessName: e.target.value })}
                  placeholder="Nama usaha Anda"
                  className="w-full pl-12 pr-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white text-gray-900 placeholder-gray-400"
                  required
                />
              </div>
            </div>

            {/* Role Selection */}
            <div>
              <label className="block text-gray-700 text-sm mb-2" style={{ fontWeight: 500 }}>
                Daftar Sebagai <span className="text-red-500">*</span>
              </label>
              <div className="grid grid-cols-2 gap-3">
                {/* UMKM Option */}
                <button
                  type="button"
                  onClick={() => setFormData({ ...formData, userRole: 'umkm' })}
                  className={`p-4 border-2 rounded-xl transition-all text-left ${
                    formData.userRole === 'umkm'
                      ? 'border-blue-500 bg-blue-50'
                      : 'border-gray-200 bg-white hover:border-gray-300'
                  }`}
                >
                  <div className="flex items-center gap-2 mb-2">
                    <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${
                      formData.userRole === 'umkm'
                        ? 'border-blue-500 bg-blue-500'
                        : 'border-gray-300'
                    }`}>
                      {formData.userRole === 'umkm' && (
                        <div className="w-2 h-2 bg-white rounded-full" />
                      )}
                    </div>
                    <span className={`text-sm ${
                      formData.userRole === 'umkm' ? 'text-blue-900' : 'text-gray-700'
                    }`} style={{ fontWeight: 600 }}>
                      UMKM
                    </span>
                  </div>
                  <p className="text-xs text-gray-600">
                    Pemilik usaha kecil & menengah
                  </p>
                </button>

                {/* Distributor Option */}
                <button
                  type="button"
                  onClick={() => setFormData({ ...formData, userRole: 'distributor' })}
                  className={`p-4 border-2 rounded-xl transition-all text-left ${
                    formData.userRole === 'distributor'
                      ? 'border-purple-500 bg-purple-50'
                      : 'border-gray-200 bg-white hover:border-gray-300'
                  }`}
                >
                  <div className="flex items-center gap-2 mb-2">
                    <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${
                      formData.userRole === 'distributor'
                        ? 'border-purple-500 bg-purple-500'
                        : 'border-gray-300'
                    }`}>
                      {formData.userRole === 'distributor' && (
                        <div className="w-2 h-2 bg-white rounded-full" />
                      )}
                    </div>
                    <span className={`text-sm ${
                      formData.userRole === 'distributor' ? 'text-purple-900' : 'text-gray-700'
                    }`} style={{ fontWeight: 600 }}>
                      Distributor
                    </span>
                  </div>
                  <p className="text-xs text-gray-600">
                    Supplier & penyalur barang
                  </p>
                </button>
              </div>
            </div>

            {/* Business Type - Only show for UMKM */}
            {formData.userRole === 'umkm' && (
              <div>
                <label className="block text-gray-700 text-sm mb-2" style={{ fontWeight: 500 }}>Jenis Usaha</label>
                <select
                  value={formData.businessType}
                  onChange={(e) => setFormData({ ...formData, businessType: e.target.value })}
                  className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white text-gray-900"
                  required
                >
                  <option value="">Pilih jenis usaha</option>
                  {businessTypes.map((type) => (
                    <option key={type} value={type}>
                      {type}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Submit Button */}
            <button
              type="submit"
              disabled={isLoading}
              className="w-full bg-blue-600 text-white py-3 rounded-xl hover:bg-blue-700 transition-all shadow-soft hover:shadow-card disabled:opacity-50 disabled:cursor-not-allowed"
              style={{ fontWeight: 500 }}
            >
              {isLoading ? 'Memproses...' : 'Daftar Sekarang'}
            </button>
          </form>

          {/* Divider */}
          <div className="relative my-6">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-gray-200" />
            </div>
            <div className="relative flex justify-center text-sm">
              <span className="px-4 bg-white text-gray-500">atau</span>
            </div>
          </div>

          {/* Login Link */}
          <div className="text-center">
            <p className="text-gray-600">
              Sudah punya akun?{' '}
              <button
                onClick={onLogin}
                className="text-blue-600 hover:text-blue-700 transition-colors"
                style={{ fontWeight: 500 }}
              >
                Masuk di sini
              </button>
            </p>
          </div>
        </div>

        {/* Benefits */}
        <div className="mt-6 space-y-3 bg-white rounded-xl border border-gray-200 p-6 shadow-soft">
          <p className="text-gray-900 text-sm mb-3" style={{ fontWeight: 600 }}>Keuntungan mendaftar:</p>
          <div className="flex items-center gap-3 text-gray-700 text-sm">
            <div className="w-5 h-5 bg-emerald-100 rounded-full flex items-center justify-center flex-shrink-0">
              <span className="text-emerald-600 text-xs">✓</span>
            </div>
            <span>Langsung akses semua fitur</span>
          </div>
          <div className="flex items-center gap-3 text-gray-700 text-sm">
            <div className="w-5 h-5 bg-emerald-100 rounded-full flex items-center justify-center flex-shrink-0">
              <span className="text-emerald-600 text-xs">✓</span>
            </div>
            <span>AI-powered business insights</span>
          </div>
          <div className="flex items-center gap-3 text-gray-700 text-sm">
            <div className="w-5 h-5 bg-emerald-100 rounded-full flex items-center justify-center flex-shrink-0">
              <span className="text-emerald-600 text-xs">✓</span>
            </div>
            <span>Gratis selamanya untuk UMKM</span>
          </div>
        </div>
      </div>
    </div>
  );
}