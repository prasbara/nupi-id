import { supabase, projectId, publicAnonKey } from '../../utils/supabase';
import { useState, useEffect } from 'react';
import { 
  Package, Users, TruckIcon, DollarSign, AlertCircle, 
  TrendingUp, Clock, CheckCircle, Bell, LogOut, Settings,
  Store, ShoppingBag, BarChart3, FileText, Shield
} from 'lucide-react';
import { ShipmentCreationModal } from '../distributor/ShipmentCreationModal';
import { NotificationCenter } from '../shared/NotificationCenter';

interface SupplyRequest {
  id: string;
  request_number: string;
  umkm_id: string;
  items: any[];
  estimated_total_idr: number;
  delivery_address: string;
  delivery_city: string;
  delivery_contact_name: string;
  delivery_contact_phone: string;
  requested_delivery_date: string;
  payment_method: string;
  umkm_notes: string;
  status: string;
  created_at: string;
  profiles?: {
    business_name: string;
  };
}

interface Metrics {
  pendingRequests: number;
  activeShipments: number;
  totalPartners: number;
  monthlyRevenue: number;
}

export function DistributorDashboard() {
  const [user, setUser] = useState<any>(null);
  const [profile, setProfile] = useState<any>(null);
  const [metrics, setMetrics] = useState<Metrics>({
    pendingRequests: 0,
    activeShipments: 0,
    totalPartners: 0,
    monthlyRevenue: 0
  });
  const [supplyRequests, setSupplyRequests] = useState<SupplyRequest[]>([]);
  const [selectedRequest, setSelectedRequest] = useState<SupplyRequest | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  
  useEffect(() => {
    initDashboard();
  }, []);
  
  const initDashboard = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    
    if (user) {
      setUser(user);
      
      // Get profile
      const { data: profileData } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .single();
      
      setProfile(profileData);
      
      // Fetch data
      await Promise.all([
        fetchMetrics(user.id),
        fetchSupplyRequests(user.id)
      ]);
    }
    
    setIsLoading(false);
  };
  
  const fetchMetrics = async (userId: string) => {
    // Count pending requests
    const { count: pendingCount } = await supabase
      .from('umkm_supply_requests')
      .select('*', { count: 'exact', head: true })
      .eq('distributor_id', userId)
      .eq('status', 'PENDING');
    
    // Count active shipments
    const { count: activeShipments } = await supabase
      .from('distributor_shipments')
      .select('*', { count: 'exact', head: true })
      .eq('distributor_id', userId)
      .in('status', ['CONFIRMED', 'PROCESSING', 'SHIPPED']);
    
    // Count partners
    const { count: partners } = await supabase
      .from('distributor_umkm_links')
      .select('*', { count: 'exact', head: true })
      .eq('distributor_id', userId)
      .eq('status', 'ACTIVE');
    
    // Calculate monthly revenue
    const startOfMonth = new Date();
    startOfMonth.setDate(1);
    startOfMonth.setHours(0, 0, 0, 0);
    
    const { data: shipments } = await supabase
      .from('distributor_shipments')
      .select('total_idr')
      .eq('distributor_id', userId)
      .eq('payment_status', 'PAID')
      .gte('created_at', startOfMonth.toISOString());
    
    const revenue = shipments?.reduce((sum, s) => sum + (s.total_idr || 0), 0) || 0;
    
    setMetrics({
      pendingRequests: pendingCount || 0,
      activeShipments: activeShipments || 0,
      totalPartners: partners || 0,
      monthlyRevenue: revenue
    });
  };
  
  const fetchSupplyRequests = async (userId: string) => {
    const { data, error } = await supabase
      .from('umkm_supply_requests')
      .select(`
        *,
        profiles:umkm_id (business_name)
      `)
      .eq('distributor_id', userId)
      .in('status', ['PENDING', 'QUOTED'])
      .order('created_at', { ascending: false })
      .limit(10);
    
    if (!error && data) {
      setSupplyRequests(data as any);
    }
  };
  
  const handleLogout = async () => {
    await supabase.auth.signOut();
    window.location.href = '/distributor/login';
  };
  
  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 bg-gradient-to-br from-blue-600 to-purple-600 rounded-2xl flex items-center justify-center mx-auto mb-4 animate-pulse">
            <Package className="w-8 h-8 text-white" />
          </div>
          <p className="text-gray-600">Loading dashboard...</p>
        </div>
      </div>
    );
  }
  
  return (
    <div className="min-h-screen bg-gray-50">
      {/* Top Bar */}
      <div className="bg-white border-b border-gray-200 sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="w-10 h-10 bg-gradient-to-br from-blue-600 to-purple-600 rounded-xl flex items-center justify-center">
                <Package className="w-6 h-6 text-white" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-gray-900">Distributor Portal</h1>
                <p className="text-sm text-gray-600">{profile?.business_name || 'Dashboard'}</p>
              </div>
            </div>
            
            <div className="flex items-center gap-4">
              <NotificationCenter />
              
              <button
                onClick={() => window.location.href = '/distributor/settings'}
                className="p-2 hover:bg-gray-100 rounded-full transition-colors"
              >
                <Settings className="w-5 h-5 text-gray-600" />
              </button>
              
              <button
                onClick={handleLogout}
                className="flex items-center gap-2 px-4 py-2 bg-red-50 text-red-600 rounded-xl hover:bg-red-100 transition-colors"
              >
                <LogOut className="w-4 h-4" />
                <span className="text-sm font-medium">Logout</span>
              </button>
            </div>
          </div>
        </div>
      </div>
      
      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-6 py-8">
        {/* Welcome Banner */}
        <div className="bg-gradient-to-r from-blue-600 to-purple-600 rounded-2xl p-8 text-white mb-8">
          <h2 className="text-3xl font-bold mb-2">
            Selamat Datang, {profile?.business_name || 'Distributor'}! 👋
          </h2>
          <p className="text-blue-100 text-lg">
            Kelola supply chain UMKM Anda dengan mudah dan efisien
          </p>
        </div>
        
        {/* Metrics Cards */}
        <div className="grid md:grid-cols-4 gap-6 mb-8">
          <MetricCard
            icon={<Clock className="w-6 h-6" />}
            title="Pending Requests"
            value={metrics.pendingRequests}
            color="orange"
            change="+2 today"
          />
          
          <MetricCard
            icon={<TruckIcon className="w-6 h-6" />}
            title="Active Shipments"
            value={metrics.activeShipments}
            color="blue"
            change="In transit"
          />
          
          <MetricCard
            icon={<Users className="w-6 h-6" />}
            title="UMKM Partners"
            value={metrics.totalPartners}
            color="purple"
            change="Verified"
          />
          
          <MetricCard
            icon={<DollarSign className="w-6 h-6" />}
            title="Monthly Revenue"
            value={`Rp ${(metrics.monthlyRevenue / 1000000).toFixed(1)}M`}
            color="green"
            change="This month"
            isRevenue
          />
        </div>
        
        {/* Supply Requests Table */}
        <div className="bg-white rounded-2xl border border-gray-200 p-6">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h3 className="text-xl font-bold text-gray-900">Supply Requests</h3>
              <p className="text-sm text-gray-600 mt-1">
                Process incoming orders from UMKM partners
              </p>
            </div>
            
            <button className="px-4 py-2 bg-gray-100 text-gray-700 rounded-xl hover:bg-gray-200 transition-colors text-sm font-medium">
              View All
            </button>
          </div>
          
          {supplyRequests.length === 0 ? (
            <div className="text-center py-12">
              <ShoppingBag className="w-16 h-16 text-gray-300 mx-auto mb-4" />
              <h4 className="font-semibold text-gray-900 mb-2">No Pending Requests</h4>
              <p className="text-gray-600 text-sm">
                New supply requests from UMKM will appear here
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-gray-200">
                    <th className="text-left py-3 px-4 text-sm font-semibold text-gray-700">Request #</th>
                    <th className="text-left py-3 px-4 text-sm font-semibold text-gray-700">UMKM</th>
                    <th className="text-left py-3 px-4 text-sm font-semibold text-gray-700">Items</th>
                    <th className="text-left py-3 px-4 text-sm font-semibold text-gray-700">Delivery</th>
                    <th className="text-left py-3 px-4 text-sm font-semibold text-gray-700">Status</th>
                    <th className="text-left py-3 px-4 text-sm font-semibold text-gray-700">Date</th>
                    <th className="text-right py-3 px-4 text-sm font-semibold text-gray-700">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {supplyRequests.map(request => (
                    <tr key={request.id} className="border-b border-gray-100 hover:bg-gray-50 transition-colors">
                      <td className="py-4 px-4">
                        <span className="font-mono text-sm font-medium text-gray-900">
                          {request.request_number}
                        </span>
                      </td>
                      <td className="py-4 px-4">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center">
                            <Store className="w-4 h-4 text-blue-600" />
                          </div>
                          <span className="font-medium text-gray-900">
                            {request.profiles?.business_name || 'UMKM'}
                          </span>
                        </div>
                      </td>
                      <td className="py-4 px-4">
                        <span className="text-sm text-gray-600">
                          {request.items?.length || 0} items
                        </span>
                      </td>
                      <td className="py-4 px-4">
                        <span className="text-sm text-gray-600">
                          {request.delivery_city}
                        </span>
                      </td>
                      <td className="py-4 px-4">
                        <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium ${
                          request.status === 'PENDING' 
                            ? 'bg-orange-100 text-orange-700'
                            : 'bg-blue-100 text-blue-700'
                        }`}>
                          {request.status}
                        </span>
                      </td>
                      <td className="py-4 px-4">
                        <span className="text-sm text-gray-600">
                          {new Date(request.created_at).toLocaleDateString('id-ID')}
                        </span>
                      </td>
                      <td className="py-4 px-4 text-right">
                        <button
                          onClick={() => setSelectedRequest(request)}
                          className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm font-medium"
                        >
                          Process
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
        
        {/* Quick Actions */}
        <div className="grid md:grid-cols-3 gap-6 mt-8">
          <QuickActionCard
            icon={<BarChart3 className="w-6 h-6" />}
            title="Analytics"
            description="View performance metrics"
            color="blue"
            onClick={() => alert('Analytics coming soon')}
          />
          
          <QuickActionCard
            icon={<FileText className="w-6 h-6" />}
            title="Reports"
            description="Generate monthly reports"
            color="purple"
            onClick={() => alert('Reports coming soon')}
          />
          
          <QuickActionCard
            icon={<Shield className="w-6 h-6" />}
            title="Trust & Security"
            description="Blockchain verification"
            color="green"
            onClick={() => alert('Trust & Security coming soon')}
          />
        </div>
      </div>
      
      {/* Shipment Creation Modal */}
      {selectedRequest && (
        <ShipmentCreationModal
          supplyRequest={selectedRequest}
          onClose={() => setSelectedRequest(null)}
          onSuccess={() => {
            setSelectedRequest(null);
            fetchSupplyRequests(user.id);
            fetchMetrics(user.id);
          }}
        />
      )}
    </div>
  );
}

function MetricCard({ 
  icon, 
  title, 
  value, 
  color, 
  change,
  isRevenue = false 
}: { 
  icon: React.ReactNode;
  title: string;
  value: string | number;
  color: 'blue' | 'green' | 'purple' | 'orange';
  change: string;
  isRevenue?: boolean;
}) {
  const colorClasses = {
    blue: 'bg-blue-100 text-blue-600',
    green: 'bg-emerald-100 text-emerald-600',
    purple: 'bg-purple-100 text-purple-600',
    orange: 'bg-orange-100 text-orange-600'
  };
  
  return (
    <div className="bg-white rounded-2xl border border-gray-200 p-6 hover:shadow-lg transition-shadow">
      <div className="flex items-center justify-between mb-4">
        <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${colorClasses[color]}`}>
          {icon}
        </div>
      </div>
      
      <h3 className="text-sm font-medium text-gray-600 mb-2">{title}</h3>
      <p className={`text-3xl font-bold text-gray-900 mb-1 ${isRevenue ? 'text-2xl' : ''}`}>
        {value}
      </p>
      <p className="text-xs text-gray-500">{change}</p>
    </div>
  );
}

function QuickActionCard({
  icon,
  title,
  description,
  color,
  onClick
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  color: 'blue' | 'purple' | 'green';
  onClick: () => void;
}) {
  const colorClasses = {
    blue: 'from-blue-500 to-blue-600',
    purple: 'from-purple-500 to-purple-600',
    green: 'from-emerald-500 to-emerald-600'
  };
  
  return (
    <button
      onClick={onClick}
      className="bg-white rounded-2xl border-2 border-gray-200 p-6 hover:border-gray-300 hover:shadow-lg transition-all text-left group"
    >
      <div className={`w-12 h-12 rounded-xl bg-gradient-to-br ${colorClasses[color]} flex items-center justify-center text-white mb-4 group-hover:scale-110 transition-transform`}>
        {icon}
      </div>
      <h3 className="font-bold text-gray-900 mb-2">{title}</h3>
      <p className="text-sm text-gray-600">{description}</p>
    </button>
  );
}