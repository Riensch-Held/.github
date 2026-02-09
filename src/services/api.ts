/**
 * Base API utilities for service layer
 * Provides consistent error handling, response types, and Supabase abstractions
 */
import { supabase } from "@/integrations/supabase/client";

// ============= Response Types =============
export interface ServiceResponse<T> {
  data: T | null;
  error: ServiceError | null;
  success: boolean;
}

export interface ServiceError {
  message: string;
  code?: string;
  details?: unknown;
}

export interface PaginationParams {
  page?: number;
  limit?: number;
}

export interface PaginatedResponse<T> extends ServiceResponse<T[]> {
  pagination: {
    page: number;
    limit: number;
    total?: number;
    hasMore: boolean;
  };
}

// ============= Error Handling =============
export function createServiceError(error: unknown): ServiceError {
  if (error instanceof Error) {
    return {
      message: error.message,
      code: 'UNKNOWN_ERROR',
      details: error,
    };
  }
  
  if (typeof error === 'object' && error !== null) {
    const err = error as Record<string, unknown>;
    return {
      message: (err.message as string) || 'An unknown error occurred',
      code: (err.code as string) || 'UNKNOWN_ERROR',
      details: err,
    };
  }
  
  return {
    message: String(error),
    code: 'UNKNOWN_ERROR',
  };
}

export function createSuccessResponse<T>(data: T): ServiceResponse<T> {
  return {
    data,
    error: null,
    success: true,
  };
}

export function createErrorResponse<T>(error: unknown): ServiceResponse<T> {
  return {
    data: null,
    error: createServiceError(error),
    success: false,
  };
}

// ============= Auth Helpers =============
export async function getCurrentUser() {
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) {
    return null;
  }
  return user;
}

export async function getCurrentUserId(): Promise<string | null> {
  const user = await getCurrentUser();
  return user?.id || null;
}

export async function requireAuth(): Promise<string> {
  const userId = await getCurrentUserId();
  if (!userId) {
    throw new Error('Authentication required');
  }
  return userId;
}

// ============= Edge Function Helpers =============
export async function invokeEdgeFunction<T>(
  functionName: string,
  body?: Record<string, unknown>
): Promise<ServiceResponse<T>> {
  try {
    const { data, error } = await supabase.functions.invoke(functionName, {
      body,
    });

    if (error) {
      return createErrorResponse<T>(error);
    }

    return createSuccessResponse<T>(data as T);
  } catch (error) {
    return createErrorResponse<T>(error);
  }
}

// ============= Realtime Helpers =============
export type RealtimeCallback<T> = (payload: T) => void;
export type RealtimeEvent = 'INSERT' | 'UPDATE' | 'DELETE' | '*';

export function subscribeToTable<T>(
  tableName: string,
  callback: RealtimeCallback<T>,
  event: RealtimeEvent = '*'
) {
  const channel = supabase
    .channel(`${tableName}-changes`)
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    .on('postgres_changes' as any, {
      event,
      schema: 'public',
      table: tableName,
    }, (payload: { new: Record<string, unknown> }) => callback(payload.new as T))
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}

// ============= Query Helpers =============
export function calculateOffset(page: number, limit: number): number {
  return (page - 1) * limit;
}

// Re-export supabase for services that need direct access
export { supabase };
