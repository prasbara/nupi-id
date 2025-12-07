import { useState } from 'react';
import { User, Mail, Phone, Save, Shield, Cpu } from 'lucide-react';
import { toast } from 'sonner@2.0.3';
import { useAuth } from '../../contexts/AuthContext';
import { updateProfile } from '../../utils/supabase';
import { mockUpdateProfile } from '../../utils/mockAuth';
import { FEATURES } from '../../config/env';
import { AISettingsPage } from './AISettingsPage';

interface SettingsPageProps {
  user: {
    name: string;
    email: string;
    phone?: string;
    businessName: string;
    businessType: string;
  };
}

export function SettingsPage({ user }: SettingsPageProps) {
  const { user: authUser, refreshProfile } = useAuth();
  const [email, setEmail] = useState(user.email || '');
  const [phone, setPhone] = useState(user.phone || '');
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState<'profile' | 'ai'>('profile');

  // Validation
  const validateEmail = (email: string): boolean => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  };

  const validatePhone = (phone: string): boolean => {
    const phoneRegex = /^(\+62|62|0)[0-9]{9,12}$/;
    return phoneRegex.test(phone.replace(/\s/g, ''));
  };

  const handleSaveChanges = async () => {
    // Validation
    if (email && !validateEmail(email)) {
      toast.error('Format email tidak valid', {
        description: 'Gunakan format email yang benar'
      });
      return;
    }

    if (phone && !validatePhone(phone)) {
      toast.error('Format nomor telepon tidak valid', {
        description: 'Gunakan format: 08xxxxxxxxxx atau +628xxxxxxxxxx'
      });
      return;
    }

    if (!authUser) {
      toast.error('User tidak terautentikasi');
      return;
    }

    setSaving(true);

    try {
      // Update profile in Supabase or mock storage
      if (FEATURES.USE_SUPABASE) {
        await updateProfile(authUser.id, { email, phone });
      } else {
        await mockUpdateProfile(authUser.id, { email, phone });
      }
      
      await refreshProfile();

      toast.success('Perubahan berhasil disimpan', {
        description: 'Data profil Anda telah diperbarui'
      });
    } catch (error: any) {
      toast.error('Gagal menyimpan perubahan', {
        description: error.message || 'Silakan coba lagi'
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-4xl mx-auto p-6 space-y-6">
        {/* Header */}
        <div className="bg-white rounded-2xl p-6 border border-gray-200 shadow-sm">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-2xl flex items-center justify-center shadow-lg shadow-blue-500/30">
              {activeTab === 'profile' ? <User className="w-7 h-7 text-white" /> : <Cpu className="w-7 h-7 text-white" />}
            </div>
            <div className="flex-1">
              <h1 className="text-gray-900 mb-1" style={{ fontSize: '1.5rem', fontWeight: 600, lineHeight: '2rem' }}>
                {activeTab === 'profile' ? 'Pengaturan Akun' : 'AI Settings'}
              </h1>
              <p className="text-sm text-gray-600">
                {activeTab === 'profile' ? 'Kelola preferensi dan informasi akun Anda' : 'Manage AI providers and monitoring'}
              </p>
            </div>
          </div>

          {/* Tabs */}
          <div className="flex gap-2 mt-6 border-t border-gray-200 pt-4">
            <button
              onClick={() => setActiveTab('profile')}
              className={`px-4 py-2 rounded-lg transition-all ${
                activeTab === 'profile'
                  ? 'bg-blue-100 text-blue-700 font-semibold'
                  : 'text-gray-600 hover:bg-gray-100'
              }`}
            >
              <User className="w-4 h-4 inline mr-2" />
              Profile
            </button>
            <button
              onClick={() => setActiveTab('ai')}
              className={`px-4 py-2 rounded-lg transition-all ${
                activeTab === 'ai'
                  ? 'bg-blue-100 text-blue-700 font-semibold'
                  : 'text-gray-600 hover:bg-gray-100'
              }`}
            >
              <Cpu className="w-4 h-4 inline mr-2" />
              AI Settings
            </button>
          </div>
        </div>

        {/* Content based on active tab */}
        {activeTab === 'ai' ? (
          <AISettingsPage />
        ) : (
          <>
            {/* Profile Information Card */}
            <div className="bg-white rounded-2xl p-6 border border-gray-200 shadow-sm">
              <div className="flex items-center gap-4 mb-6">
                <div className="w-16 h-16 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-2xl flex items-center justify-center shadow-md">
                  <User className="w-8 h-8 text-white" />
                </div>
                <div className="flex-1 min-w-0">
                  <h2 className="text-gray-900 truncate mb-1" style={{ fontWeight: 600, fontSize: '1.125rem' }}>
                    {user.name}
                  </h2>
                  <p className="text-sm text-gray-600 truncate">
                    {user.businessName} • {user.businessType}
                  </p>
                </div>
              </div>

              <div className="h-px bg-gray-200 my-6" />

              {/* Form Fields */}
              <div className="space-y-5">
                {/* Email */}
                <div>
                  <label className="block text-sm text-gray-700 mb-2" style={{ fontWeight: 500 }}>
                    Email
                  </label>
                  <div className="relative">
                    <div className="absolute left-4 top-1/2 -translate-y-1/2">
                      <Mail className="w-5 h-5 text-gray-400" />
                    </div>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full pl-12 pr-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all text-gray-900"
                      placeholder="email@example.com"
                    />
                  </div>
                  <p className="text-xs text-gray-500 mt-2">
                    Email akan digunakan untuk login dan notifikasi
                  </p>
                </div>

                {/* Phone */}
                <div>
                  <label className="block text-sm text-gray-700 mb-2" style={{ fontWeight: 500 }}>
                    Nomor Telepon
                  </label>
                  <div className="relative">
                    <div className="absolute left-4 top-1/2 -translate-y-1/2">
                      <Phone className="w-5 h-5 text-gray-400" />
                    </div>
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="w-full pl-12 pr-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all text-gray-900"
                      placeholder="08xxxxxxxxxx"
                    />
                  </div>
                  <p className="text-xs text-gray-500 mt-2">
                    Format: 08xxxxxxxxxx atau +628xxxxxxxxxx
                  </p>
                </div>
              </div>

              {/* Save Button */}
              <div className="mt-8">
                <button
                  onClick={handleSaveChanges}
                  disabled={saving}
                  className="w-full sm:w-auto px-8 py-3 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-xl hover:shadow-lg hover:scale-[1.02] transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                  style={{ fontWeight: 600 }}
                >
                  {saving ? (
                    <>
                      <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      Menyimpan...
                    </>
                  ) : (
                    <>
                      <Save className="w-5 h-5" />
                      Simpan Perubahan
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Security Info */}
            <div className="bg-blue-50 border border-blue-200 rounded-2xl p-6 shadow-sm">
              <div className="flex items-start gap-4">
                <div className="w-10 h-10 bg-blue-100 rounded-xl flex items-center justify-center flex-shrink-0">
                  <Shield className="w-5 h-5 text-blue-600" />
                </div>
                <div className="flex-1">
                  <h3 className="text-blue-900 mb-1" style={{ fontWeight: 600 }}>
                    Keamanan Data
                  </h3>
                  <p className="text-sm text-blue-700 leading-relaxed">
                    Data Anda tersimpan secara lokal di browser. Kami tidak menyimpan informasi pribadi di server eksternal.
                  </p>
                </div>
              </div>
            </div>

            {/* Business Info (Read Only) */}
            <div className="bg-white rounded-2xl p-6 sm:p-8 border border-gray-200 shadow-sm">
              <h3 className="text-gray-900 mb-6" style={{ fontWeight: 600 }}>
                Informasi Bisnis
              </h3>
              
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <div>
                  <label className="block text-xs text-gray-500 mb-2 uppercase tracking-wide">
                    Nama Bisnis
                  </label>
                  <div className="text-gray-900" style={{ fontWeight: 500 }}>
                    {user.businessName}
                  </div>
                </div>

                <div>
                  <label className="block text-xs text-gray-500 mb-2 uppercase tracking-wide">
                    Jenis Bisnis
                  </label>
                  <div className="text-gray-900" style={{ fontWeight: 500 }}>
                    {user.businessType}
                  </div>
                </div>
              </div>

              <p className="text-xs text-gray-500 mt-6 p-3 bg-gray-50 rounded-lg border border-gray-200">
                💡 Untuk mengubah informasi bisnis, silakan hubungi administrator
              </p>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export default SettingsPage;