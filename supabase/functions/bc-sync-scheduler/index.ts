import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.39.7';
import { z } from 'https://deno.land/x/zod@v3.22.4/mod.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Validation schema for schedule records
const scheduleSchema = z.object({
  id: z.string().uuid('Invalid schedule ID'),
  endpoint_id: z.string().uuid('Invalid endpoint ID').nullable(),
  config_id: z.string().uuid('Invalid config ID').nullable(),
});

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Verify scheduler authentication
    const schedulerSecret = req.headers.get('X-Scheduler-Secret');
    const expectedSecret = Deno.env.get('SCHEDULER_SECRET');
    
    if (!schedulerSecret || schedulerSecret !== expectedSecret) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    console.log('BC Sync Scheduler running...');

    const now = new Date().toISOString();
    const { data: schedules, error: schedulesError } = await supabase
      .from('bc_sync_schedules')
      .select('id, endpoint_id, config_id')
      .eq('sync_enabled', true)
      .eq('auto_sync', true)
      .lte('next_sync_at', now);

    if (schedulesError) {
      console.error('Failed to fetch schedules:', schedulesError);
      throw new Error('Failed to fetch sync schedules');
    }

    if (!schedules || schedules.length === 0) {
      return new Response(JSON.stringify({ message: 'No schedules due', schedulesChecked: 0 }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Validate all schedule records
    const validSchedules = [];
    for (const schedule of schedules) {
      const validation = scheduleSchema.safeParse(schedule);
      if (!validation.success) {
        console.error(`Invalid schedule record:`, validation.error);
        continue;
      }
      validSchedules.push(validation.data);
    }

    if (validSchedules.length === 0) {
      return new Response(JSON.stringify({ 
        message: 'No valid schedules found', 
        schedulesChecked: schedules.length 
      }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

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
      try {
        const failedResults = results.filter(r => !r.success);

        // Trigger n8n workflow for BC sync failure
        await fetch(`${supabaseUrl}/functions/v1/trigger-n8n-workflow`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Scheduler-Secret': expectedSecret || '',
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

        // Log the alert to API logs
        await supabase.from('bc_api_call_logs').insert({
          method: 'SCHEDULER_ALERT',
          endpoint_path: '/bc-sync-scheduler',
          response_status: 500,
          response_body: { failedCount, total: results.length },
          error_message: `Scheduler failed: ${failedCount}/${results.length} jobs`,
        });
      } catch (alertError) {
        console.error('Failed to send scheduler failure alert:', alertError);
      }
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
