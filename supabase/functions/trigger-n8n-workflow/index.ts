import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { z, readValidatedJson, HttpError } from "../_shared/validation.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-scheduler-secret',
};

const WorkflowTriggerRequestSchema = z.object({
  workflowName: z.string().trim().min(1).max(100).regex(/^[a-zA-Z0-9_-]+$/),
  payload: z.record(z.unknown()).default({}),
});

const handler = async (req: Request): Promise<Response> => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Support both JWT and scheduler secret authentication
    const authHeader = req.headers.get('Authorization');
    const schedulerSecret = req.headers.get('X-Scheduler-Secret');
    const expectedSecret = Deno.env.get('SCHEDULER_SECRET');

    const isScheduler = schedulerSecret && schedulerSecret === expectedSecret;
    const isJWT = authHeader && authHeader.startsWith('Bearer ');

    if (!isScheduler && !isJWT) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { workflowName, payload } = await readValidatedJson(req, WorkflowTriggerRequestSchema);

    console.log(`Triggering n8n workflow: ${workflowName}`, payload);

    // Get n8n webhook URL from Supabase secrets
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Retrieve n8n configuration from database (you'll need to create a table for this)
    // For now, we'll use environment variables as fallback
    const n8nWebhookUrl = Deno.env.get('N8N_WEBHOOK_URL');
    const n8nApiKey = Deno.env.get('N8N_API_KEY');

    if (!n8nWebhookUrl) {
      console.error('N8N_WEBHOOK_URL not configured');
      return new Response(JSON.stringify({ error: 'n8n not configured' }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Construct workflow-specific webhook URL
    const webhookUrl = `${n8nWebhookUrl}/${workflowName}`;

    // Trigger n8n workflow
    const n8nHeaders: Record<string, string> = {
      'Content-Type': 'application/json',
    };

    if (n8nApiKey) {
      n8nHeaders['X-N8N-API-KEY'] = n8nApiKey;
    }

    const response = await fetch(webhookUrl, {
      method: 'POST',
      headers: n8nHeaders,
      body: JSON.stringify({
        timestamp: new Date().toISOString(),
        source: 'lovable-bc-integration',
        workflow: workflowName,
        data: payload,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('n8n workflow trigger failed:', errorText);
      throw new Error(`n8n responded with status ${response.status}`);
    }

    const result = await response.json().catch(() => ({}));

    console.log(`n8n workflow ${workflowName} triggered successfully`);

    // Log workflow execution to database
    const { error: logError } = await supabase
      .from('automation_tasks')
      .insert({
        task_type: 'workflow',
        task_name: `n8n: ${workflowName}`,
        status: 'completed',
        records_processed: 1,
        details: { workflow: workflowName, payload, result },
      });

    if (logError) {
      console.error('Failed to log workflow execution:', logError);
    }

    return new Response(JSON.stringify({ 
      success: true, 
      workflow: workflowName,
      result 
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  } catch (error) {
    if (error instanceof HttpError) {
      return new Response(JSON.stringify({ error: error.message, details: error.details }), {
        status: error.status,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    console.error('Error triggering n8n workflow:', error);
    return new Response(JSON.stringify({
      error: 'Workflow trigger failed',
      details: error instanceof Error ? error.message : String(error)
    }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
};

serve(handler);
