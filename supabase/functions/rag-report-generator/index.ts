import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req: Request) => {
    if (req.method === 'OPTIONS') {
        return new Response(null, { headers: corsHeaders });
    }

    try {
        const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
        const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
        const lovableApiKey = Deno.env.get('LOVABLE_API_KEY') || ''; const supabase = createClient(supabaseUrl, supabaseKey);

        // Verify authentication
        const authHeader = req.headers.get('Authorization');
        const schedulerSecret = req.headers.get('X-Scheduler-Secret');
        const expectedSecret = Deno.env.get('SCHEDULER_SECRET') || '';

        const isSchedulerCall = schedulerSecret && schedulerSecret === expectedSecret;

        if (!isSchedulerCall && !authHeader) {
            throw new Error('Unauthorized');
        }

        const body = await req.json();
        const { action, templateId, query, startDate, endDate } = body;

        console.log(`[RAG-REPORT] Action: ${action}, Template: ${templateId}`);

        let result: Record<string, any> = { success: false, message: '' };

        switch (action) {
            case 'search_documents':
                result = await searchDocuments(supabase, query, lovableApiKey);
                break;

            case 'generate_report':
                result = await generateReport(supabase, templateId, startDate, endDate, lovableApiKey);
                break;

            case 'embed_documents':
                result = await embedDocuments(supabase, lovableApiKey);
                break;

            case 'list_templates':
                result = await listTemplates(supabase);
                break;

            default:
                throw new Error(`Unknown action: ${action}`);
        }

        return new Response(JSON.stringify({ success: result.success, ...result }), {
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });

    } catch (error: any) {
        console.error('[RAG-REPORT] Error:', error);
        return new Response(
            JSON.stringify({ error: (error as any)?.message ?? String(error), success: false }),
            { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
    }
});

async function searchDocuments(
    supabase: any,
    query: string,
    lovableApiKey: string
): Promise<any> {
    try {
        console.log(`[RAG-REPORT] Searching documents for: ${query}`);

        // Step 1: Generate embedding for the query using Lovable API
        const embeddingResponse = await fetch('https://api.lovable.com/embeddings', {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${lovableApiKey}`,
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                text: query,
                model: 'text-embedding-3-small',
            }),
        });

        if (!embeddingResponse.ok) {
            throw new Error(`Failed to generate embedding: ${embeddingResponse.statusText}`);
        }

        const { embedding } = await embeddingResponse.json();

        // Step 2: Search similar documents in Supabase using vector similarity
        const { data: results, error } = await supabase.rpc('search_bc_documents', {
            p_query_embedding: embedding,
            p_match_count: 10,
            p_match_threshold: 0.3,
        });

        if (error) {
            console.error('[RAG-REPORT] Search error:', error);
            throw error;
        }

        // Step 3: Log the query
        await supabase
            .from('rag_query_history')
            .insert({
                query_text: query,
                query_type: 'document_search',
                embedding: embedding,
                retrieved_documents: results || [],
                response_time_ms: 0,
            });

        return {
            success: true,
            message: `Found ${results?.length || 0} relevant documents`,
            results: results || [],
            documentCount: results?.length || 0,
        };

    } catch (error: any) {
        console.error('[RAG-REPORT] Search documents error:', error);
        throw error;
    }
}

async function generateReport(
    supabase: any,
    templateId: string,
    startDate: string,
    endDate: string,
    lovableApiKey: string
): Promise<any> {
    try {
        console.log(`[RAG-REPORT] Generating report from template: ${templateId}`);

        const startTime = Date.now();

        // Step 1: Get template
        const { data: template, error: templateError } = await supabase
            .from('rag_report_templates')
            .select('*')
            .eq('id', templateId)
            .single();

        if (templateError || !template) {
            throw new Error(`Template not found: ${templateId}`);
        }

        // Step 2: Create report record
        const { data: reportRecord, error: createError } = await supabase
            .from('rag_generated_reports')
            .insert({
                template_id: templateId,
                report_period_start: startDate,
                report_period_end: endDate,
                status: 'generating',
            })
            .select()
            .single();

        if (createError) throw createError;

        // Step 3: Retrieve relevant BC documents based on template configuration
        const { data: documents, error: docError } = await supabase.rpc('search_bc_documents', {
            p_query_embedding: await generateQueryEmbedding(template.query_template, lovableApiKey),
            p_match_count: 20,
            p_match_threshold: 0.2,
        });

        if (docError) throw docError;

        // Step 4: Generate report content using Lovable AI
        const reportContent = await generateReportContent(
            template,
            documents,
            startDate,
            endDate,
            lovableApiKey
        );

        // Step 5: Update report record with generated content
        const { error: updateError } = await supabase
            .from('rag_generated_reports')
            .update({
                status: 'completed',
                report_content: reportContent,
                generation_time_ms: Date.now() - startTime,
            })
            .eq('id', reportRecord.id);

        if (updateError) throw updateError;

        return {
            success: true,
            message: `Report generated successfully`,
            reportId: reportRecord.id,
            periodStart: startDate,
            periodEnd: endDate,
            documentCount: documents?.length || 0,
            generationTimeMs: Date.now() - startTime,
        };

    } catch (error: any) {
        console.error('[RAG-REPORT] Generate report error:', error);
        throw error;
    }
}

async function embedDocuments(
    supabase: any,
    lovableApiKey: string
): Promise<any> {
    try {
        console.log('[RAG-REPORT] Starting document embedding process');

        // This would typically fetch new documents from BC and embed them
        // For now, return a placeholder message
        return {
            success: true,
            message: 'Document embedding process started',
            documentsProcessed: 0,
            note: 'Requires BC integration credentials and document retrieval setup',
        };

    } catch (error: any) {
        console.error('[RAG-REPORT] Embed documents error:', error);
        throw error;
    }
}

async function listTemplates(supabase: any): Promise<any> {
    try {
        const { data: templates, error } = await supabase
            .from('rag_report_templates')
            .select('id, name, report_type, description, frequency, is_active')
            .eq('is_active', true)
            .order('name');

        if (error) throw error;

        return {
            success: true,
            templates: templates || [],
            count: templates?.length || 0,
        };

    } catch (error: any) {
        console.error('[RAG-REPORT] List templates error:', error);
        throw error;
    }
}

async function generateQueryEmbedding(
    query: string,
    lovableApiKey: string
): Promise<any> {
    const response = await fetch('https://api.lovable.com/embeddings', {
        method: 'POST',
        headers: {
            'Authorization': `Bearer ${lovableApiKey}`,
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            text: query,
            model: 'text-embedding-3-small',
        }),
    });

    if (!response.ok) {
        throw new Error(`Failed to generate embedding: ${response.statusText}`);
    }

    const data = await response.json();
    return data.embedding;
}

async function generateReportContent(
    template: any,
    documents: any[],
    startDate: string,
    endDate: string,
    lovableApiKey: string
): Promise<any> {
    // Prepare context from retrieved documents
    const documentContext = documents
        .map((doc: any) => `[${doc.document_type}] ${doc.document_title}: ${doc.document_content}`)
        .join('\n\n');

    const prompt = `
Generate a comprehensive ${template.report_type} report for the period ${startDate} to ${endDate}.

Based on the following retrieved documents:
${documentContext}

Report requirements:
${template.query_template}

Output format: ${template.output_format || 'json'}

Provide a detailed, professional report with:
- Executive Summary
- Key Findings
- Detailed Analysis
- Recommendations
- Conclusion
`;

    // Call Lovable AI to generate the report
    const response = await fetch('https://api.lovable.com/chat/completions', {
        method: 'POST',
        headers: {
            'Authorization': `Bearer ${lovableApiKey}`,
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            model: 'lovable-gpt-4',
            messages: [
                {
                    role: 'system',
                    content: 'You are a professional business analyst and report generator. Generate detailed, accurate reports based on provided data.',
                },
                {
                    role: 'user',
                    content: prompt,
                },
            ],
            temperature: 0.5,
            max_tokens: 4000,
        }),
    });

    if (!response.ok) {
        throw new Error(`Failed to generate report: ${response.statusText}`);
    }

    const data = await response.json();
    return {
        content: data.choices[0].message.content,
        model: data.model,
        usage: data.usage,
        generatedAt: new Date().toISOString(),
    };
}
