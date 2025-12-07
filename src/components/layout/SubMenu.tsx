import { TrendingUp, Package, LineChart, Instagram, FileText, MessageCircle, X } from 'lucide-react';

export type SubMenuType = 'finance' | 'inventory' | 'trend' | 'socialmedia' | 'legalitas' | 'assistant';

interface SubMenuProps {
  type: 'operasional' | 'ai-tools';
  activeSubMenu: SubMenuType | null;
  onSelectSubMenu: (submenu: SubMenuType) => void;
  onClose: () => void;
}

export function SubMenu({ type, activeSubMenu, onSelectSubMenu, onClose }: SubMenuProps) {
  const operasionalItems = [
    { 
      id: 'finance' as SubMenuType, 
      label: 'Keuangan', 
      icon: TrendingUp,
      description: 'Pemasukan, pengeluaran, laba/rugi'
    },
    { 
      id: 'inventory' as SubMenuType, 
      label: 'Inventory', 
      icon: Package,
      description: 'Stok barang, barang masuk/keluar'
    },
    { 
      id: 'trend' as SubMenuType, 
      label: 'Trend Forecaster', 
      icon: LineChart,
      description: 'Prediksi penjualan 30 hari'
    },
  ];

  const aiToolsItems = [
    { 
      id: 'socialmedia' as SubMenuType, 
      label: 'Social Media AI', 
      icon: Instagram,
      description: 'Caption, influencer, content plan'
    },
    { 
      id: 'legalitas' as SubMenuType, 
      label: 'Legalitas', 
      icon: FileText,
      description: 'Cek status izin usaha'
    },
    { 
      id: 'assistant' as SubMenuType, 
      label: 'AI Assistant', 
      icon: MessageCircle,
      description: 'Chat bantuan UMKM'
    },
  ];

  const items = type === 'operasional' ? operasionalItems : aiToolsItems;

  return (
    <div className="w-72 bg-white border-r border-gray-200 flex flex-col shadow-sm">
      {/* Header */}
      <div className="px-6 py-5 border-b border-gray-200">
        <div className="flex items-start justify-between">
          <div className="flex-1">
            <h3 className="text-gray-900 mb-1" style={{ fontWeight: 600, fontSize: '15px', lineHeight: '1.5rem' }}>
              {type === 'operasional' ? 'Operasional UMKM' : 'AI & Tools'}
            </h3>
            <p className="text-xs text-gray-500 leading-relaxed">
              {type === 'operasional' ? 'Kelola bisnis harian' : 'Smart tools & automation'}
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 hover:bg-gray-100 rounded-lg transition-colors lg:hidden flex-shrink-0 ml-2"
            aria-label="Close menu"
          >
            <X className="w-4 h-4 text-gray-500" />
          </button>
        </div>
      </div>

      {/* Menu Items */}
      <nav className="flex-1 py-3 px-3 overflow-y-auto">
        <div className="space-y-1">
          {items.map((item) => {
            const Icon = item.icon;
            const isActive = activeSubMenu === item.id;
            
            return (
              <button
                key={item.id}
                onClick={() => onSelectSubMenu(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-3 rounded-xl transition-all group ${
                  isActive
                    ? 'bg-gradient-to-r from-blue-50 to-blue-50/50 border border-blue-200 shadow-sm'
                    : 'hover:bg-gray-50 border border-transparent'
                }`}
              >
                <div className={`flex-shrink-0 w-9 h-9 rounded-lg flex items-center justify-center transition-all ${
                  isActive 
                    ? 'bg-gradient-to-br from-blue-500 to-blue-600 shadow-md shadow-blue-500/25' 
                    : 'bg-gray-100 group-hover:bg-gray-200'
                }`}>
                  <Icon className={`w-[18px] h-[18px] ${isActive ? 'text-white' : 'text-gray-600'}`} />
                </div>
                
                <div className="flex-1 text-left min-w-0">
                  <div className={`text-sm leading-tight mb-1 ${
                    isActive ? 'text-blue-700' : 'text-gray-900'
                  }`} style={{ fontWeight: isActive ? 600 : 500 }}>
                    {item.label}
                  </div>
                  <div className="text-xs text-gray-500 leading-snug line-clamp-1">
                    {item.description}
                  </div>
                </div>

                {isActive && (
                  <div className="flex-shrink-0 w-1.5 h-1.5 bg-blue-500 rounded-full" />
                )}
              </button>
            );
          })}
        </div>
      </nav>

      {/* Footer Info */}
      <div className="px-4 py-4 border-t border-gray-200">
        <div className="bg-gradient-to-br from-gray-50 to-gray-100/50 rounded-xl p-3 border border-gray-200">
          <div className="flex items-center gap-2 mb-1">
            <div className="w-1.5 h-1.5 bg-green-500 rounded-full animate-pulse" />
            <span className="text-xs text-gray-700" style={{ fontWeight: 600 }}>
              AI Engine Active
            </span>
          </div>
          <p className="text-xs text-gray-500 leading-relaxed">
            Powered by Groq AI • {items.length} tools
          </p>
        </div>
      </div>
    </div>
  );
}