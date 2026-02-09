import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface SecurityFinding {
  id: string;
  internal_id: string;
  name: string;
  level: string;
  description: string;
  ignore: boolean;
}

interface ScanResult {
  total: number;
  critical: number;
  high: number;
  medium: number;
  low: number;
  findings: SecurityFinding[];
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
  const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const supabase = createClient(SUPABASE_URL!, SUPABASE_SERVICE_ROLE_KEY!);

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
    const startTime = Date.now();
    console.log("Starting scheduled security scan...");

    // Perform security scan by analyzing the codebase
    // This is a simplified version - in production you'd integrate with actual security scanning tools
    const scanResult: ScanResult = {
      total: 0,
      critical: 0,
      high: 0,
      medium: 0,
      low: 0,
      findings: [],
    };

    // Check for common vulnerabilities:
    // 1. Exposed secrets in code
    // 2. Missing input validation
    // 3. Insecure authentication patterns
    // 4. SQL injection risks
    // 5. XSS vulnerabilities

    // For now, we'll query existing security findings from the database
    // In a full implementation, this would run actual security checks
    
    // Count findings by severity
    const { data: findings, error: findingsError } = await supabase
      .from("security_findings")
      .select("*")
      .eq("ignore", false);

    if (findingsError) {
      console.error("Error fetching findings:", findingsError);
    } else if (findings) {
      scanResult.findings = findings as SecurityFinding[];
      scanResult.total = findings.length;
      
      findings.forEach((finding: SecurityFinding) => {
        switch (finding.level) {
          case "error":
            scanResult.critical++;
            break;
          case "warn":
            scanResult.medium++;
            break;
          case "info":
            scanResult.low++;
            break;
        }
      });
    }

    const scanDuration = Date.now() - startTime;

    // Store scan results
    const { error: insertError } = await supabase
      .from("security_scan_results")
      .insert({
        scan_type: "scheduled",
        total_findings: scanResult.total,
        critical_findings: scanResult.critical,
        high_findings: 0, // We don't have a "high" level in our system
        medium_findings: scanResult.medium,
        low_findings: scanResult.low,
        findings_summary: {
          findings: scanResult.findings.map(f => ({
            id: f.internal_id,
            name: f.name,
            level: f.level,
          })),
        },
        scan_duration_ms: scanDuration,
      });

    if (insertError) {
      console.error("Error storing scan results:", insertError);
    }

    // Send notification to admins if there are critical findings
    if (scanResult.critical > 0) {
      console.log(`Found ${scanResult.critical} critical security issues`);
      
      // Get admin users
      const { data: adminRoles } = await supabase
        .from("user_roles")
        .select("user_id")
        .eq("role", "admin");

      if (adminRoles && adminRoles.length > 0) {
        // Send notifications to each admin
        for (const admin of adminRoles) {
          try {
            await supabase.functions.invoke("send-notification", {
              body: {
                userId: admin.user_id,
                title: "⚠️ Critical Security Issues Detected",
                message: `Automated security scan found ${scanResult.critical} critical and ${scanResult.medium} medium severity issues that require immediate attention.`,
                type: "security_alert",
              },
            });
          } catch (notifyError) {
            console.error("Error sending notification:", notifyError);
          }
        }
      }
    }

    console.log(
      `Security scan completed in ${scanDuration}ms. Found ${scanResult.total} issues (${scanResult.critical} critical, ${scanResult.medium} medium, ${scanResult.low} low)`
    );

    return new Response(
      JSON.stringify({
        success: true,
        scan_date: new Date().toISOString(),
        duration_ms: scanDuration,
        summary: {
          total: scanResult.total,
          critical: scanResult.critical,
          medium: scanResult.medium,
          low: scanResult.low,
        },
      }),
      {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (error: any) {
    console.error("Security scan error:", error);
    return new Response(
      JSON.stringify({ 
        success: false,
        error: "Security scan failed",
      }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
