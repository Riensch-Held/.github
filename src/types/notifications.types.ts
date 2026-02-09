/**
 * Notification-related TypeScript types
 */

export interface Notification {
  id: string;
  user_id: string;
  title: string;
  message: string;
  type: NotificationType;
  read: boolean;
  read_at: string | null;
  related_id: string | null;
  created_at: string;
}

export type NotificationType = 
  | 'info'
  | 'success'
  | 'warning'
  | 'error'
  | 'webhook_failure'
  | 'sync_complete'
  | 'sync_failed'
  | 'approval_required'
  | 'approval_granted'
  | 'approval_denied';

export interface CreateNotificationInput {
  title: string;
  message: string;
  type?: NotificationType;
  related_id?: string;
}

export interface NotificationStats {
  total: number;
  unread: number;
  byType: Record<NotificationType, number>;
}
