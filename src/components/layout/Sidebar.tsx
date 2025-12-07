import { Home, Package2, Bot, Settings, Shield } from 'lucide-react';
import logoImage from 'figma:asset/13aa9302a9ffa2be877e654c508cf51a52549164.png';

export type MainMenuType = 'dashboard' | 'operasional' | 'ai-tools' | 'settings' | 'trust-security';

interface SidebarProps {
  currentMenu: MainMenuType;
  onNavigate: (menu: MainMenuType) => void;
  businessName?: string;
}

export function Sidebar({ currentMenu, onNavigate, businessName }: SidebarProps) {
  const menuItems = [
    { 
      id: 'dashboard' as MainMenuType, 
      label: 'Dashboard', 
      icon: Home,
      description: 'Ringkasan bisnis'
    },
    { 
      id: 'operasional' as MainMenuType, 
      label: 'Operasional', 
      icon: Package2,
      description: 'Keuangan, Inventory, Trend'
    },
    { 
      id: 'ai-tools' as MainMenuType, 
      label: 'AI & Tools', 
      icon: Bot,
      description: 'Social Media, Legalitas, Assistant'
    },
    { 
      id: 'trust-security' as MainMenuType, 
      label: 'Trust & Security', 
      icon: Shield,
      description: 'Blockchain, Audit, Verification'
    },
    { 
      id: 'settings' as MainMenuType, 
      label: 'Pengaturan', 
      icon: Settings,
      description: 'Profil & Preferensi'
    },
  ];

  return (
    <aside className="w-64 bg-white border-r border-gray-200 flex flex-col">
      {/* Logo */}
      <div className="h-16 flex items-center gap-3 px-6 border-b border-gray-200">
        <div className="w-10 h-10 flex items-center justify-center flex-shrink-0">
          <img 
            src={logoImage} 
            alt="Nupi.id Logo" 
            className="w-10 h-10 object-contain"
          />
        </div>
        <div className="flex-1 min-w-0">
          <span className="text-gray-900 block truncate" style={{ fontSize: '1.125rem', fontWeight: 600 }}>
            Nupi.id
          </span>
        </div>
      </div>

      {/* Business Name Badge */}
      {businessName && (
        <div className="px-4 pt-4 pb-2">
          <div className="bg-gradient-to-br from-blue-50 to-indigo-50 rounded-lg px-3 py-2 border border-blue-100">
            <p className="text-xs text-blue-600 mb-0.5" style={{ fontWeight: 600 }}>
              Bisnis Anda
            </p>
            <p className="text-sm text-blue-900 truncate" style={{ fontWeight: 500 }}>
              {businessName}
            </p>
          </div>
        </div>
      )}

      {/* Navigation */}
      <nav className="flex-1 py-4 px-4 space-y-1 overflow-y-auto">
        {menuItems.map((item) => {
          const Icon = item.icon;
          const isActive = currentMenu === item.id;
          
          return (
            <button
              key={item.id}
              onClick={() => onNavigate(item.id)}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all group ${
                isActive
                  ? 'bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 shadow-sm'
                  : 'text-gray-700 hover:bg-gray-50 border border-transparent'
              }`}
            >
              <div className={`flex-shrink-0 w-9 h-9 rounded-lg flex items-center justify-center transition-all ${
                isActive 
                  ? 'bg-gradient-to-br from-blue-500 to-blue-600 shadow-md shadow-blue-500/20' 
                  : 'bg-gray-100 group-hover:bg-gray-200'
              }`}>
                <Icon className={`w-5 h-5 ${isActive ? 'text-white' : 'text-gray-600'}`} />
              </div>
              
              <div className="flex-1 text-left min-w-0">
                <div className={`text-sm leading-tight ${
                  isActive ? 'text-blue-700' : 'text-gray-900'
                }`} style={{ fontWeight: isActive ? 600 : 500 }}>
                  {item.label}
                </div>
              </div>

              {isActive && (
                <div className="flex-shrink-0 w-1.5 h-1.5 bg-blue-500 rounded-full" />
              )}
            </button>
          );
        })}
      </nav>

      {/* Footer Info */}
      <div className="p-4 border-t border-gray-200">
        <div className="bg-gradient-to-br from-blue-50 to-blue-100 rounded-xl p-4">
          <div className="flex items-center gap-2 mb-1">
            <div className="w-1.5 h-1.5 bg-green-500 rounded-full animate-pulse" />
            <p className="text-blue-900 text-sm" style={{ fontWeight: 600 }}>Enterprise AI</p>
          </div>
          <p className="text-blue-700 text-xs leading-relaxed">
            Advanced analytics untuk insight bisnis yang akurat
          </p>
        </div>
      </div>
    </aside>
  );
}
