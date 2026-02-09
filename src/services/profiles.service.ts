/**
 * Profiles Service
 * Handles all user profile-related data operations
 */
import {
  supabase,
  createSuccessResponse,
  createErrorResponse,
  getCurrentUserId,
  type ServiceResponse,
} from './api';
import type {
  Profile,
  UpdateProfileInput,
  UserRole,
  AppRole,
} from '@/types/profile.types';

// ============= Profile Operations =============

export async function getCurrentProfile(): Promise<ServiceResponse<Profile | null>> {
  try {
    const userId = await getCurrentUserId();
    if (!userId) {
      return createSuccessResponse(null);
    }

    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .single();

    if (error && error.code !== 'PGRST116') throw error;
    return createSuccessResponse(data as Profile | null);
  } catch (error) {
    return createErrorResponse(error);
  }
}

export async function getProfileById(
  userId: string
): Promise<ServiceResponse<Profile | null>> {
  try {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .single();

    if (error && error.code !== 'PGRST116') throw error;
    return createSuccessResponse(data as Profile | null);
  } catch (error) {
    return createErrorResponse(error);
  }
}

export async function getAllProfiles(): Promise<ServiceResponse<Profile[]>> {
  try {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .order('full_name', { ascending: true });

    if (error) throw error;
    return createSuccessResponse(data as Profile[]);
  } catch (error) {
    return createErrorResponse(error);
  }
}

export async function updateProfile(
  updates: UpdateProfileInput
): Promise<ServiceResponse<Profile>> {
  try {
    const userId = await getCurrentUserId();
    if (!userId) {
      return createErrorResponse(new Error('Not authenticated'));
    }

    const { data, error } = await supabase
      .from('profiles')
      .update({
        ...updates,
        updated_at: new Date().toISOString(),
      })
      .eq('id', userId)
      .select()
      .single();

    if (error) throw error;
    return createSuccessResponse(data as Profile);
  } catch (error) {
    return createErrorResponse(error);
  }
}

export async function updateProfileById(
  userId: string,
  updates: UpdateProfileInput
): Promise<ServiceResponse<Profile>> {
  try {
    const { data, error } = await supabase
      .from('profiles')
      .update({
        ...updates,
        updated_at: new Date().toISOString(),
      })
      .eq('id', userId)
      .select()
      .single();

    if (error) throw error;
    return createSuccessResponse(data as Profile);
  } catch (error) {
    return createErrorResponse(error);
  }
}

// ============= Avatar Operations =============

export async function uploadAvatar(
  file: File
): Promise<ServiceResponse<string>> {
  try {
    const userId = await getCurrentUserId();
    if (!userId) {
      return createErrorResponse(new Error('Not authenticated'));
    }

    const fileExt = file.name.split('.').pop();
    const fileName = `${userId}/avatar.${fileExt}`;

    const { error: uploadError } = await supabase.storage
      .from('documents')
      .upload(fileName, file, { upsert: true });

    if (uploadError) throw uploadError;

    const { data: urlData } = supabase.storage
      .from('documents')
      .getPublicUrl(fileName);

    // Update profile with new avatar URL
    await updateProfile({ avatar_url: urlData.publicUrl });

    return createSuccessResponse(urlData.publicUrl);
  } catch (error) {
    return createErrorResponse(error);
  }
}

// ============= Role Operations =============

export async function getUserRoles(
  userId?: string
): Promise<ServiceResponse<UserRole[]>> {
  try {
    const targetUserId = userId || (await getCurrentUserId());
    if (!targetUserId) {
      return createErrorResponse(new Error('Not authenticated'));
    }

    const { data, error } = await supabase
      .from('user_roles')
      .select('*')
      .eq('user_id', targetUserId);

    if (error) throw error;
    return createSuccessResponse(data as UserRole[]);
  } catch (error) {
    return createErrorResponse(error);
  }
}

export async function hasRole(
  role: AppRole,
  userId?: string
): Promise<ServiceResponse<boolean>> {
  try {
    const targetUserId = userId || (await getCurrentUserId());
    if (!targetUserId) {
      return createSuccessResponse(false);
    }

    const { data, error } = await supabase
      .from('user_roles')
      .select('role')
      .eq('user_id', targetUserId)
      .eq('role', role)
      .maybeSingle();

    if (error) throw error;
    return createSuccessResponse(!!data);
  } catch (error) {
    return createErrorResponse(error);
  }
}

export async function isAdmin(userId?: string): Promise<ServiceResponse<boolean>> {
  return hasRole('admin', userId);
}

// ============= Settings Operations =============

export async function updateNotificationSettings(settings: {
  notification_email?: boolean;
  notification_push?: boolean;
  notification_sms?: boolean;
}): Promise<ServiceResponse<Profile>> {
  return updateProfile(settings);
}

export async function updatePrivacySettings(settings: {
  privacy_hide_profile?: boolean;
  public_profile?: boolean;
}): Promise<ServiceResponse<Profile>> {
  return updateProfile(settings);
}

export async function updateAccessibilitySettings(settings: {
  accessibility_font_size?: number;
  accessibility_contrast?: number;
  accessibility_screen_reader?: boolean;
}): Promise<ServiceResponse<Profile>> {
  return updateProfile(settings);
}

// Export as namespace for cleaner imports
export const profilesService = {
  getCurrentProfile,
  getProfileById,
  getAllProfiles,
  updateProfile,
  updateProfileById,
  uploadAvatar,
  getUserRoles,
  hasRole,
  isAdmin,
  updateNotificationSettings,
  updatePrivacySettings,
  updateAccessibilitySettings,
};
