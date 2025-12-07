import { Zap, X, ExternalLink } from 'lucide-react';
import { useState } from 'react';
import { FEATURES } from '../../config/env';

export function ConfigBanner() {
  const [dismissed, setDismissed] = useState(() => {
    return localStorage.getItem('config_banner_dismissed') === 'true';
  });

  const handleDismiss = () => {
    localStorage.setItem('config_banner_dismissed', 'true');
    setDismissed(true);
  };

  // Don't show if Supabase is configured or banner was dismissed
  if (FEATURES.USE_SUPABASE || dismissed) {
    return null;
  }

  return (
    <div className="bg-gradient-to-r from-blue-500 to-indigo-600 text-white px-4 py-2.5 relative shadow-sm">
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 flex-1">
          <Zap className="w-4 h-4 flex-shrink-0" />
          <div className="flex-1">
            <p className="text-sm">
              <strong className="font-semibold">Demo Mode</strong> — Data tersimpan di browser. 
              <a 
                href="/SETUP_NOW.md" 
                target="_blank"
                className="inline-flex items-center gap-1 ml-2 underline hover:text-blue-100 transition-colors font-medium"
              >
                Upgrade ke Cloud Storage
                <ExternalLink className="w-3 h-3" />
              </a>
            </p>
          </div>
        </div>
        
        <button
          onClick={handleDismiss}
          className="p-1.5 hover:bg-white/20 rounded-lg transition-colors flex-shrink-0"
          aria-label="Tutup"
          title="Tutup notifikasi"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
