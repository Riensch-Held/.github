// Product pricing - fetched from database catalog
// Fallback to static prices if database unavailable

export interface ProductPrice {
  articleNumber: string;
  name: string;
  unitPrice: number;
  category: string;
}

// Static fallback prices (synced with product_pricing_catalog table)
// All 42 STK prices from Preisliste 123.csv
export const PRODUCT_PRICES: Record<string, ProductPrice> = {
  '440.10.10': { articleNumber: '440.10.10', name: 'finum LOOK TOUCH TASTE', unitPrice: 5.81, category: 'Special' },
  '428.30.22': { articleNumber: '428.30.22', name: 'finum TEA CONTROL 0.8 SCHWARZ', unitPrice: 10.46, category: 'Tea Containers' },
  '428.32.00': { articleNumber: '428.32.00', name: 'finum TEA CONTROL 0.8 apfelgrün', unitPrice: 8.69, category: 'Tea Containers' },
  '418.00.00': { articleNumber: '418.00.00', name: 'finum BLOOM AND FLOW', unitPrice: 11.60, category: 'Special' },
  '427.00.00': { articleNumber: '427.00.00', name: 'finum POT WARMER', unitPrice: 4.36, category: 'Accessories' },
  '424.65.00': { articleNumber: '424.65.00', name: 'finum HOT GLASS SYSTEM 130 ml', unitPrice: 3.91, category: 'Glass Systems' },
  '424.67.00': { articleNumber: '424.67.00', name: 'finum HOT GLASS SYSTEM 200 ml', unitPrice: 4.79, category: 'Glass Systems' },
  '424.69.00': { articleNumber: '424.69.00', name: 'finum BISTRO SYSTEM', unitPrice: 4.79, category: 'Glass Systems' },
  '424.60.00': { articleNumber: '424.60.00', name: 'finum TEA GLASS SYSTEM schwarz', unitPrice: 4.21, category: 'Glass Systems' },
  '424.60.06': { articleNumber: '424.60.06', name: 'finum TEA GLASS SYSTEM blau', unitPrice: 4.21, category: 'Glass Systems' },
  '424.74.00': { articleNumber: '424.74.00', name: 'finum SMART BREW SYSTEM 180 ml', unitPrice: 5.08, category: 'Brewing' },
  '424.84.00': { articleNumber: '424.84.00', name: 'finum SMART BREW SYSTEM 320 ml', unitPrice: 5.67, category: 'Brewing' },
  '424.35.00': { articleNumber: '424.35.00', name: 'finum HORECA SYSTEM 250ml', unitPrice: 4.36, category: 'Horeca' },
  '421.40.00': { articleNumber: '421.40.00', name: 'finum FLOATING BASKET M', unitPrice: 2.17, category: 'Brewing' },
  '421.41.00': { articleNumber: '421.41.00', name: 'finum FLOATING BASKET L', unitPrice: 2.31, category: 'Brewing' },
  '421.50.00': { articleNumber: '421.50.00', name: 'finum BREWING BASKET M', unitPrice: 2.17, category: 'Brewing' },
  '421.60.00': { articleNumber: '421.60.00', name: 'finum BREWING BASKET L', unitPrice: 2.31, category: 'Brewing' },
  '421.08.10': { articleNumber: '421.08.10', name: 'finum BREWING BASKET SET M', unitPrice: 3.71, category: 'Brewing' },
  '422.60.00': { articleNumber: '422.60.00', name: 'finum COFFEE STAR Gr. 4', unitPrice: 2.60, category: 'Coffee' },
  '422.16.00': { articleNumber: '422.16.00', name: 'finum COFFEE SPRINTER', unitPrice: 4.35, category: 'Coffee' },
  '420.95.00': { articleNumber: '420.95.00', name: 'finum COLDBREW 60', unitPrice: 2.40, category: 'Brewing' },
  '420.90.00': { articleNumber: '420.90.00', name: 'finum ONECUP Kaffeefilter', unitPrice: 0.80, category: 'Tea Accessories' },
  '420.94.00': { articleNumber: '420.94.00', name: 'finum ONECUP SET 60', unitPrice: 2.70, category: 'Tea Sets' },
  '420.84.00': { articleNumber: '420.84.00', name: 'finum TEACUP SET', unitPrice: 2.70, category: 'Tea Sets' },
  '420.88.00': { articleNumber: '420.88.00', name: 'finum TEACUP + Bambusstick', unitPrice: 1.50, category: 'Tea Accessories' },
  '420.94.36': { articleNumber: '420.94.36', name: 'finum TEACUP + Filter Stick', unitPrice: 1.18, category: 'Tea Accessories' },
  '420.15.00': { articleNumber: '420.15.00', name: 'finum TEABAR M', unitPrice: 1.18, category: 'Tea Accessories' },
  '420.55.00': { articleNumber: '420.55.00', name: 'finum 100 TEA FILTERS Cup Size', unitPrice: 1.18, category: 'Tea Accessories' },
  '420.57.20': { articleNumber: '420.57.20', name: 'finum TEA FILTERS XS', unitPrice: 1.18, category: 'Flip Series' },
  '420.59.20': { articleNumber: '420.59.20', name: 'finum TEA FILTERS S', unitPrice: 1.18, category: 'Flip Series' },
  '420.21.12': { articleNumber: '420.21.12', name: 'finum 100 TEA FILTERS Med', unitPrice: 1.18, category: 'Tea Accessories' },
  '420.74.00': { articleNumber: '420.74.00', name: 'finum 40 TEA FILTERS L', unitPrice: 0.78, category: 'Finum Series' },
  '420.72.12': { articleNumber: '420.72.12', name: 'finum 100 TEAFLIP L', unitPrice: 1.18, category: 'Flip Series' },
  '420.67.00': { articleNumber: '420.67.00', name: 'finum 100 TEA FILTERS L braun', unitPrice: 1.18, category: 'Flip Series' },
  '420.69.00': { articleNumber: '420.69.00', name: 'finum 60 TEA FILTERS XL', unitPrice: 1.08, category: 'Flip Series' },
  '423.10.00': { articleNumber: '423.10.00', name: 'finum FILTER No. 2', unitPrice: 0.77, category: 'Coffee Filters' },
  '423.16.00': { articleNumber: '423.16.00', name: 'finum FILTER No. 4', unitPrice: 0.77, category: 'Coffee Filters' },
  '420.20.21': { articleNumber: '420.20.21', name: 'finum CHANGEFILTER', unitPrice: 1.48, category: 'Tea Accessories' },
  '430.00.00': { articleNumber: '430.00.00', name: 'finum 4 FILTER STICKS', unitPrice: 0.86, category: 'Tea Accessories' },
  '425.50.10': { articleNumber: '425.50.10', name: 'finum CLIPS', unitPrice: 1.09, category: 'Accessories' },
  '425.30.00': { articleNumber: '425.30.00', name: 'finum TOP HOLDER', unitPrice: 1.09, category: 'Accessories' },
  '426.40.00': { articleNumber: '426.40.00', name: 'finum TEA CLICK', unitPrice: 1.09, category: 'Accessories' },
};

