import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Card } from '../ui/card';
import { Alert, AlertDescription } from '../ui/alert';
import { Package, CheckCircle2, AlertCircle, Eye, EyeOff } from 'lucide-react';
import { supabase } from '../../utils/supabase';

interface DistributorRegisterPageProps {
  onRegisterSuccess?: () => void;
}

export function DistributorRegisterPage({ onRegisterSuccess }: DistributorRegisterPageProps) {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
    businessName: '',
    phone: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    // Validation
    if (formData.password !== formData.confirmPassword) {
      setError('Password tidak cocok');
      setIsLoading(false);
      return;
    }

    if (formData.password.length < 6) {
      setError('Password minimal 6 karakter');
      setIsLoading(false);
      return;
    }

    try {
      // Sign up with Supabase - Trigger will create profile automatically
      const { data, error: signUpError } = await supabase.auth.signUp({
        email: formData.email,
        password: formData.password,
        options: {
          data: {
            name: formData.name,
            business_name: formData.businessName,
            business_type: 'distributor',
            user_role: 'distributor', // CRITICAL: Trigger checks this first
            phone: formData.phone,
          },
        },
      });

      if (signUpError) {
        console.error('[DISTRIBUTOR REGISTER] Signup error:', signUpError);
        if (signUpError.message.includes('already registered')) {
          alert('Email sudah terdaftar. Silakan login atau gunakan email lain.');
        } else {
          alert(signUpError.message || 'Gagal mendaftar. Silakan coba lagi.');
        }
        return;
      }

      if (data.user) {
        console.log('[DISTRIBUTOR REGISTER] User created:', data.user.id);
        
        // Wait for trigger to complete profile creation
        await new Promise(resolve => setTimeout(resolve, 1500));

        // distributor_info is created by trigger, no need to insert manually
        console.log('[DISTRIBUTOR REGISTER] Profile and distributor_info created by triggers');

        // AUTO-LOGIN immediately
        const { data: signInData, error: signInError } = await supabase.auth.signInWithPassword({
          email: formData.email,
          password: formData.password,
        });

        if (signInError) {
          console.error('[DISTRIBUTOR REGISTER] Auto-login error:', signInError);
          alert('Pendaftaran berhasil! Silakan login.');
          window.location.href = '/distributor/login';
          return;
        }

        if (signInData.user) {
          console.log('[DISTRIBUTOR REGISTER] Auto-login successful');
          
          // Verify profile was created with correct business_type
          const { data: profile } = await supabase
            .from('profiles')
            .select('business_type, user_role')
            .eq('id', signInData.user.id)
            .single();

          console.log('[DISTRIBUTOR REGISTER] Profile:', profile);

          if (profile?.business_type !== 'distributor' && profile?.user_role !== 'distributor') {
            console.error('[DISTRIBUTOR REGISTER] Profile business_type mismatch!');
            alert('Terjadi kesalahan sistem. Silakan hubungi support.');
            await supabase.auth.signOut();
            return;
          }

          // Verify distributor_info was created
          const { data: distInfo, error: distInfoError } = await supabase
            .from('distributor_info')
            .select('*')
            .eq('user_id', signInData.user.id)
            .single();

          if (distInfoError || !distInfo) {
            console.error('[DISTRIBUTOR REGISTER] distributor_info not found, creating now...');
            // Create it manually if trigger failed
            const { error: insertError } = await supabase
              .from('distributor_info')
              .insert({
                user_id: signInData.user.id,
                company_name: formData.businessName,
                phone: formData.phone,
                verified: false
              });
            
            if (insertError) {
              console.error('[DISTRIBUTOR REGISTER] Failed to create distributor_info:', insertError);
            }
          }

          // Show success and redirect
          setShowSuccess(true);
          
          setTimeout(() => {
            console.log('[DISTRIBUTOR REGISTER] Redirecting to distributor dashboard...');
            if (onRegisterSuccess) {
              onRegisterSuccess();
            } else {
              window.location.href = '/distributor/dashboard';
            }
          }, 1500);
        }
      }
    } catch (error: any) {
      console.error('[DISTRIBUTOR REGISTER] Registration error:', error);
      alert('Terjadi kesalahan. Silakan coba lagi.');
    } finally {
      setIsLoading(false);
    }
  };

  if (showSuccess) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50 flex items-center justify-center p-4">
        <Card className="w-full max-w-md p-8 text-center">
          <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <CheckCircle2 className="w-8 h-8 text-green-600" />
          </div>
          <h2 className="text-2xl font-bold text-gray-900 mb-2">
            Pendaftaran Berhasil!
          </h2>
          <p className="text-gray-600 mb-4">
            Akun distributor Anda telah dibuat. Anda akan diarahkan ke halaman login...
          </p>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50 flex items-center justify-center p-4">
      <div className="w-full max-w-2xl">
        <div className="text-center mb-8">
          <div className="flex items-center justify-center gap-3 mb-4">
            <div className="w-12 h-12 bg-gradient-to-br from-blue-600 to-purple-600 rounded-xl flex items-center justify-center">
              <Package className="w-7 h-7 text-white" />
            </div>
            <h1 className="text-3xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
              Daftar Distributor
            </h1>
          </div>
          <p className="text-gray-600">
            Bergabung dengan jaringan distributor Nupi.id
          </p>
        </div>

        <Card className="p-8 shadow-xl border-0 bg-white/95 backdrop-blur-sm">
          {error && (
            <Alert className="mb-6 border-red-200 bg-red-50">
              <AlertCircle className="h-4 w-4 text-red-600" />
              <AlertDescription className="text-red-800">
                {error}
              </AlertDescription>
            </Alert>
          )}

          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Nama Lengkap *
                </label>
                <Input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="John Doe"
                  required
                  className="h-12"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Nama Perusahaan Distributor *
                </label>
                <Input
                  type="text"
                  value={formData.businessName}
                  onChange={(e) => setFormData({ ...formData, businessName: e.target.value })}
                  placeholder="PT Distributor Nusantara"
                  required
                  className="h-12"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Email *
                </label>
                <Input
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  placeholder="distributor@company.com"
                  required
                  className="h-12"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Nomor Telepon
                </label>
                <Input
                  type="tel"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  placeholder="08123456789"
                  className="h-12"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Password *
                </label>
                <div className="relative">
                  <Input
                    type={showPassword ? 'text' : 'password'}
                    value={formData.password}
                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                    placeholder="Minimal 6 karakter"
                    required
                    className="h-12 pr-12"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                  >
                    {showPassword ? (
                      <EyeOff className="w-5 h-5" />
                    ) : (
                      <Eye className="w-5 h-5" />
                    )}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Konfirmasi Password *
                </label>
                <Input
                  type={showPassword ? 'text' : 'password'}
                  value={formData.confirmPassword}
                  onChange={(e) => setFormData({ ...formData, confirmPassword: e.target.value })}
                  placeholder="Masukkan ulang password"
                  required
                  className="h-12"
                />
              </div>
            </div>

            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
              <p className="text-sm text-blue-800">
                Dengan mendaftar sebagai Distributor, Anda akan mendapatkan akses ke:
              </p>
              <ul className="mt-2 space-y-1 text-sm text-blue-700">
                <li>✓ Dashboard manajemen suplai AI-powered</li>
                <li>✓ Verifikasi UMKM otomatis</li>
                <li>✓ Blockchain ledger untuk transparansi</li>
                <li>✓ Invoice fraud detection</li>
                <li>✓ QR supply chain tracking</li>
                <li>✓ Prediksi permintaan dengan AI</li>
              </ul>
            </div>

            <Button
              type="submit"
              disabled={isLoading}
              className="w-full h-12 bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white"
            >
              {isLoading ? 'Mendaftar...' : 'Daftar Sebagai Distributor'}
            </Button>
          </form>

          <div className="mt-6 text-center">
            <button
              onClick={() => navigate('/distributor/login')}
              className="text-sm text-gray-600 hover:text-gray-900"
            >
              Sudah punya akun? <span className="font-semibold text-blue-600">Masuk di sini</span>
            </button>
          </div>
        </Card>
      </div>
    </div>
  );
}