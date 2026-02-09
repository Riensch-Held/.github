import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.39.7';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface SyncRequest {
  scheduleId: string;
  manualTrigger?: boolean;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Authenticate user for manual triggers
    const authHeader = req.headers.get('Authorization');
    if (authHeader) {
      const token = authHeader.replace('Bearer ', '');
      const { data: { user }, error: authError } = await supabase.auth.getUser(token);
      
      if (authError || !user) {
        return new Response(JSON.stringify({ error: 'Unauthorized' }), {
          status: 401,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
    }

    const { scheduleId, manualTrigger }: SyncRequest = await req.json();

    // Get sync schedule configuration
    const { data: schedule, error: scheduleError } = await supabase
      .from('bc_sync_schedules')
      .select(`
        *,
        config:bc_odata_config(*),
        endpoint:bc_api_endpoints(*)
      `)
      .eq('id', scheduleId)
      .single();

    if (scheduleError || !schedule) {
      throw new Error('Sync schedule not found');
    }

    if (!schedule.sync_enabled && !manualTrigger) {
      return new Response(JSON.stringify({ 
        error: 'Sync is disabled',
        message: 'This sync schedule is currently disabled'
      }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    console.log(`Starting sync for schedule: ${scheduleId}, endpoint: ${schedule.endpoint.endpoint_name}`);

    const startTime = Date.now();
    let recordsSynced = 0;
    let recordsFailed = 0;

    // Build OData request
    const odataRequest = {
      configId: schedule.config_id,
      method: 'GET' as const,
      entitySet: schedule.endpoint.entity_set,
      filter: schedule.sync_filter || undefined,
      select: undefined,
      expand: undefined,
    };

    // Call OData proxy to fetch data
    const proxyResponse = await fetch(`${supabaseUrl}/functions/v1/bc-odata-proxy`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${supabaseServiceKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(odataRequest),
    });

    if (!proxyResponse.ok) {
      const error = await proxyResponse.json();
      throw new Error(`OData fetch failed: ${JSON.stringify(error)}`);
    }

    const odataResult = await proxyResponse.json();
    const entities = odataResult.value || [odataResult];

    console.log(`Fetched ${entities.length} records from BC`);

    // Sync data to Supabase
    for (const entity of entities) {
      try {
        // Extract entity ID (try common field names)
        const entityId = entity.id || entity.No || entity.Code || entity.SystemId || JSON.stringify(entity);
        
        const { error: upsertError } = await supabase
          .from('bc_synced_data')
          .upsert({
            sync_schedule_id: scheduleId,
            entity_type: schedule.endpoint.entity_set,
            entity_id: entityId,
            data: entity,
            bc_last_modified: entity.LastModifiedDateTime || entity.SystemModifiedAt || new Date().toISOString(),
            synced_at: new Date().toISOString(),
          }, {
            onConflict: 'sync_schedule_id,entity_id',
          });

        if (upsertError) {
          console.error('Failed to sync entity:', entityId, upsertError);
          recordsFailed++;
        } else {
          recordsSynced++;
        }
      } catch (error) {
        console.error('Error processing entity:', error);
        recordsFailed++;
      }
    }

    const duration = Math.floor((Date.now() - startTime) / 1000);

    // Update sync schedule
    const nextSyncAt = new Date();
    nextSyncAt.setMinutes(nextSyncAt.getMinutes() + schedule.sync_interval_minutes);

    await supabase
      .from('bc_sync_schedules')
      .update({
        last_sync_at: new Date().toISOString(),
        last_sync_status: recordsFailed > 0 ? 'partial_success' : 'success',
        last_sync_records: recordsSynced,
        next_sync_at: schedule.auto_sync ? nextSyncAt.toISOString() : null,
      })
      .eq('id', scheduleId);

    // Log to bc_api_call_logs
    await supabase.from('bc_api_call_logs').insert({
      config_id: schedule.config_id,
      endpoint_id: schedule.endpoint_id,
      method: 'GET',
      endpoint_path: schedule.endpoint.entity_set,
      response_status: 200,
      response_body: { synced: recordsSynced, failed: recordsFailed },
      duration_ms: duration * 1000,
    });

    console.log(`Sync completed: ${recordsSynced} synced, ${recordsFailed} failed, ${duration}s`);

    return new Response(JSON.stringify({
      success: true,
      recordsSynced,
      recordsFailed,
      duration,
      nextSyncAt: schedule.auto_sync ? nextSyncAt.toISOString() : null,
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('Sync error:', error);
    return new Response(JSON.stringify({
      error: error instanceof Error ? error.message : 'Unknown error',
    }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
