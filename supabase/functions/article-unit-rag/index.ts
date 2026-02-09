import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface ArticleUnit {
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

// Parse Shopify/SendCloud SKU format to extract article number and unit code
// DB Unit codes: VKT L, VKT M, VKT S (L=Large, M=Medium, S=Small)
function parseShopifySKU(sku: string): { articleNumber: string; unitCode: string } | null {
  if (!sku) return null;
  
  const trimmed = sku.trim();
  
  // Format 1: "604207212 M" or "604205920 L" (9-digit article + space + unit)
  const simpleFormat = trimmed.match(/^(\d{9})\s+([A-Za-z]+)$/);
  if (simpleFormat) {
    const articleNumber = simpleFormat[1];
    const unitShortcut = simpleFormat[2].toUpperCase();
    return { articleNumber, unitCode: mapUnitCode(unitShortcut) };
  }
  
  // Format 2: "63/421.60.00 S" or "60/420.57.20" (German format with optional suffix)
  const germanWithSuffix = trimmed.match(/^(\d{2})\/(\d{3})\.(\d{2})\.(\d{2})\s*([A-Za-z]+)?$/);
  if (germanWithSuffix) {
    const articleNumber = germanWithSuffix[1] + germanWithSuffix[2] + germanWithSuffix[3] + germanWithSuffix[4];
    const unitShortcut = germanWithSuffix[5]?.toUpperCase() || 'M'; // Default to M
    return { articleNumber, unitCode: mapUnitCode(unitShortcut) };
  }
  
  // Format 3: Pure 9-digit number
  const pureNumber = trimmed.match(/^(\d{9})$/);
  if (pureNumber) {
    return { articleNumber: pureNumber[1], unitCode: 'VKT M' };
  }
  
  return null;
}

// Map unit shortcuts to database unit codes
function mapUnitCode(shortcut: string): string {
  const map: Record<string, string> = {
    'L': 'VKT L',
    'M': 'VKT M',
    'S': 'VKT S',
    'STK': 'VKT M',  // STK (Stück) defaults to M
    'ST': 'VKT M',
    'STUECK': 'VKT M',
  };
  return map[shortcut] || 'VKT M';
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const { action, ...params } = await req.json();
    console.log(`Article-Unit RAG action: ${action}`, params);

    let result: any;

    switch (action) {
      case 'lookup-by-sku': {
        // Parse SKU and lookup article/unit combination
        const parsed = parseShopifySKU(params.sku);
        if (!parsed) {
          result = { success: false, error: 'Invalid SKU format', parsed: null };
          break;
        }

        const { data, error } = await supabase
          .from('article_unit_full_info')
          .select('*')
          .eq('article_number', parsed.articleNumber)
          .eq('unit_code', parsed.unitCode)
          .maybeSingle();

        if (error) throw error;
        result = { success: true, parsed, data };
        break;
      }

      case 'lookup-by-gtin': {
        const { data, error } = await supabase
          .from('article_unit_full_info')
          .select('*')
          .eq('gtin', params.gtin)
          .maybeSingle();

        if (error) throw error;
        result = { success: true, data };
        break;
      }

      case 'lookup-by-article': {
        const { data, error } = await supabase
          .from('article_unit_full_info')
          .select('*')
          .eq('article_number', params.articleNumber);

        if (error) throw error;
        result = { success: true, data, count: data?.length || 0 };
        break;
      }

      case 'search': {
        // Fuzzy search by article number or product name
        const searchTerm = params.query?.toLowerCase() || '';
        
        const { data, error } = await supabase
          .from('article_unit_full_info')
          .select('*')
          .or(`article_number.ilike.%${searchTerm}%,product_name.ilike.%${searchTerm}%`)
          .limit(50);

        if (error) throw error;
        result = { success: true, data, count: data?.length || 0 };
        break;
      }

      case 'bulk-lookup': {
        // Lookup multiple SKUs at once
        const skus: string[] = params.skus || [];
        const results: any[] = [];

        for (const sku of skus) {
          const parsed = parseShopifySKU(sku);
          if (parsed) {
            const { data } = await supabase
              .from('article_unit_full_info')
              .select('*')
              .eq('article_number', parsed.articleNumber)
              .eq('unit_code', parsed.unitCode)
              .maybeSingle();
            
            results.push({ sku, parsed, data });
          } else {
            results.push({ sku, parsed: null, data: null, error: 'Invalid SKU format' });
          }
        }

        result = { success: true, results, count: results.length };
        break;
      }

      case 'get-all-combinations': {
        const { data, error } = await supabase
          .from('article_unit_full_info')
          .select('*')
          .order('article_number');

        if (error) throw error;
        result = { success: true, data, count: data?.length || 0 };
        break;
      }

      case 'ai-query': {
        // Natural language query using Lovable AI
        const query = params.query;
        
        // First, get all article data for context
        const { data: articles, error } = await supabase
          .from('article_unit_full_info')
          .select('*')
          .limit(200);

        if (error) throw error;

        // Build context for AI
        const articleContext = articles?.map(a => 
          `${a.article_number} (${a.unit_code}): ${a.product_name || 'N/A'}, GTIN: ${a.gtin || 'N/A'}, Preis: ${a.unit_price ? `€${a.unit_price}` : 'N/A'}, Verpackung: ${a.packaging_description || a.packaging_type || 'N/A'}`
        ).join('\n');

        const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
        if (!LOVABLE_API_KEY) {
          result = { success: false, error: 'AI not configured' };
          break;
        }

        const aiResponse = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${LOVABLE_API_KEY}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            model: 'google/gemini-2.5-flash',
            messages: [
              {
                role: 'system',
                content: `Du bist ein Experte für Artikel und Produktdaten bei Riensch & Held. 
Beantworte Fragen zu Artikeln, Einheiten, GTINs und Preisen auf Deutsch.
Verfügbare Artikel:\n${articleContext}`
              },
              { role: 'user', content: query }
            ],
          }),
        });

        if (!aiResponse.ok) {
          const errText = await aiResponse.text();
          console.error('AI error:', errText);
          result = { success: false, error: 'AI query failed' };
          break;
        }

        const aiData = await aiResponse.json();
        const answer = aiData.choices?.[0]?.message?.content || 'Keine Antwort';

        result = { 
          success: true, 
          query, 
          answer,
          articlesSearched: articles?.length || 0 
        };
        break;
      }

      default:
        result = { success: false, error: `Unknown action: ${action}` };
    }

    return new Response(JSON.stringify(result), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('Article-Unit RAG error:', error);
    return new Response(JSON.stringify({ 
      success: false, 
      error: error instanceof Error ? error.message : 'Unknown error' 
    }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
