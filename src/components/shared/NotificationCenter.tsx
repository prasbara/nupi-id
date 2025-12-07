import { useState, useEffect } from 'react';
import { Bell, Package, DollarSign, Star, Users, X, Check, Loader2, Inbox } from 'lucide-react';
import { supabase, projectId, publicAnonKey } from '../../utils/supabase';

interface Notification {
  id: string;
  type: string;
  title: string;
  message: string;
  priority: 'LOW' | 'NORMAL' | 'HIGH' | 'URGENT';
  is_read: boolean;
  read_at: string | null;
  action_label: string | null;
  action_url: string | null;
  created_at: string;
  related_entity_type: string | null;
  related_entity_id: string | null;
}

export function NotificationCenter() {
  const [isOpen, setIsOpen] = useState(false);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [userType, setUserType] = useState<'umkm' | 'distributor' | null>(null);
  
  useEffect(() => {
    initializeNotifications();
  }, []);
  
  const initializeNotifications = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    
    if (!user) return;
    
    // Get user type
    const { data: profile } = await supabase
      .from('profiles')
      .select('business_type')
      .eq('id', user.id)
      .single();
    
    if (profile) {
      setUserType(profile.business_type as 'umkm' | 'distributor');
      fetchNotifications(profile.business_type, user.id);
      subscribeToNotifications(profile.business_type, user.id);
    }
  };
  
  const fetchNotifications = async (type: string, userId: string) => {
    setIsLoading(true);
    try {
      // Choose table based on user type
      const tableName = type === 'distributor' 
        ? 'distributor_notifications' 
        : 'umkm_notifications';
      
      const { data, error } = await supabase
        .from(tableName)
        .select('*')
        .eq('user_id', userId)
        .is('deleted_at', null)
        .order('created_at', { ascending: false })
        .limit(50);
      
      if (error) throw error;
      
      setNotifications(data || []);
      setUnreadCount(data?.filter(n => !n.is_read).length || 0);
    } catch (error) {
      console.error('Error fetching notifications:', error);
    } finally {
      setIsLoading(false);
    }
  };
  
  const subscribeToNotifications = (type: string, userId: string) => {
    const tableName = type === 'distributor' 
      ? 'distributor_notifications' 
      : 'umkm_notifications';
    
    const subscription = supabase
      .channel('notifications')
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: tableName,
        filter: `user_id=eq.${userId}`
      }, (payload) => {
        const newNotif = payload.new as Notification;
        setNotifications(prev => [newNotif, ...prev]);
        setUnreadCount(prev => prev + 1);
        
        // Show browser notification for high priority
        if ((newNotif.priority === 'HIGH' || newNotif.priority === 'URGENT') && 
            'Notification' in window && 
            Notification.permission === 'granted') {
          new Notification(newNotif.title, {
            body: newNotif.message,
            icon: '/favicon.ico'
          });
        }
      })
      .subscribe();
    
    return () => {
      subscription.unsubscribe();
    };
  };
  
  const markAsRead = async (notificationId: string) => {
    try {
      const tableName = userType === 'distributor' 
        ? 'distributor_notifications' 
        : 'umkm_notifications';
      
      const { error } = await supabase
        .from(tableName)
        .update({ 
          is_read: true, 
          read_at: new Date().toISOString() 
        })
        .eq('id', notificationId);
      
      if (error) throw error;
      
      setNotifications(prev =>
        prev.map(n => n.id === notificationId ? { ...n, is_read: true } : n)
      );
      setUnreadCount(prev => Math.max(0, prev - 1));
    } catch (error) {
      console.error('Error marking as read:', error);
    }
  };
  
  const markAllAsRead = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      
      const tableName = userType === 'distributor' 
        ? 'distributor_notifications' 
        : 'umkm_notifications';
      
      const { error } = await supabase
        .from(tableName)
        .update({ 
          is_read: true, 
          read_at: new Date().toISOString() 
        })
        .eq('user_id', user.id)
        .eq('is_read', false);
      
      if (error) throw error;
      
      setNotifications(prev => prev.map(n => ({ ...n, is_read: true })));
      setUnreadCount(0);
    } catch (error) {
      console.error('Error marking all as read:', error);
    }
  };
  
  const handleNotificationClick = (notif: Notification) => {
    markAsRead(notif.id);
    if (notif.action_url) {
      window.location.href = notif.action_url;
      setIsOpen(false);
    }
  };
  
  return (
    <div className="relative">
      {/* Bell Button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="relative p-2 hover:bg-gray-100 rounded-full transition-colors"
      >
        <Bell className="w-6 h-6 text-gray-700" />
        
        {/* Unread Badge */}
        {unreadCount > 0 && (
          <span className="absolute top-0 right-0 w-5 h-5 bg-red-500 text-white text-xs font-bold rounded-full flex items-center justify-center animate-pulse">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>
      
      {/* Dropdown */}
      {isOpen && (
        <>
          {/* Backdrop */}
          <div 
            className="fixed inset-0 z-40" 
            onClick={() => setIsOpen(false)}
          />
          
          {/* Panel */}
          <div className="absolute right-0 top-full mt-2 w-96 bg-white rounded-2xl shadow-2xl border border-gray-200 max-h-[600px] overflow-hidden z-50">
            {/* Header */}
            <div className="p-4 border-b border-gray-200 flex items-center justify-between sticky top-0 bg-white">
              <h3 className="font-bold text-lg text-gray-900">Notifications</h3>
              {unreadCount > 0 && (
                <button
                  onClick={markAllAsRead}
                  className="text-sm text-blue-600 hover:text-blue-700 font-medium"
                >
                  Mark all read
                </button>
              )}
            </div>
            
            {/* List */}
            <div className="overflow-y-auto max-h-[500px]">
              {isLoading ? (
                <div className="p-8 text-center">
                  <Loader2 className="w-8 h-8 animate-spin mx-auto text-gray-400" />
                  <p className="text-gray-500 text-sm mt-2">Loading...</p>
                </div>
              ) : notifications.length === 0 ? (
                <div className="p-12 text-center">
                  <Inbox className="w-16 h-16 text-gray-300 mx-auto mb-4" />
                  <h4 className="font-semibold text-gray-900 mb-2">All caught up! 🎉</h4>
                  <p className="text-gray-600 text-sm">
                    You have no notifications
                  </p>
                </div>
              ) : (
                notifications.map(notif => (
                  <NotificationItem
                    key={notif.id}
                    notification={notif}
                    onClick={() => handleNotificationClick(notif)}
                  />
                ))
              )}
            </div>
            
            {/* Footer */}
            {notifications.length > 0 && (
              <div className="p-4 border-t border-gray-200 text-center sticky bottom-0 bg-white">
                <button
                  onClick={() => {
                    window.location.href = '/notifications';
                    setIsOpen(false);
                  }}
                  className="text-sm text-blue-600 hover:text-blue-700 font-medium"
                >
                  View all notifications →
                </button>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}

function NotificationItem({ notification, onClick }: { notification: Notification; onClick: () => void }) {
  return (
    <div
      onClick={onClick}
      className={`p-4 border-b border-gray-100 hover:bg-gray-50 cursor-pointer transition-colors ${
        !notification.is_read ? 'bg-blue-50' : ''
      }`}
    >
      <div className="flex items-start gap-3">
        {/* Icon */}
        <div className={`w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 ${
          getPriorityColor(notification.priority)
        }`}>
          {getNotificationIcon(notification.type)}
        </div>
        
        {/* Content */}
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <p className={`text-sm ${!notification.is_read ? 'font-semibold text-gray-900' : 'font-medium text-gray-700'}`}>
              {notification.title}
            </p>
            {!notification.is_read && (
              <span className="w-2 h-2 bg-blue-600 rounded-full flex-shrink-0 mt-1.5" />
            )}
          </div>
          
          {notification.message && (
            <p className="text-sm text-gray-600 mt-1 line-clamp-2">
              {notification.message}
            </p>
          )}
          
          <div className="flex items-center justify-between mt-2">
            <p className="text-xs text-gray-500">
              {formatTimeAgo(notification.created_at)}
            </p>
            
            {notification.action_label && (
              <span className="text-xs text-blue-600 font-medium flex items-center gap-1">
                {notification.action_label} →
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function getPriorityColor(priority: string) {
  switch (priority) {
    case 'URGENT': return 'bg-red-100';
    case 'HIGH': return 'bg-orange-100';
    case 'NORMAL': return 'bg-blue-100';
    case 'LOW': return 'bg-gray-100';
    default: return 'bg-gray-100';
  }
}

function getNotificationIcon(type: string) {
  const iconClass = "w-5 h-5";
  
  if (type.includes('SHIPMENT')) {
    return <Package className={`${iconClass} text-blue-600`} />;
  } else if (type.includes('PAYMENT')) {
    return <DollarSign className={`${iconClass} text-emerald-600`} />;
  } else if (type.includes('REVIEW')) {
    return <Star className={`${iconClass} text-yellow-600`} />;
  } else if (type.includes('PARTNERSHIP')) {
    return <Users className={`${iconClass} text-purple-600`} />;
  } else {
    return <Bell className={`${iconClass} text-gray-600`} />;
  }
}

function formatTimeAgo(date: string) {
  const seconds = Math.floor((new Date().getTime() - new Date(date).getTime()) / 1000);
  
  if (seconds < 60) return 'Baru saja';
  if (seconds < 3600) return `${Math.floor(seconds / 60)} menit lalu`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)} jam lalu`;
  if (seconds < 604800) return `${Math.floor(seconds / 86400)} hari lalu`;
  
  return new Date(date).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: new Date(date).getFullYear() !== new Date().getFullYear() ? 'numeric' : undefined
  });
}