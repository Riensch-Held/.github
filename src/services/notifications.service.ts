/**
 * Notifications Service
 * Handles all notification-related data operations
 */
import {
  supabase,
  createSuccessResponse,
  createErrorResponse,
  subscribeToTable,
  getCurrentUserId,
  type ServiceResponse,
  type PaginationParams,
} from './api';
import type {
  Notification,
  CreateNotificationInput,
  NotificationStats,
} from '@/types/notifications.types';

// ============= Fetch Operations =============

export async function getNotifications(
  params?: PaginationParams
): Promise<ServiceResponse<Notification[]>> {
  try {
    const userId = await getCurrentUserId();
    if (!userId) {
      return createErrorResponse(new Error('Not authenticated'));
    }

    const limit = params?.limit || 50;
    const page = params?.page || 1;
    const offset = (page - 1) * limit;

    const { data, error } = await supabase
      .from('notifications')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1);

    if (error) throw error;
    return createSuccessResponse(data as Notification[]);
  } catch (error) {
    return createErrorResponse(error);
  }
}

export async function getUnreadNotifications(): Promise<
  ServiceResponse<Notification[]>
> {
  try {
    const userId = await getCurrentUserId();
    if (!userId) {
      return createErrorResponse(new Error('Not authenticated'));
    }

    const { data, error } = await supabase
      .from('notifications')
      .select('*')
      .eq('user_id', userId)
      .eq('read', false)
      .order('created_at', { ascending: false });

    if (error) throw error;
    return createSuccessResponse(data as Notification[]);
  } catch (error) {
    return createErrorResponse(error);
  }
}

export async function getUnreadCount(): Promise<ServiceResponse<number>> {
  try {
    const userId = await getCurrentUserId();
    if (!userId) {
      return createSuccessResponse(0);
    }

    const { count, error } = await supabase
      .from('notifications')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', userId)
      .eq('read', false);

    if (error) throw error;
    return createSuccessResponse(count || 0);
  } catch (error) {
    return createErrorResponse(error);
  }
}

export async function getNotificationStats(): Promise<
  ServiceResponse<NotificationStats>
> {
  try {
    const userId = await getCurrentUserId();
    if (!userId) {
      return createErrorResponse(new Error('Not authenticated'));
    }

    const { data, error } = await supabase
      .from('notifications')
      .select('type, read')
      .eq('user_id', userId);

    if (error) throw error;

    const notifications = data || [];
    const byType: Record<string, number> = {};

    notifications.forEach((n) => {
      byType[n.type] = (byType[n.type] || 0) + 1;
    });

    const stats: NotificationStats = {
      total: notifications.length,
      unread: notifications.filter((n) => !n.read).length,
      byType: byType as NotificationStats['byType'],
    };

    return createSuccessResponse(stats);
  } catch (error) {
    return createErrorResponse(error);
  }
}

// ============= Update Operations =============

export async function markAsRead(
  notificationId: string
): Promise<ServiceResponse<Notification>> {
  try {
    const { data, error } = await supabase
      .from('notifications')
      .update({
        read: true,
        read_at: new Date().toISOString(),
      })
      .eq('id', notificationId)
      .select()
      .single();

    if (error) throw error;
    return createSuccessResponse(data as Notification);
  } catch (error) {
    return createErrorResponse(error);
  }
}

export async function markAllAsRead(): Promise<ServiceResponse<number>> {
  try {
    const userId = await getCurrentUserId();
    if (!userId) {
      return createErrorResponse(new Error('Not authenticated'));
    }

    const { data, error } = await supabase
      .from('notifications')
      .update({
        read: true,
        read_at: new Date().toISOString(),
      })
      .eq('user_id', userId)
      .eq('read', false)
      .select();

    if (error) throw error;
    return createSuccessResponse(data?.length || 0);
  } catch (error) {
    return createErrorResponse(error);
  }
}

// ============= Delete Operations =============

export async function deleteNotification(
  notificationId: string
): Promise<ServiceResponse<null>> {
  try {
    const { error } = await supabase
      .from('notifications')
      .delete()
      .eq('id', notificationId);

    if (error) throw error;
    return createSuccessResponse(null);
  } catch (error) {
    return createErrorResponse(error);
  }
}

export async function deleteAllRead(): Promise<ServiceResponse<number>> {
  try {
    const userId = await getCurrentUserId();
    if (!userId) {
      return createErrorResponse(new Error('Not authenticated'));
    }

    const { data, error } = await supabase
      .from('notifications')
      .delete()
      .eq('user_id', userId)
      .eq('read', true)
      .select();

    if (error) throw error;
    return createSuccessResponse(data?.length || 0);
  } catch (error) {
    return createErrorResponse(error);
  }
}

// ============= Realtime =============

export function subscribeToNotifications(
  callback: (notification: Notification) => void
): () => void {
  return subscribeToTable<Notification>('notifications', callback, 'INSERT');
}

// Export as namespace for cleaner imports
export const notificationsService = {
  getNotifications,
  getUnreadNotifications,
  getUnreadCount,
  getNotificationStats,
  markAsRead,
  markAllAsRead,
  deleteNotification,
  deleteAllRead,
  subscribeToNotifications,
};
