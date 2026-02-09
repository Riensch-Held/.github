import { useState, useEffect, useCallback } from 'react';
import { notificationsService } from '@/services';
import type { Notification, NotificationStats } from '@/types';
import { supabase } from '@/integrations/supabase/client';

export function useNotifications(limit = 50) {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchNotifications = useCallback(async () => {
    setLoading(true);
    setError(null);
    
    const result = await notificationsService.getNotifications({ limit });
    
    if (result.success && result.data) {
      setNotifications(result.data);
      setUnreadCount(result.data.filter(n => !n.read).length);
    } else {
      setError(result.error?.message || 'Failed to fetch notifications');
    }
    
    setLoading(false);
  }, [limit]);

  const markAsRead = useCallback(async (id: string) => {
    const result = await notificationsService.markAsRead(id);
    
    if (result.success) {
      setNotifications(prev =>
        prev.map(n => (n.id === id ? { ...n, read: true } : n))
      );
      setUnreadCount(prev => Math.max(0, prev - 1));
    }
    
    return result;
  }, []);

  const markAllAsRead = useCallback(async () => {
    const result = await notificationsService.markAllAsRead();
    
    if (result.success) {
      setNotifications(prev => prev.map(n => ({ ...n, read: true })));
      setUnreadCount(0);
    }
    
    return result;
  }, []);

  // Set up realtime subscription for new notifications
  useEffect(() => {
    fetchNotifications();

    const channel = supabase
      .channel('notifications-hook')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'notifications'
        },
        (payload) => {
          const newNotification = payload.new as Notification;
          setNotifications(prev => [newNotification, ...prev]);
          setUnreadCount(prev => prev + 1);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [fetchNotifications]);

  return {
    notifications,
    unreadCount,
    loading,
    error,
    refresh: fetchNotifications,
    markAsRead,
    markAllAsRead,
  };
}

export function useNotificationStats() {
  const [stats, setStats] = useState<NotificationStats | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchStats = useCallback(async () => {
    setLoading(true);
    const result = await notificationsService.getNotificationStats();
    
    if (result.success && result.data) {
      setStats(result.data);
    }
    
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  return { stats, loading, refresh: fetchStats };
}
