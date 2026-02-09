import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.39.7';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const REPORT_TYPE_LABELS: Record<string, string> = {
  ustva: 'Umsatzsteuervoranmeldung (UStVA)',
  pnl: 'Gewinn- und Verlustrechnung (P&L)',
  balance_sheet: 'Bilanz',
};

const DEFAULT_SETTINGS = {
  cadence: 'monthly',
  historicalMonths: 12,
};

type SupportedReportType = 'ustva' | 'pnl' | 'balance_sheet';

type ReportingAction = 'ingest' | 'generate';

interface DocumentInput {
  title?: string;
  content: string;
  source?: string;
  documentUri?: string;
  periodStart?: string;
  periodEnd?: string;
  metadata?: Record<string, any>;
}

const chunkText = (text: string, size = 1200, overlap = 200): string[] => {
  const normalized = text.replace(/\s+/g, ' ').trim();
  if (normalized.length === 0) return [];

  const chunks: string[] = [];
  let start = 0;

  while (start < normalized.length) {
    const end = Math.min(start + size, normalized.length);
    chunks.push(normalized.slice(start, end));
    start = end - overlap;
    if (start < 0) start = 0;
    if (end === normalized.length) break;
  }

  return chunks;
};

const createEmbedding = async (text: string, apiKey: string): Promise<number[]> => {
  const response = await fetch('https://ai.gateway.lovable.dev/v1/embeddings', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: 'text-embedding-3-small',
      input: [text],
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Embedding API error: ${errorText}`);
  }

  const data = await response.json();
  return data.data?.[0]?.embedding || [];
};

const validateReportType = (reportType: string): reportType is SupportedReportType => {
  return ['ustva', 'pnl', 'balance_sheet'].includes(reportType);
};

const getNextRunAt = (cadence: string) => {
  const now = new Date();
  switch (cadence) {
    case 'weekly':
      now.setDate(now.getDate() + 7);
      break;
    case 'quarterly':
      now.setMonth(now.getMonth() + 3);
      break;
    case 'yearly':
      now.setFullYear(now.getFullYear() + 1);
      break;
    default:
      now.setMonth(now.getMonth() + 1);
  }
  return now.toISOString();
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    const lovableApiKey = Deno.env.get('LOVABLE_API_KEY');

    if (!supabaseUrl || !supabaseServiceKey) {
      throw new Error('Supabase environment not configured');
    }

    if (!lovableApiKey) {
      throw new Error('LOVABLE_API_KEY not configured');
    }

    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const token = authHeader.replace('Bearer ', '');
    const { data: userData, error: authError } = await supabase.auth.getUser(token);

    if (authError || !userData.user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const body = await req.json();
    const action: ReportingAction = body.action;
    const configId: string = body.configId;
    const reportType: string = body.reportType;

    if (!validateReportType(reportType)) {
      return new Response(JSON.stringify({ error: 'Unsupported report type' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (!configId) {
      return new Response(JSON.stringify({ error: 'configId is required' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (action === 'ingest') {
      const documents: DocumentInput[] = Array.isArray(body.documents) ? body.documents : [];

      if (!documents.length) {
        return new Response(JSON.stringify({ error: 'No documents provided for ingestion' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      let totalChunks = 0;

      for (const document of documents) {
        if (!document.content?.trim()) {
          throw new Error('Document content is required');
        }

        const { data: insertedDoc, error: insertError } = await supabase
          .from('bc_report_documents')
          .insert({
            config_id: configId,
            report_type: reportType,
            title: document.title || 'BC Report Source',
            source: document.source,
            document_uri: document.documentUri,
            period_start: document.periodStart,
            period_end: document.periodEnd,
            content: document.content,
            metadata: document.metadata || {},
            created_by: userData.user.id,
          })
          .select()
          .single();

        if (insertError || !insertedDoc) {
          throw new Error('Failed to store report document');
        }

        const chunks = chunkText(document.content);
        totalChunks += chunks.length;

        for (const chunk of chunks) {
          const embedding = await createEmbedding(chunk, lovableApiKey);

          await supabase.from('bc_report_embeddings').insert({
            document_id: insertedDoc.id,
            config_id: configId,
            report_type: reportType,
            chunk,
            metadata: {
              title: document.title,
              source: document.source,
              period_start: document.periodStart,
              period_end: document.periodEnd,
              ...document.metadata,
            },
            embedding,
          });
        }
      }

      return new Response(
        JSON.stringify({
          success: true,
          documentsIngested: documents.length,
          chunksCreated: totalChunks,
          reportType: REPORT_TYPE_LABELS[reportType],
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (action === 'generate') {
      const query: string = body.query || '';
      const cadence: string = body.cadence || DEFAULT_SETTINGS.cadence;
      const historicalMonths: number = body.historicalMonths ?? DEFAULT_SETTINGS.historicalMonths;
      const periodStart: string | undefined = body.periodStart;
      const periodEnd: string | undefined = body.periodEnd;

      const { data: existingSettings } = await supabase
        .from('bc_reporting_settings')
        .select('*')
        .eq('config_id', configId)
        .eq('report_type', reportType)
        .maybeSingle();

      const settingsToPersist = {
        config_id: configId,
        report_type: reportType,
        cadence: cadence || existingSettings?.cadence || DEFAULT_SETTINGS.cadence,
        historical_months: historicalMonths ?? existingSettings?.historical_months ?? DEFAULT_SETTINGS.historicalMonths,
        is_active: true,
        last_run_at: new Date().toISOString(),
        next_run_at: getNextRunAt(cadence || existingSettings?.cadence || DEFAULT_SETTINGS.cadence),
      };

      const { data: persistedSettings, error: settingsError } = await supabase
        .from('bc_reporting_settings')
        .upsert(settingsToPersist, { onConflict: 'config_id,report_type' })
        .select()
        .single();

      if (settingsError) {
        throw new Error('Failed to store reporting settings');
      }

      const reportingPrompt = query ||
        `Erstelle einen priorisierten ${REPORT_TYPE_LABELS[reportType]} Bericht. Zeitraum: ${periodStart || 'nicht angegeben'} bis ${periodEnd || 'nicht angegeben'}. ` +
        `Nutze historische Daten der letzten ${settingsToPersist.historical_months} Monate.`;

      const queryEmbedding = await createEmbedding(reportingPrompt, lovableApiKey);

      const { data: matches, error: matchError } = await supabase.rpc('match_bc_report_chunks', {
        query_embedding: queryEmbedding,
        match_count: 12,
        filter_config: configId,
        filter_report_type: reportType,
      });

      if (matchError) {
        throw new Error('Failed to retrieve report context');
      }

      const context = (matches || []).map((match: any, idx: number) => (
        `#${idx + 1} (${(match.similarity * 100).toFixed(2)}%): ${match.chunk}\nMeta: ${JSON.stringify(match.metadata || {})}`
      )).join('\n---\n');

      const aiResponse = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${lovableApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: 'google/gemini-2.5-flash',
          temperature: 0.2,
          response_format: { type: 'json_object' },
          messages: [
            {
              role: 'system',
              content: `Du bist ein Reporting-Agent für Microsoft Business Central. Generiere prägnante, prüfbare Finanzberichte für ${REPORT_TYPE_LABELS[reportType]}. ` +
                `Fokussiere UStVA, GuV/P&L oder Bilanz je nach Typ. Nutze bereitgestellte Kontexte und verweise auf zugrundeliegende Dokumente. ` +
                `Gib ein JSON mit Feldern: report_type, summary, key_figures (array mit name, value, source), compliance_notes, recommendations, context_used.`
            },
            {
              role: 'user',
              content: `Reporting-Anfrage: ${reportingPrompt}\n` +
                `Aktuelle Kadenz: ${settingsToPersist.cadence}. Historische Tiefe: ${settingsToPersist.historical_months} Monate.\n` +
                `Zeitraum: ${periodStart || 'unbekannt'} bis ${periodEnd || 'unbekannt'}.\n` +
                `Kontext:\n${context || 'Kein Kontext gefunden. Formuliere generische Leitplanken, aber markiere fehlende Daten.'}`,
            },
          ],
        }),
      });

      if (!aiResponse.ok) {
        const errorText = await aiResponse.text();
        throw new Error(`AI generation failed: ${errorText}`);
      }

      const aiPayload = await aiResponse.json();
      const reportContent = aiPayload.choices?.[0]?.message?.content || '';
      const parsedReport = (() => {
        try {
          return JSON.parse(reportContent);
        } catch (_err) {
          return { raw: reportContent };
        }
      })();

      return new Response(
        JSON.stringify({
          success: true,
          reportType: REPORT_TYPE_LABELS[reportType],
          settings: persistedSettings,
          report: parsedReport,
          retrievedContext: matches || [],
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    return new Response(JSON.stringify({ error: 'Unsupported action' }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('BC reporting agent error:', error);
    return new Response(JSON.stringify({
      error: error instanceof Error ? error.message : 'Internal server error',
    }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
