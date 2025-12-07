import { useState, useEffect } from 'react';
import { Store, Star, MapPin, CheckCircle, Loader2, Search, Filter, TrendingUp } from 'lucide-react';
import { supabase } from '../../utils/supabase';
import { SupplyRequestModal } from './SupplyRequestModal';

interface Distributor {
  id: string;
  user_id: string;
  warehouse_city: string;
  warehouse_address: string;
  is_verified: boolean;
  is_active: boolean;
  is_accepting_orders: boolean;
  average_rating: number;
  total_reviews: number;
  on_time_delivery_rate_percent: number;
  fulfillment_rate_percent: number;
  active_umkm_partnerships: number;
  minimum_order_value_idr: number;
  delivery_coverage_radius_km: number;
  profiles?: {
    business_name: string;
    business_description: string;
    avatar_url: string;
  };
}

export function BrowseDistributorsPage() {
  const [distributors, setDistributors] = useState<Distributor[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedDistributor, setSelectedDistributor] = useState<Distributor | null>(null);
  
  const [filters, setFilters] = useState({
    city: '',
    minRating: 0,
    searchQuery: ''
  });
  
  useEffect(() => {
    fetchDistributors();
  }, []);
  
  const fetchDistributors = async () => {
    setIsLoading(true);
    try {
      let query = supabase
        .from('distributor_info')
        .select(`
          *,
          profiles:user_id (
            business_name,
            business_description,
            avatar_url
          )
        `)
        .eq('is_verified', true)
        .eq('is_active', true)
        .eq('is_accepting_orders', true)
        .is('deleted_at', null)
        .order('average_rating', { ascending: false });
      
      // Apply filters
      if (filters.city) {
        query = query.eq('warehouse_city', filters.city);
      }
      
      if (filters.minRating > 0) {
        query = query.gte('average_rating', filters.minRating);
      }
      
      const { data, error } = await query.limit(50);
      
      if (error) throw error;
      
      // Client-side search filter
      let filteredData = data || [];
      if (filters.searchQuery) {
        const search = filters.searchQuery.toLowerCase();
        filteredData = filteredData.filter(d =>
          d.profiles?.business_name?.toLowerCase().includes(search) ||
          d.warehouse_city?.toLowerCase().includes(search)
        );
      }
      
      setDistributors(filteredData);
    } catch (error) {
      console.error('Error fetching distributors:', error);
    } finally {
      setIsLoading(false);
    }
  };
  
  const applyFilters = () => {
    fetchDistributors();
  };
  
  return (
    <div className="space-y-8 animate-fadeIn">
      {/* Header */}
      <div>
        <div className="flex items-center gap-3 mb-2">
          <div className="w-12 h-12 bg-gradient-to-br from-purple-500 to-pink-600 rounded-xl flex items-center justify-center">
            <Store className="w-6 h-6 text-white" />
          </div>
          <h1 className="text-gray-900">Cari Distributor</h1>
        </div>
        <p className="text-gray-600">Temukan distributor terpercaya untuk kebutuhan bisnis Anda</p>
      </div>
      
      {/* Filters */}
      <div className="bg-white rounded-2xl p-6 border border-gray-200">
        <div className="grid md:grid-cols-4 gap-4">
          <div className="md:col-span-2">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              <Search className="w-4 h-4 inline mr-1" />
              Search Distributor
            </label>
            <input
              type="text"
              placeholder="Cari nama distributor atau kota..."
              value={filters.searchQuery}
              onChange={(e) => setFilters({...filters, searchQuery: e.target.value})}
              onKeyDown={(e) => e.key === 'Enter' && applyFilters()}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg"
            />
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              <MapPin className="w-4 h-4 inline mr-1" />
              Kota
            </label>
            <select
              value={filters.city}
              onChange={(e) => setFilters({...filters, city: e.target.value})}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg"
            >
              <option value="">Semua Kota</option>
              <option value="Jakarta">Jakarta</option>
              <option value="Bandung">Bandung</option>
              <option value="Surabaya">Surabaya</option>
              <option value="Semarang">Semarang</option>
              <option value="Medan">Medan</option>
              <option value="Yogyakarta">Yogyakarta</option>
            </select>
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              <Star className="w-4 h-4 inline mr-1" />
              Minimum Rating
            </label>
            <select
              value={filters.minRating}
              onChange={(e) => setFilters({...filters, minRating: Number(e.target.value)})}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg"
            >
              <option value="0">Semua Rating</option>
              <option value="3">⭐ 3.0+</option>
              <option value="4">⭐ 4.0+</option>
              <option value="4.5">⭐ 4.5+</option>
            </select>
          </div>
        </div>
        
        <div className="mt-4 flex gap-3">
          <button
            onClick={applyFilters}
            className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
          >
            <Filter className="w-4 h-4 inline mr-2" />
            Apply Filters
          </button>
          <button
            onClick={() => {
              setFilters({ city: '', minRating: 0, searchQuery: '' });
              fetchDistributors();
            }}
            className="px-6 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors"
          >
            Reset
          </button>
        </div>
      </div>
      
      {/* Results */}
      {isLoading ? (
        <div className="grid md:grid-cols-3 gap-6">
          {[1, 2, 3, 4, 5, 6].map(i => (
            <div key={i} className="bg-white rounded-2xl border border-gray-200 p-6 animate-pulse">
              <div className="w-20 h-20 bg-gray-200 rounded-full mx-auto mb-4" />
              <div className="h-4 bg-gray-200 rounded w-3/4 mx-auto mb-2" />
              <div className="h-3 bg-gray-200 rounded w-1/2 mx-auto mb-4" />
              <div className="h-8 bg-gray-200 rounded" />
            </div>
          ))}
        </div>
      ) : distributors.length === 0 ? (
        <div className="bg-white rounded-2xl border-2 border-dashed border-gray-300 p-12 text-center">
          <Store className="w-16 h-16 text-gray-400 mx-auto mb-4" />
          <h3 className="text-gray-900 font-semibold mb-2">Tidak ada distributor ditemukan</h3>
          <p className="text-gray-600 mb-4">
            Coba ubah filter atau cek lagi nanti
          </p>
          <button
            onClick={() => {
              setFilters({ city: '', minRating: 0, searchQuery: '' });
              fetchDistributors();
            }}
            className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <>
          <div className="flex items-center justify-between">
            <p className="text-gray-600">
              Ditemukan <strong>{distributors.length}</strong> distributor verified
            </p>
            <div className="flex gap-2 text-sm">
              <button className="px-3 py-1 bg-gray-100 rounded-lg hover:bg-gray-200">
                <TrendingUp className="w-4 h-4 inline mr-1" />
                Top Rated
              </button>
            </div>
          </div>
          
          <div className="grid md:grid-cols-3 gap-6">
            {distributors.map(distributor => (
              <DistributorCard
                key={distributor.id}
                distributor={distributor}
                onSelect={() => setSelectedDistributor(distributor)}
              />
            ))}
          </div>
        </>
      )}
      
      {/* Supply Request Modal */}
      {selectedDistributor && (
        <SupplyRequestModal
          distributor={selectedDistributor}
          onClose={() => setSelectedDistributor(null)}
          onSuccess={() => {
            setSelectedDistributor(null);
            // Could show success toast here
          }}
        />
      )}
    </div>
  );
}

