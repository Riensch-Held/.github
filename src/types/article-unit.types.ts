/**
 * Article-Unit RAG Types
 */

export interface ArticleUnit {
  id: string;
  article_number: string;
  unit_code: string;
  gtin: string | null;
  quantity_per_unit: number | null;
  weight_g: number | null;
  packaging_type: string | null;
  packaging_code: string | null;
  packaging_description: string | null;
  is_default_unit: boolean | null;
  is_active: boolean | null;
  product_id: string | null;
  product_name: string | null;
  unit_price: number | null;
  category: string | null;
  product_description: string | null;
}

export interface ParsedSKU {
  articleNumber: string;
  unitCode: string;
}

export interface SKULookupResult {
  success: boolean;
  parsed: ParsedSKU | null;
  data: ArticleUnit | null;
  error?: string;
}

export interface BulkLookupResult {
  sku: string;
  parsed: ParsedSKU | null;
  data: ArticleUnit | null;
  error?: string;
}

export interface AIQueryResult {
  success: boolean;
  query: string;
  answer: string;
  articlesSearched: number;
}