// Cache for database prices
let dbPriceCache: Record<string, ProductPrice> | null = null;
let cacheTimestamp = 0;
const CACHE_TTL = 5 * 60 * 1000; // 5 minutes

// Fetch prices from database
export const fetchProductPricesFromDB = async (): Promise<Record<string, ProductPrice>> => {
  try {
    const response = await fetch(
      `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/product-pricing-rag`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'all' }),
      }
    );
    
    if (!response.ok) throw new Error('Failed to fetch prices');
    
    const data = await response.json();
    const prices: Record<string, ProductPrice> = {};
    
    for (const p of data.products || []) {
      prices[p.article_number] = {
        articleNumber: p.article_number,
        name: p.product_name,
        unitPrice: parseFloat(p.unit_price),
        category: p.category || 'Sonstige',
      };
    }
    
    dbPriceCache = prices;
    cacheTimestamp = Date.now();
    return prices;
  } catch (error) {
    console.warn('Failed to fetch DB prices, using static fallback:', error);
    return PRODUCT_PRICES;
  }
};

// Get price for an article - checks DB cache first, then static fallback
export const getProductPrice = (articleNumber: string): number => {
  const normalized = articleNumber?.trim().replace(/-/g, '.');
  
  // Check DB cache if valid
  if (dbPriceCache && Date.now() - cacheTimestamp < CACHE_TTL) {
    if (dbPriceCache[normalized]) {
      return dbPriceCache[normalized].unitPrice;
    }
  }
  
  // Fallback to static prices
  return PRODUCT_PRICES[normalized]?.unitPrice || 0;
};

// Get product info
export const getProductInfo = (articleNumber: string): ProductPrice | null => {
  const normalized = articleNumber?.trim().replace(/-/g, '.');
  
  // Check DB cache if valid
  if (dbPriceCache && Date.now() - cacheTimestamp < CACHE_TTL) {
    if (dbPriceCache[normalized]) {
      return dbPriceCache[normalized];
    }
  }
  
  // Fallback to static prices
  return PRODUCT_PRICES[normalized] || null;
};

// Parse SKU from Shopify line item to extract article number
export const extractArticleNumber = (sku: string | null | undefined): string | null => {
  if (!sku) return null;
  // Match patterns like "420.15.00" or "420-15-00"
  const match = sku.match(/(\d{3}[.\-]\d{2}[.\-]\d{2})/);
  return match ? match[1].replace(/-/g, '.') : null;
};

// AI-powered product search
export const aiProductSearch = async (query: string): Promise<string> => {
  try {
    const response = await fetch(
      `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/product-pricing-rag`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'ai-query', query }),
      }
    );
    
    if (!response.ok) throw new Error('AI query failed');
    
    const data = await response.json();
    return data.answer || 'Keine Antwort erhalten';
  } catch (error) {
    console.error('AI product search error:', error);
    return 'Fehler bei der Produktsuche';
  }
};
