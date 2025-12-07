import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Card } from '../ui/card';
import { Alert, AlertDescription } from '../ui/alert';
import { 
  Package, 
  Shield, 
  TrendingUp, 
  Boxes, 
  CheckCircle2, 
  AlertCircle,
  Eye,
  EyeOff
} from 'lucide-react';
import { supabase } from '../../utils/supabase';
import { toast } from 'react-toastify';

interface DistributorLoginPageProps {
  onLoginSuccess?: () => void;
}

export function DistributorLoginPage({ onLoginSuccess }: DistributorLoginPageProps) {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      console.log('[DISTRIBUTOR LOGIN] 🔐 Attempting login for:', email);
      
      // Step 1: Authenticate with Supabase Auth
      const { data: authData, error: signInError } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (signInError) {
        console.error('[DISTRIBUTOR LOGIN] ❌ Auth error:', signInError);
        
        // Better error messages
        if (signInError.message.includes('Invalid login credentials')) {
          throw new Error('Email atau password salah');
        } else if (signInError.message.includes('Email not confirmed')) {
          throw new Error('Email belum diverifikasi. Cek inbox Anda.');
        } else {
          throw new Error(signInError.message);
        }
      }

      if (!authData.user) {
        throw new Error('Login gagal. Silakan coba lagi.');
      }

      console.log('[DISTRIBUTOR LOGIN] ✅ Auth success:', authData.user.email);

      // Step 2: Validate user is a distributor using SQL function
      const { data: validation, error: validationError } = await supabase
        .rpc('validate_distributor_login', { user_email: email });

      if (validationError) {
        console.error('[DISTRIBUTOR LOGIN] ❌ Validation error:', validationError);
        // Sign out if validation fails
        await supabase.auth.signOut();
        throw new Error('Gagal memvalidasi akun distributor');
      }

      console.log('[DISTRIBUTOR LOGIN] 📋 Validation result:', validation);

      // Check if validation result is array (from RPC) or single object
      const validationResult = Array.isArray(validation) ? validation[0] : validation;

      if (!validationResult || !validationResult.is_valid) {
        console.error('[DISTRIBUTOR LOGIN] ❌ Not a distributor account');
        // Sign out if not distributor
        await supabase.auth.signOut();
        const errorMsg = validationResult?.error_message || 'Akun ini bukan akun distributor. Silakan login di portal UMKM.';
        throw new Error(errorMsg);
      }

      console.log('[DISTRIBUTOR LOGIN] ✅ Distributor validated:', {
        name: validationResult.name,
        company: validationResult.company_name,
        verified: validationResult.verified
      });

      // Step 3: Success - call parent callback
      toast.success(`Selamat datang, ${validationResult.company_name || validationResult.name}!`);
      
      if (!validationResult.verified) {
        toast.warning('Akun Anda belum diverifikasi. Beberapa fitur mungkin terbatas.');
      }
      
      if (onLoginSuccess) {
        onLoginSuccess();
      }
      
    } catch (err: any) {
      console.error('[DISTRIBUTOR LOGIN] ❌ Login failed:', err);
      setError(err.message || 'Login gagal. Silakan coba lagi.');
      toast.error(err.message || 'Login gagal');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50 flex items-center justify-center p-4">
      <div className="w-full max-w-6xl grid lg:grid-cols-2 gap-8">
        {/* Left Side - Branding & Features */}
        <div className="hidden lg:flex flex-col justify-center space-y-8 p-8">
          <div>
            <div className="flex items-center gap-3 mb-4">
              <div className="w-12 h-12 bg-gradient-to-br from-blue-600 to-purple-600 rounded-xl flex items-center justify-center">
                <Package className="w-7 h-7 text-white" />
              </div>
              <div>
                <h1 className="text-3xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
                  Nupi.id
                </h1>
                <p className="text-sm text-gray-600">Distributor Platform</p>
              </div>
            </div>
            <h2 className="text-4xl font-bold text-gray-900 mb-3">
              Platform AI Terintegrasi untuk Distributor
            </h2>
            <p className="text-lg text-gray-600">
              Kelola rantai suplai UMKM dengan teknologi blockchain dan AI untuk transparansi dan efisiensi maksimal
            </p>
          </div>

          <div className="space-y-4">
            <div className="flex items-start gap-4 bg-white/80 backdrop-blur-sm p-4 rounded-xl shadow-sm border border-gray-100">
              <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center flex-shrink-0">
                <Boxes className="w-5 h-5 text-blue-600" />
              </div>
              <div>
                <h3 className="font-semibold text-gray-900 mb-1">Tracking Rantai Suplai</h3>
                <p className="text-sm text-gray-600">
                  Monitor setiap tahap pengiriman dengan QR code blockchain-verified
                </p>
              </div>
            </div>

            <div className="flex items-start gap-4 bg-white/80 backdrop-blur-sm p-4 rounded-xl shadow-sm border border-gray-100">
              <div className="w-10 h-10 bg-green-100 rounded-lg flex items-center justify-center flex-shrink-0">
                <CheckCircle2 className="w-5 h-5 text-green-600" />
              </div>
              <div>
                <h3 className="font-semibold text-gray-900 mb-1">Verifikasi UMKM</h3>
                <p className="text-sm text-gray-600">
                  Sistem AI verifikasi otomatis untuk evaluasi kredibilitas supplier
                </p>
              </div>
            </div>

            <div className="flex items-start gap-4 bg-white/80 backdrop-blur-sm p-4 rounded-xl shadow-sm border border-gray-100">
              <div className="w-10 h-10 bg-purple-100 rounded-lg flex items-center justify-center flex-shrink-0">
                <Shield className="w-5 h-5 text-purple-600" />
              </div>
              <div>
                <h3 className="font-semibold text-gray-900 mb-1">Audit Blockchain</h3>
                <p className="text-sm text-gray-600">
                  Ledger transparan dan immutable untuk semua transaksi suplai
                </p>
              </div>
            </div>

            <div className="flex items-start gap-4 bg-white/80 backdrop-blur-sm p-4 rounded-xl shadow-sm border border-gray-100">
              <div className="w-10 h-10 bg-orange-100 rounded-lg flex items-center justify-center flex-shrink-0">
                <TrendingUp className="w-5 h-5 text-orange-600" />
              </div>
              <div>
                <h3 className="font-semibold text-gray-900 mb-1">Prediksi AI Demand</h3>
                <p className="text-sm text-gray-600">
                  Forecasting permintaan dengan machine learning untuk optimasi stok
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Right Side - Login Form */}
        <div className="flex items-center justify-center p-8 lg:p-12">
          <Card className="w-full max-w-md p-8 shadow-xl border-0 bg-white/95 backdrop-blur-sm">
            <div className="mb-8">
              <h2 className="text-2xl font-bold text-gray-900 mb-2">
                Masuk sebagai Distributor
              </h2>
              <p className="text-gray-600">
                Kelola suplai dan monitoring UMKM partner Anda
              </p>
            </div>

            {error && (
              <Alert className="mb-6 border-red-200 bg-red-50">
                <AlertCircle className="h-4 w-4 text-red-600" />
                <AlertDescription className="text-red-800">
                  {error}
                </AlertDescription>
              </Alert>
            )}

            <form onSubmit={handleLogin} className="space-y-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Email Distributor
                </label>
                <Input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="distributor@example.com"
                  required
                  className="h-12"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Kata Sandi
                </label>
                <div className="relative">
                  <Input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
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

              <div className="flex items-center justify-between">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" className="rounded border-gray-300" />
                  <span className="text-sm text-gray-600">Ingat saya</span>
                </label>
                <button
                  type="button"
                  onClick={() => navigate('/distributor/forgot-password')}
                  className="text-sm text-blue-600 hover:text-blue-700"
                >
                  Lupa password?
                </button>
              </div>

              <Button
                type="submit"
                disabled={loading}
                className="w-full h-12 bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white"
              >
                {loading ? 'Memproses...' : 'Masuk ke Dashboard'}
              </Button>
            </form>

            <div className="mt-8 pt-6 border-t border-gray-200 space-y-4">
              <button
                onClick={() => navigate('/login')}
                className="w-full text-center text-sm text-gray-600 hover:text-gray-900"
              >
                Masuk sebagai <span className="font-semibold text-blue-600">UMKM</span>
              </button>
              
              <button
                onClick={() => navigate('/distributor/register')}
                className="w-full text-center text-sm text-gray-600 hover:text-gray-900"
              >
                Belum punya akun? <span className="font-semibold text-purple-600">Daftar Distributor</span>
              </button>
            </div>

            <div className="mt-6 text-center">
              <p className="text-xs text-gray-500">
                Dengan masuk, Anda menyetujui{' '}
                <a href="#" className="text-blue-600 hover:underline">
                  Syarat dan Ketentuan
                </a>
                {' '}serta{' '}
                <a href="#" className="text-blue-600 hover:underline">
                  Kebijakan Privasi
                </a>
              </p>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}