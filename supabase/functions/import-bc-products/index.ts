import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.39.7';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface ProductUnit {
  articleNumber: string;
  unitCode: string;
  quantityPerUnit: number;
  quantityRounding: number;
  length: number;
  width: number;
  height: number;
  volume: number;
  weight: number;
  gtin: string;
  packagingType?: string;
  packagingCode?: string;
}

interface ProductData {
  articleNumber: string;
  units: ProductUnit[];
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const shopifyAccessToken = Deno.env.get('SHOPIFY_ACCESS_TOKEN')!;
    
    const supabase = createClient(supabaseUrl, supabaseServiceKey);
    
    const { products } = await req.json() as { products: ProductData[] };

    const results = {
      success: [] as string[],
      errors: [] as { articleNumber: string; error: string }[],
    };

    for (const productData of products) {
      try {
        // Create or update product in Shopify Admin API
        const shopifyProduct = await createShopifyProduct(
          productData,
          shopifyAccessToken
        );

        // Store product in Supabase products table
        const { data: product, error: productError } = await supabase
          .from('products')
          .upsert({
            article_number: productData.articleNumber,
            bc_item_id: productData.articleNumber,
            name: `Artikel ${productData.articleNumber}`,
            is_active: true,
            synced_at: new Date().toISOString(),
          }, {
            onConflict: 'article_number',
            ignoreDuplicates: false,
          })
          .select()
          .single();

        if (productError) throw productError;

        // Store all units in product_units table
        for (const unit of productData.units) {
          const { error: unitError } = await supabase
            .from('product_units')
            .upsert({
              product_id: product.id,
              article_number: productData.articleNumber,
              unit_code: unit.unitCode,
              quantity_per_unit: unit.quantityPerUnit,
              quantity_rounding_precision: unit.quantityRounding,
              length_cm: unit.length,
              width_cm: unit.width,
              height_cm: unit.height,
              volume_cm3: unit.volume,
              weight_g: unit.weight,
              gtin: unit.gtin,
              packaging_type: unit.packagingType,
              packaging_code: unit.packagingCode,
              packaging_description: getPackagingDescription(unit.unitCode),
              is_default_unit: unit.unitCode === 'VKT M', // Medium is default
              is_active: true,
            }, {
              onConflict: 'article_number,unit_code',
              ignoreDuplicates: false,
            });

          if (unitError) throw unitError;
        }

        results.success.push(productData.articleNumber);
      } catch (error) {
        console.error(`Error processing ${productData.articleNumber}:`, error);
        results.errors.push({
          articleNumber: productData.articleNumber,
          error: error instanceof Error ? error.message : String(error),
        });
      }
    }

    return new Response(JSON.stringify(results), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('Import error:', error);
    return new Response(JSON.stringify({ 
      error: error instanceof Error ? error.message : String(error) 
    }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});

async function createShopifyProduct(
  productData: ProductData,
  accessToken: string
): Promise<any> {
  const shopifyDomain = 'riensch-und-held-a23w8.myshopify.com';
  const apiVersion = '2025-07';
  
  // Create variants for each unit
  const variants = productData.units.map(unit => ({
    option1: getPackagingDescription(unit.unitCode),
    sku: `${productData.articleNumber}-${unit.unitCode}`,
    barcode: unit.gtin,
    weight: unit.weight / 1000, // Convert grams to kg
    weight_unit: 'kg',
    inventory_management: 'shopify',
    inventory_policy: 'deny',
  }));

  const product = {
    product: {
      title: `Artikel ${productData.articleNumber}`,
      body_html: `Business Central Artikel ${productData.articleNumber}`,
      vendor: 'Riensch und Held',
      product_type: 'Paper Products',
      tags: ['bc-import', productData.articleNumber],
      variants,
      options: [
        {
          name: 'Verpackungsgröße',
          values: productData.units.map(u => getPackagingDescription(u.unitCode)),
        },
      ],
    },
  };

  const response = await fetch(
    `https://${shopifyDomain}/admin/api/${apiVersion}/products.json`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Shopify-Access-Token': accessToken,
      },
      body: JSON.stringify(product),
    }
  );

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Shopify API error: ${error}`);
  }

  return await response.json();
}

function getPackagingDescription(unitCode: string): string {
  const descriptions: Record<string, string> = {
    'VKT L': 'Großpackung (Large)',
    'VKT M': 'Mittelpackung (Medium)',
    'VKT S': 'Kleinpackung (Small)',
  };
  return descriptions[unitCode] || unitCode;
}
