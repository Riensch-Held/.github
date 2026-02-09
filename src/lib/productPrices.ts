// Product pricing - fetched from database catalog
// Fallback to static prices if database unavailable

export interface ProductPrice {
  articleNumber: string;
  name: string;
  unitPrice: number;
  category: string;
}

// Static fallback prices (synced with product_pricing_catalog table)
export const PRODUCT_PRICES: Record<string, ProductPrice> = {
  '420.15.00': { articleNumber: '420.15.00', name: 'finum TEABAR', unitPrice: 1.18, category: 'Tea Accessories' },
  '420.21.12': { articleNumber: '420.21.12', name: 'aromatreu M 24er UKT', unitPrice: 1.18, category: 'Tea Accessories' },
  '420.55.00': { articleNumber: '420.55.00', name: 'finum cup+stick', unitPrice: 1.18, category: 'Tea Accessories' },
  '420.57.20': { articleNumber: '420.57.20', name: 'flip XS', unitPrice: 1.18, category: 'Flip Series' },
  '420.59.20': { articleNumber: '420.59.20', name: 'flip 12er Tray', unitPrice: 1.18, category: 'Flip Series' },
  '420.67.00': { articleNumber: '420.67.00', name: 'flip L braun', unitPrice: 1.18, category: 'Flip Series' },
  '420.69.00': { articleNumber: '420.69.00', name: 'flip XL', unitPrice: 1.08, category: 'Flip Series' },
  '420.72.12': { articleNumber: '420.72.12', name: 'flip L weiß, Tray', unitPrice: 1.18, category: 'Flip Series' },
  '420.74.00': { articleNumber: '420.74.00', name: 'finum L 40er', unitPrice: 0.78, category: 'Finum Series' },
  '420.84.00': { articleNumber: '420.84.00', name: 'Teacup Set', unitPrice: 2.70, category: 'Tea Sets' },
  '420.88.00': { articleNumber: '420.88.00', name: 'finum TEACUP', unitPrice: 1.50, category: 'Tea Accessories' },
  '420.90.00': { articleNumber: '420.90.00', name: 'One cup', unitPrice: 0.80, category: 'Tea Accessories' },
  '420.94.00': { articleNumber: '420.94.00', name: 'One Cup Set', unitPrice: 2.70, category: 'Tea Sets' },
  '420.94.36': { articleNumber: '420.94.36', name: 'finum tea Cup + Stick', unitPrice: 1.18, category: 'Tea Accessories' },
  '420.94.50': { articleNumber: '420.94.50', name: 'One Cup Set Amazon', unitPrice: 2.70, category: 'Tea Sets' },
  '420.95.00': { articleNumber: '420.95.00', name: 'Cold Brew', unitPrice: 2.40, category: 'Brewing' },
  '425.30.00': { articleNumber: '425.30.00', name: 'topholder', unitPrice: 1.09, category: 'Accessories' },
  '425.50.10': { articleNumber: '425.50.10', name: '4 Clips', unitPrice: 1.09, category: 'Accessories' },
  '430.00.00': { articleNumber: '430.00.00', name: 'finum sticks', unitPrice: 0.86, category: 'Tea Accessories' },
  '426.40.00': { articleNumber: '426.40.00', name: 'finum click', unitPrice: 1.09, category: 'Accessories' },
  '424.35.00': { articleNumber: '424.35.00', name: 'Horeca System', unitPrice: 4.36, category: 'Horeca' },
  '424.60.00': { articleNumber: '424.60.00', name: 'Tea Glass System, BLACK', unitPrice: 4.21, category: 'Glass Systems' },
  '424.60.06': { articleNumber: '424.60.06', name: 'Tea Glass System, BLUE', unitPrice: 4.21, category: 'Glass Systems' },
  '424.65.00': { articleNumber: '424.65.00', name: 'Hot Glas System 130ml', unitPrice: 3.91, category: 'Glass Systems' },
  '424.65.01': { articleNumber: '424.65.01', name: 'Hot Glas solo 130ml', unitPrice: 2.32, category: 'Glass Systems' },
  '424.66.01': { articleNumber: '424.66.01', name: 'Hot Glas solo 200ml', unitPrice: 2.46, category: 'Glass Systems' },
  '424.67.00': { articleNumber: '424.67.00', name: 'Hot Glas System 200ml', unitPrice: 4.79, category: 'Glass Systems' },
  '424.69.00': { articleNumber: '424.69.00', name: 'Bistro System', unitPrice: 5.00, category: 'Glass Systems' },
  '424.74.00': { articleNumber: '424.74.00', name: 'Smart Brew 180ml', unitPrice: 5.08, category: 'Brewing' },
  '424.84.00': { articleNumber: '424.84.00', name: 'Smart Brew 320ml', unitPrice: 5.67, category: 'Brewing' },
  '427.00.00': { articleNumber: '427.00.00', name: 'Tea Warmer', unitPrice: 4.36, category: 'Accessories' },
  '421.40.00': { articleNumber: '421.40.00', name: 'Floating M', unitPrice: 2.17, category: 'Brewing' },
  '421.41.00': { articleNumber: '421.41.00', name: 'Floating L', unitPrice: 2.31, category: 'Brewing' },
  '421.50.00': { articleNumber: '421.50.00', name: 'best M', unitPrice: 2.17, category: 'Brewing' },
  '421.56.00': { articleNumber: '421.56.00', name: 'best M, blau', unitPrice: 2.17, category: 'Brewing' },
  '421.08.10': { articleNumber: '421.08.10', name: 'Brewing Basket Set', unitPrice: 3.71, category: 'Brewing' },
  '421.60.00': { articleNumber: '421.60.00', name: 'best L', unitPrice: 2.31, category: 'Brewing' },
  '422.16.00': { articleNumber: '422.16.00', name: 'coffe sprinter', unitPrice: 4.35, category: 'Coffee' },
  '422.60.00': { articleNumber: '422.60.00', name: 'coffe star #4', unitPrice: 2.60, category: 'Coffee' },
  '423.10.00': { articleNumber: '423.10.00', name: 'Coffee filters #2', unitPrice: 0.77, category: 'Coffee Filters' },
  '423.16.00': { articleNumber: '423.16.00', name: 'Coffee filters #4', unitPrice: 0.77, category: 'Coffee Filters' },
  '440.10.10': { articleNumber: '440.10.10', name: 'LTT Transparent', unitPrice: 5.81, category: 'Special' },
  '418.00.00': { articleNumber: '418.00.00', name: 'B&F Schwarz', unitPrice: 11.60, category: 'Special' },
  '428.30.22': { articleNumber: '428.30.22', name: 'TC 0.8 EDS', unitPrice: 10.46, category: 'Tea Containers' },
  '428.32.00': { articleNumber: '428.32.00', name: 'TC 0.8 Grün', unitPrice: 8.69, category: 'Tea Containers' },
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