function DistributorCard({ distributor, onSelect }: { distributor: Distributor; onSelect: () => void }) {
  return (
    <div className="bg-white rounded-2xl border-2 border-gray-200 hover:border-blue-500 hover:shadow-card transition-all group cursor-pointer"
         onClick={onSelect}>
      {/* Avatar */}
      <div className="p-6 pb-4">
        <div className="w-20 h-20 rounded-full bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center text-white text-3xl font-bold mx-auto">
          {distributor.profiles?.business_name?.[0]?.toUpperCase() || 'D'}
        </div>
      </div>
      
      {/* Info */}
      <div className="px-6 pb-6 text-center">
        <div className="flex items-center justify-center gap-2 mb-2">
          <h3 className="font-bold text-lg text-gray-900">
            {distributor.profiles?.business_name || 'Distributor'}
          </h3>
          {distributor.is_verified && (
            <CheckCircle className="w-5 h-5 text-blue-600 flex-shrink-0" />
          )}
        </div>
        
        <p className="text-gray-600 text-sm mb-4 flex items-center justify-center gap-1">
          <MapPin className="w-4 h-4" />
          {distributor.warehouse_city || 'Location not set'}
        </p>
        
        {/* Rating */}
        <div className="flex items-center justify-center gap-2 mb-4">
          <div className="flex">
            {[1, 2, 3, 4, 5].map(star => (
              <Star
                key={star}
                className={`w-4 h-4 ${
                  star <= Math.round(distributor.average_rating)
                    ? 'text-yellow-400 fill-yellow-400'
                    : 'text-gray-300'
                }`}
              />
            ))}
          </div>
          <span className="text-sm font-medium text-gray-700">
            {distributor.average_rating.toFixed(1)}
          </span>
          <span className="text-xs text-gray-500">
            ({distributor.total_reviews} reviews)
          </span>
        </div>
        
        {/* Stats Grid */}
        <div className="grid grid-cols-2 gap-4 mb-4 text-sm">
          <div className="bg-emerald-50 rounded-lg p-3">
            <p className="text-emerald-700 text-xs mb-1">On-Time Rate</p>
            <p className="font-bold text-emerald-900">
              {distributor.on_time_delivery_rate_percent}%
            </p>
          </div>
          <div className="bg-blue-50 rounded-lg p-3">
            <p className="text-blue-700 text-xs mb-1">UMKM Partners</p>
            <p className="font-bold text-blue-900">
              {distributor.active_umkm_partnerships}
            </p>
          </div>
        </div>
        
        {/* Min Order */}
        {distributor.minimum_order_value_idr > 0 && (
          <p className="text-xs text-gray-500 mb-4">
            Min. order: Rp {distributor.minimum_order_value_idr.toLocaleString('id-ID')}
          </p>
        )}
        
        {/* CTA */}
        <button className="w-full px-4 py-3 bg-blue-600 text-white rounded-xl hover:bg-blue-700 group-hover:shadow-lg transition-all font-medium">
          Order Sekarang →
        </button>
      </div>
    </div>
  );
}