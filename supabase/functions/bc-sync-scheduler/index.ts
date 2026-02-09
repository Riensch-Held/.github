import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.39.7';
import { z } from 'https://deno.land/x/zod@v3.22.4/mod.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Logging helper for persistent logs
async function logToDatabase(
  supabase: any,
  functionName: string,
  level: 'debug' | 'info' | 'warn' | 'error',
  message: string,
  context?: Record<string, any>,
  executionId?: string,
  durationMs?: number
) {
  try {
    await supabase.rpc('insert_edge_function_log', {
      p_function_name: functionName,
      p_log_level: level,
      p_message: message,
      p_context: context || null,
      p_execution_id: executionId || null,
      p_duration_ms: durationMs || null,
      p_user_id: null,
    });
  } catch (error) {
    console.error('Failed to write log to database:', error);
  }
}

// Validation schema for schedule records
const scheduleSchema = z.object({
  id: z.string().uuid('Invalid schedule ID'),
  endpoint_id: z.string().uuid('Invalid endpoint ID').nullable(),
  config_id: z.string().uuid('Invalid config ID').nullable(),
});

Deno.serve(async (req) => {
  const executionId = crypto.randomUUID();
  const startTime = Date.now();
  
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
  const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const supabase = createClient(supabaseUrl, supabaseServiceKey);

  try {
    // Note: This function has verify_jwt = false in config.toml
    // It's called by Supabase cron jobs which cannot send custom headers
    // Security is handled by the internal Supabase infrastructure

    await logToDatabase(supabase, 'bc-sync-scheduler', 'info', 'BC Sync Scheduler started', {}, executionId);

    const now = new Date().toISOString();
    const { data: schedules, error: schedulesError } = await supabase
      .from('bc_sync_schedules')
      .select('id, endpoint_id, config_id')
      .eq('sync_enabled', true)
      .eq('auto_sync', true)
      .lte('next_sync_at', now);

    if (schedulesError) {
      await logToDatabase(supabase, 'bc-sync-scheduler', 'error', 'Failed to fetch schedules', { error: schedulesError.message }, executionId);
      throw new Error('Failed to fetch sync schedules');
    }

    if (!schedules || schedules.length === 0) {
      await logToDatabase(supabase, 'bc-sync-scheduler', 'info', 'No schedules due', {}, executionId, Date.now() - startTime);
      return new Response(JSON.stringify({ message: 'No schedules due', schedulesChecked: 0 }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Validate all schedule records
    const validSchedules = [];
    for (const schedule of schedules) {
      const validation = scheduleSchema.safeParse(schedule);
      if (!validation.success) {
        await logToDatabase(supabase, 'bc-sync-scheduler', 'warn', 'Invalid schedule record', { scheduleId: schedule.id, errors: validation.error.errors }, executionId);
        continue;
      }
      validSchedules.push(validation.data);
    }

    if (validSchedules.length === 0) {
      await logToDatabase(supabase, 'bc-sync-scheduler', 'info', 'No valid schedules found', { schedulesChecked: schedules.length }, executionId, Date.now() - startTime);
      return new Response(JSON.stringify({ 
        message: 'No valid schedules found', 
        schedulesChecked: schedules.length 
      }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    await logToDatabase(supabase, 'bc-sync-scheduler', 'info', `Processing ${validSchedules.length} sync schedules`, { count: validSchedules.length }, executionId);

    const syncPromises = validSchedules.map(async (schedule) => {
      try {
        const response = await fetch(`${supabaseUrl}/functions/v1/bc-sync-data`, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${supabaseServiceKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ scheduleId: schedule.id, manualTrigger: false }),
        });

        const result = await response.json();
        return { scheduleId: schedule.id, success: response.ok, result };
      } catch (error) {
        return { scheduleId: schedule.id, success: false, error: String(error) };
      }
    });

    const results = await Promise.all(syncPromises);
    const successCount = results.filter(r => r.success).length;
    const failedCount = results.length - successCount;

    // Send alert if there are any failures
    if (failedCount > 0) {
      const failedResults = results.filter(r => !r.success);
      await logToDatabase(supabase, 'bc-sync-scheduler', 'error', `${failedCount} sync jobs failed`, { failedResults }, executionId);

      try {
        // Trigger n8n workflow for BC sync failure
        await fetch(`${supabaseUrl}/functions/v1/trigger-n8n-workflow`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${supabaseServiceKey}`,
          },
          body: JSON.stringify({
            workflowName: 'bc-sync-failure',
            payload: {
              failedCount,
              totalCount: results.length,
              failedResults,
              timestamp: new Date().toISOString(),
            },
          }),
        }).catch(err => console.error('Failed to trigger n8n workflow:', err));

        // Also send email alert
        await fetch(`${supabaseUrl}/functions/v1/send-bc-sync-alert`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${supabaseServiceKey}`,
          },
          body: JSON.stringify({
            syncType: 'scheduled',
            entityType: 'multiple',
            errorMessage: `${failedCount} von ${results.length} Sync-Jobs fehlgeschlagen`,
            shopName: 'Finum Shop Europe',
          }),
        });

        // Log the alert using SECURITY DEFINER function
        await supabase.rpc('insert_api_call_log', {
          p_method: 'SCHEDULER_ALERT',
          p_endpoint_path: '/bc-sync-scheduler',
          p_response_status: 500,
          p_response_body: { failedCount, total: results.length },
          p_error_message: `Scheduler failed: ${failedCount}/${results.length} jobs`,
        });
      } catch (alertError) {
        await logToDatabase(supabase, 'bc-sync-scheduler', 'error', 'Failed to send scheduler failure alert', { error: String(alertError) }, executionId);
      }
    } else {
      await logToDatabase(supabase, 'bc-sync-scheduler', 'info', 'All sync jobs completed successfully', { successCount }, executionId, Date.now() - startTime);
    }

    return new Response(JSON.stringify({
      success: true,
      schedulesProcessed: validSchedules.length,
      successCount,
      failedCount,
      results,
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    await logToDatabase(supabase, 'bc-sync-scheduler', 'error', 'Critical scheduler error', { error: errorMessage }, executionId, Date.now() - startTime);

    // Send alert for critical scheduler error
    try {
      await fetch(`${Deno.env.get('SUPABASE_URL')}/functions/v1/send-bc-sync-alert`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')}`,
        },
        body: JSON.stringify({
          syncType: 'scheduled',
          entityType: 'scheduler',
          errorMessage: 'Scheduler kritischer Fehler aufgetreten',
          shopName: 'Finum Shop Europe',
        }),
      });
    } catch (alertError) {
      console.error('Failed to send critical scheduler error alert:', alertError);
    }

    return new Response(JSON.stringify({
      error: 'Scheduler failed',
    }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});