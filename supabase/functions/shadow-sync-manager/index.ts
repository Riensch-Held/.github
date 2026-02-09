import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { z, readValidatedJson, HttpError } from "../_shared/validation.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-scheduler-secret",
};

const SyncActionSchema = z.object({
  action: z.enum(["list_mandants", "sync_mandant", "get_status", "configure_mapping", "run_replication"]),
  mandantId: z.string().uuid().optional(),
  mappingId: z.string().uuid().optional(),
  entityType: z.string().trim().min(1).max(80).regex(/^[a-zA-Z0-9_-]+$/).optional(),
  config: z.record(z.unknown()).optional(),
});

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const startTime = Date.now();

  try {
    // Authentication - support both JWT and Scheduler Secret
    const authHeader = req.headers.get("Authorization");
    const schedulerSecret = req.headers.get("X-Scheduler-Secret");
    const expectedSecret = Deno.env.get("SCHEDULER_SECRET");

    let isScheduler = false;
    if (schedulerSecret && schedulerSecret === expectedSecret) {
      isScheduler = true;
    } else if (!authHeader) {
      return new Response(
        JSON.stringify({ error: "Unauthorized" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Verify user is admin if not scheduler
    if (!isScheduler && authHeader) {
      const token = authHeader.replace("Bearer ", "");
      const { data: { user }, error: authError } = await supabase.auth.getUser(token);
      
      if (authError || !user) {
        return new Response(
          JSON.stringify({ error: "Invalid token" }),
          { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const { data: roleData } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", user.id)
        .eq("role", "admin")
        .single();

      if (!roleData) {
        return new Response(
          JSON.stringify({ error: "Admin access required" }),
          { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
    }

    const body = await readValidatedJson(req, SyncActionSchema);
    const { action, mandantId, mappingId, entityType, config } = body;

    console.log(`[Shadow Sync] Action: ${action}, MandantId: ${mandantId || "N/A"}`);

    let result: Record<string, unknown> = {};

    switch (action) {
      case "list_mandants": {
        const { data: mandants, error } = await supabase
          .from("shadow_mandants")
          .select("*")
          .order("is_primary", { ascending: false });

        if (error) throw error;

        // Get sync stats for each mandant
        const mandantsWithStats = await Promise.all(
          (mandants || []).map(async (m) => {
            const { count: dataCount } = await supabase
              .from("shadow_data")
              .select("*", { count: "exact", head: true })
              .eq("mandant_id", m.id);

            const { data: lastLog } = await supabase
              .from("shadow_sync_logs")
              .select("status, completed_at, records_processed")
              .eq("mandant_id", m.id)
              .order("completed_at", { ascending: false })
              .limit(1)
              .single();

            return {
              ...m,
              data_count: dataCount || 0,
              last_sync: lastLog,
            };
          })
        );

        result = { mandants: mandantsWithStats };
        break;
      }

      case "get_status": {
        // Overall shadow infrastructure status
        const { count: mandantCount } = await supabase
          .from("shadow_mandants")
          .select("*", { count: "exact", head: true });

        const { count: mappingCount } = await supabase
          .from("shadow_sync_mappings")
          .select("*", { count: "exact", head: true })
          .eq("is_active", true);

        const { count: dataCount } = await supabase
          .from("shadow_data")
          .select("*", { count: "exact", head: true });

        const { data: recentLogs } = await supabase
          .from("shadow_sync_logs")
          .select("*")
          .order("started_at", { ascending: false })
          .limit(10);

        const { data: failedSyncs } = await supabase
          .from("shadow_sync_logs")
          .select("*")
          .eq("status", "failed")
          .gte("started_at", new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString())
          .order("started_at", { ascending: false });

        result = {
          status: "operational",
          stats: {
            mandants: mandantCount || 0,
            active_mappings: mappingCount || 0,
            total_records: dataCount || 0,
            recent_failures: failedSyncs?.length || 0,
          },
          recent_logs: recentLogs || [],
          failed_syncs_24h: failedSyncs || [],
        };
        break;
      }

      case "sync_mandant": {
        if (!mandantId) {
          throw new Error("mandantId required for sync_mandant action");
        }

        // Get mandant config
        const { data: mandant, error: mandantError } = await supabase
          .from("shadow_mandants")
          .select("*")
          .eq("id", mandantId)
          .single();

        if (mandantError || !mandant) {
          throw new Error("Mandant not found");
        }

        // Get active mappings for this mandant
        const { data: mappings } = await supabase
          .from("shadow_sync_mappings")
          .select("*")
          .or(`source_mandant_id.eq.${mandantId},target_mandant_id.eq.${mandantId}`)
          .eq("is_active", true);

        // Create sync log entry
        const { data: logEntry } = await supabase
          .from("shadow_sync_logs")
          .insert({
            mandant_id: mandantId,
            sync_type: "full_sync",
            status: "running",
            details: { triggered_by: isScheduler ? "scheduler" : "manual" },
          })
          .select()
          .single();

        // Simulate sync process (in production, this would call BC API)
        const syncResults = {
          records_processed: 0,
          records_created: 0,
          records_updated: 0,
          records_failed: 0,
          entities_synced: [] as string[],
        };

        // Process each entity type based on mappings
        for (const mapping of mappings || []) {
          console.log(`[Shadow Sync] Processing mapping: ${mapping.entity_type}`);
          syncResults.entities_synced.push(mapping.entity_type);
          // In production: Call BC API, transform data, store in shadow_data
        }

        // Update log entry
        const duration = Date.now() - startTime;
        await supabase
          .from("shadow_sync_logs")
          .update({
            status: "completed",
            completed_at: new Date().toISOString(),
            duration_ms: duration,
            ...syncResults,
          })
          .eq("id", logEntry?.id);

        // Update mandant last_sync_at
        await supabase
          .from("shadow_mandants")
          .update({ last_sync_at: new Date().toISOString() })
          .eq("id", mandantId);

        result = {
          success: true,
          mandant: mandant.mandant_name,
          sync_id: logEntry?.id,
          ...syncResults,
          duration_ms: duration,
        };
        break;
      }

      case "configure_mapping": {
        if (!config) {
          throw new Error("config required for configure_mapping action");
        }

        const { source_mandant_id, target_mandant_id, entity_type, sync_direction, field_mapping, filter_criteria } = 
          config as {
            source_mandant_id: string;
            target_mandant_id: string;
            entity_type: string;
            sync_direction: string;
            field_mapping?: Record<string, string>;
            filter_criteria?: Record<string, unknown>;
          };

        const { data: mapping, error } = await supabase
          .from("shadow_sync_mappings")
          .upsert({
            source_mandant_id,
            target_mandant_id,
            entity_type,
            sync_direction,
            field_mapping: field_mapping || {},
            filter_criteria: filter_criteria || {},
            is_active: true,
          }, {
            onConflict: "source_mandant_id,target_mandant_id,entity_type",
          })
          .select()
          .single();

        if (error) throw error;

        result = { success: true, mapping };
        break;
      }

      case "run_replication": {
        // Replicate data from OnPrem shadow to analytics
        const { data: shadowMandant } = await supabase
          .from("shadow_mandants")
          .select("*")
          .eq("environment_type", "shadow")
          .single();

        if (!shadowMandant) {
          throw new Error("No shadow mandant configured");
        }

        // Get all active mappings where shadow is target
        const { data: mappings } = await supabase
          .from("shadow_sync_mappings")
          .select("*, source:source_mandant_id(mandant_name), target:target_mandant_id(mandant_name)")
          .eq("target_mandant_id", shadowMandant.id)
          .eq("is_active", true);

        const replicationResults = {
          mappings_processed: mappings?.length || 0,
          total_records: 0,
          errors: [] as string[],
        };

        // Log replication run
        await supabase.from("shadow_sync_logs").insert({
          mandant_id: shadowMandant.id,
          sync_type: "replication",
          status: "completed",
          records_processed: replicationResults.total_records,
          completed_at: new Date().toISOString(),
          duration_ms: Date.now() - startTime,
          details: replicationResults,
        });

        result = {
          success: true,
          shadow_mandant: shadowMandant.mandant_name,
          ...replicationResults,
        };
        break;
      }

      default:
        throw new Error(`Unknown action: ${action}`);
    }

    console.log(`[Shadow Sync] Completed in ${Date.now() - startTime}ms`);

    return new Response(
      JSON.stringify(result),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error) {
    if (error instanceof HttpError) {
      return new Response(
        JSON.stringify({ error: error.message, details: error.details }),
        { status: error.status, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    console.error("[Shadow Sync] Error:", error);
    return new Response(
      JSON.stringify({ error: "Processing failed" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
