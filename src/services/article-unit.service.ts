/**
 * Article-Unit RAG Service
 * Provides SKU parsing and article/unit combination lookups
 */
import {
  supabase,
  createSuccessResponse,
  createErrorResponse,
  invokeEdgeFunction,
  type ServiceResponse,
} from './api';
import type {
  ArticleUnit,
  SKULookupResult,
  BulkLookupResult,
  AIQueryResult,
} from '@/types/article-unit.types';

// Parse Shopify SKU format locally (for client-side use)
export function parseShopifySKU(sku: string): { articleNumber: string; unitCode: string } | null {
  if (!sku) return null;
  
  // Format 1: "604207212 M" (article number + space + unit code)
  const spaceMatch = sku.match(/^(\d+)\s+([A-Z]+)$/i);
  if (spaceMatch) {
    return { articleNumber: spaceMatch[1], unitCode: spaceMatch[2].toUpperCase() };
  }
  
  // Format 2: "60/420.57.20" (article number with dots/slashes)
  const dotMatch = sku.match(/^(\d+\/?\d*\.?\d+\.?\d*)$/);
  if (dotMatch) {
    const normalized = dotMatch[1].replace(/[\/\.]/g, '');
    return { articleNumber: normalized, unitCode: 'ST' };
  }
  
  // Format 3: Pure number (article number only)
  const pureNumber = sku.match(/^(\d+)$/);
  if (pureNumber) {
    return { articleNumber: pureNumber[1], unitCode: 'ST' };
  }
  
  return null;
}

// Lookup article by SKU via Edge Function
export async function lookupBySKU(sku: string): Promise<ServiceResponse<SKULookupResult>> {
  return invokeEdgeFunction('article-unit-rag', { action: 'lookup-by-sku', sku });
}

// Lookup article by GTIN
export async function lookupByGTIN(gtin: string): Promise<ServiceResponse<ArticleUnit | null>> {
  return invokeEdgeFunction('article-unit-rag', { action: 'lookup-by-gtin', gtin });
}

// Lookup all units for an article number
export async function lookupByArticle(articleNumber: string): Promise<ServiceResponse<ArticleUnit[]>> {
  return invokeEdgeFunction('article-unit-rag', { action: 'lookup-by-article', articleNumber });
}

// Search articles by query
export async function searchArticles(query: string): Promise<ServiceResponse<ArticleUnit[]>> {
  return invokeEdgeFunction('article-unit-rag', { action: 'search', query });
}

// Bulk lookup multiple SKUs
export async function bulkLookup(skus: string[]): Promise<ServiceResponse<BulkLookupResult[]>> {
  return invokeEdgeFunction('article-unit-rag', { action: 'bulk-lookup', skus });
}

// Get all article/unit combinations
export async function getAllCombinations(): Promise<ServiceResponse<ArticleUnit[]>> {
  return invokeEdgeFunction('article-unit-rag', { action: 'get-all-combinations' });
}

// AI-powered natural language query
export async function aiQuery(query: string): Promise<ServiceResponse<AIQueryResult>> {
  return invokeEdgeFunction('article-unit-rag', { action: 'ai-query', query });
}

// Direct database query (for faster local lookups)
export async function getArticleUnitsFromDB(): Promise<ServiceResponse<ArticleUnit[]>> {
  try {
    const { data, error } = await supabase
      .from('article_unit_full_info')
      .select('*')
      .eq('is_active', true)
      .order('article_number');

    if (error) throw error;
    return createSuccessResponse(data as ArticleUnit[]);
  } catch (error) {
    return createErrorResponse(error);
  }
}

// Export as namespace
export const articleUnitService = {
  parseShopifySKU,
  lookupBySKU,
  lookupByGTIN,
  lookupByArticle,
  searchArticles,
  bulkLookup,
  getAllCombinations,
  aiQuery,
  getArticleUnitsFromDB,
};
