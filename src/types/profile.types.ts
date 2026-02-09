/**
 * Profile-related TypeScript types
 */

export interface Profile {
  id: string;
  full_name: string;
  department: string;
  personnel_number: string | null;
  avatar_url: string | null;
  department_type: string | null;
  username: string | null;
  bio: string | null;
  status: ProfileStatus;
  theme_color: string;
  cover_photo_url: string | null;
  language: string;
  region: string;
  custom_url: string | null;
  secondary_email: string | null;
  background_media_url: string | null;
  background_media_type: string | null;
  
  // Settings
  auto_approve_vacation: boolean;
  auto_approve_expenses: boolean;
  auto_approve_flextime: boolean;
  notification_email: boolean;
  notification_push: boolean;
  notification_sms: boolean;
  privacy_hide_profile: boolean;
  privacy_blocked_users: string[];
  two_factor_enabled: boolean;
  accessibility_font_size: number;
  accessibility_contrast: number;
  accessibility_screen_reader: boolean;
  public_profile: boolean;
  ai_suggestions_enabled: boolean;
  
  // Gamification
  gamification_badges: string[];
  gamification_progress: number;
  
  created_at: string;
  updated_at: string;
}

export type ProfileStatus = 'online' | 'offline' | 'away' | 'busy' | 'invisible';

export interface UpdateProfileInput {
  full_name?: string;
  department?: string;
  personnel_number?: string;
  avatar_url?: string;
  username?: string;
  bio?: string;
  status?: ProfileStatus;
  theme_color?: string;
  cover_photo_url?: string;
  language?: string;
  region?: string;
  custom_url?: string;
  secondary_email?: string;
  background_media_url?: string;
  background_media_type?: string;
  notification_email?: boolean;
  notification_push?: boolean;
  notification_sms?: boolean;
  privacy_hide_profile?: boolean;
  public_profile?: boolean;
  ai_suggestions_enabled?: boolean;
  accessibility_font_size?: number;
  accessibility_contrast?: number;
  accessibility_screen_reader?: boolean;
}

export interface UserRole {
  id: string;
  user_id: string;
  role: AppRole;
  created_at: string;
}

// Match the database enum exactly
export type AppRole = 'admin' | 'user';
