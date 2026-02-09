/**
 * Services Index
 * Central export point for all service modules
 */

// Export all services
export { shopifyService } from './shopify.service';
export { sendcloudService } from './sendcloud.service';
export { bcService } from './bc.service';
export { notificationsService } from './notifications.service';
export { profilesService } from './profiles.service';
export { articleUnitService } from './article-unit.service';

// Export API utilities
export {
  createSuccessResponse,
  createErrorResponse,
  createServiceError,
  invokeEdgeFunction,
  subscribeToTable,
  getCurrentUser,
  getCurrentUserId,
  requireAuth,
  type ServiceResponse,
  type ServiceError,
  type PaginationParams,
  type PaginatedResponse,
} from './api';

// Re-export types for convenience
export type * from '@/types';
