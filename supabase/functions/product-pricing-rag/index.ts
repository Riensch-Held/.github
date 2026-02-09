import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface ProductPricing {
  article_number: string;
  product_name: string;
  unit_price: number;
  category: string;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const lovableApiKey = Deno.env.get('LOVABLE_API_KEY');

    const supabase = createClient(supabaseUrl, supabaseServiceKey);
    
    const { query, action } = await req.json();

    // Fetch all products from catalog for RAG context
    const { data: products, error: productsError } = await supabase
      .from('product_pricing_catalog')
      .select('article_number, product_name, unit_price, category')
      .eq('is_active', true)
      .order('article_number');

    if (productsError) {
      console.error('Error fetching products:', productsError);
      throw new Error('Failed to fetch product catalog');
    }

    // Action: lookup - Direct price lookup by article number
    if (action === 'lookup') {
      const articleNumber = query?.trim();
      const product = products?.find(p => 
        p.article_number === articleNumber || 
        p.article_number.replace(/\./g, '-') === articleNumber?.replace(/\./g, '-')
      );
      
      return new Response(JSON.stringify({
        success: true,
        product: product || null,
        found: !!product,
      }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Action: search - Fuzzy search by name or partial article number
    if (action === 'search') {
      const searchTerm = query?.toLowerCase().trim();
      const matches = products?.filter(p => 
        p.product_name.toLowerCase().includes(searchTerm) ||
        p.article_number.includes(searchTerm) ||
        p.category?.toLowerCase().includes(searchTerm)
      ) || [];
      
      return new Response(JSON.stringify({
        success: true,
        products: matches,
        count: matches.length,
      }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Action: all - Return all products
    if (action === 'all') {
      return new Response(JSON.stringify({
        success: true,
        products: products || [],
        count: products?.length || 0,
      }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Action: ai-query - Use AI for natural language queries
    if (action === 'ai-query' && lovableApiKey) {
      // Build context from product catalog
      const catalogContext = products?.map(p => 
        `Art.-Nr. ${p.article_number}: ${p.product_name} | Preis: €${p.unit_price.toFixed(2)} | Kategorie: ${p.category || 'Sonstige'}`
      ).join('\n');

      const systemPrompt = `Du bist ein Produktpreisassistent für Riensch & Held GmbH & Co. KG.
Du hast Zugriff auf den folgenden Produktkatalog mit Artikelnummern und Preisen:

${catalogContext}

Beantworte Fragen zu Produktpreisen, suche nach Produkten, und hilf bei der Kalkulation.
Antworte auf Deutsch und gib immer die Artikelnummer und den genauen Preis an.
Wenn du ein Produkt nicht findest, sage das ehrlich.`;

      const aiResponse = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${lovableApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: 'google/gemini-2.5-flash',
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: query },
          ],
        }),
      });

      if (!aiResponse.ok) {
        const status = aiResponse.status;
        if (status === 429) {
          return new Response(JSON.stringify({ error: 'Rate limit exceeded. Please try again later.' }), {
            status: 429,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        }
        if (status === 402) {
          return new Response(JSON.stringify({ error: 'Payment required. Please add credits.' }), {
            status: 402,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        }
        throw new Error('AI query failed');
      }

      const aiData = await aiResponse.json();
      const answer = aiData.choices?.[0]?.message?.content || 'Keine Antwort erhalten';

      return new Response(JSON.stringify({
        success: true,
        answer,
        catalogSize: products?.length || 0,
      }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Action: bulk-lookup - Look up multiple article numbers at once
    if (action === 'bulk-lookup') {
      const articleNumbers = Array.isArray(query) ? query : [];
      const results: Record<string, ProductPricing | null> = {};
      
      for (const artNr of articleNumbers) {
        const normalized = artNr?.trim().replace(/-/g, '.');
        const product = products?.find(p => p.article_number === normalized);
        results[artNr] = product || null;
      }
      
      return new Response(JSON.stringify({
        success: true,
        results,
        found: Object.values(results).filter(Boolean).length,
        notFound: Object.values(results).filter(v => !v).length,
      }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    return new Response(JSON.stringify({ 
      error: 'Invalid action. Use: lookup, search, all, ai-query, or bulk-lookup' 
    }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  } catch (error) {
    console.error('Product pricing RAG error:', error);
    return new Response(JSON.stringify({ 
      error: 'Request failed',
      details: error instanceof Error ? error.message : 'Unknown error',
    }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
