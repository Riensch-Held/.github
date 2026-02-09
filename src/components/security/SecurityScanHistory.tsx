import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Shield, RefreshCw, Clock, AlertTriangle, CheckCircle, XCircle } from "lucide-react";
import { format } from "date-fns";

interface ScanResult {
  id: string;
  scan_date: string;
  scan_type: string;
  total_findings: number;
  critical_findings: number;
  high_findings: number;
  medium_findings: number;
  low_findings: number;
  scan_duration_ms: number;
  findings_summary: any;
}

export const SecurityScanHistory = () => {
  const [scans, setScans] = useState<ScanResult[]>([]);
  const [loading, setLoading] = useState(true);
  const [scanning, setScanning] = useState(false);

  useEffect(() => {
    loadScanHistory();
  }, []);

  const loadScanHistory = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from("security_scan_results")
        .select("*")
        .order("scan_date", { ascending: false })
        .limit(10);

      if (error) throw error;
      setScans(data || []);
    } catch (error: any) {
      console.error("Error loading scan history:", error);
      toast.error("Failed to load scan history");
    } finally {
      setLoading(false);
    }
  };

  const runManualScan = async () => {
    try {
      setScanning(true);
      const { data: { session } } = await supabase.auth.getSession();

      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/security-scan-scheduler`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${session?.access_token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ scan_type: "manual" }),
        }
      );

      if (!response.ok) {
        throw new Error("Scan failed");
      }

      const result = await response.json();
      toast.success("Security scan completed successfully");
      
      // Reload scan history
      await loadScanHistory();
    } catch (error: any) {
      console.error("Error running manual scan:", error);
      toast.error("Failed to run security scan");
    } finally {
      setScanning(false);
    }
  };

  const getSeverityBadge = (critical: number, medium: number) => {
    if (critical > 0) {
      return <Badge variant="destructive">Critical</Badge>;
    } else if (medium > 0) {
      return <Badge className="bg-orange-500">Medium</Badge>;
    }
    return <Badge className="bg-green-500">Clear</Badge>;
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Shield className="w-5 h-5" />
              Security Scan History
            </CardTitle>
            <CardDescription>
              Automated daily scans at 2:00 AM UTC • View historical security findings
            </CardDescription>
          </div>
          <Button onClick={runManualScan} disabled={scanning}>
            <RefreshCw className={`w-4 h-4 mr-2 ${scanning ? "animate-spin" : ""}`} />
            {scanning ? "Scanning..." : "Run Manual Scan"}
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="text-center py-8 text-muted-foreground">Loading scan history...</div>
        ) : scans.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            No scans have been run yet. Run a manual scan to get started.
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date & Time</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Total Findings</TableHead>
                <TableHead className="text-right">Critical</TableHead>
                <TableHead className="text-right">Medium</TableHead>
                <TableHead className="text-right">Low</TableHead>
                <TableHead className="text-right">Duration</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {scans.map((scan) => (
                <TableRow key={scan.id}>
                  <TableCell className="font-medium">
                    <div className="flex items-center gap-2">
                      <Clock className="w-4 h-4 text-muted-foreground" />
                      {format(new Date(scan.scan_date), "MMM dd, yyyy HH:mm")}
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline">{scan.scan_type}</Badge>
                  </TableCell>
                  <TableCell>
                    {getSeverityBadge(scan.critical_findings, scan.medium_findings)}
                  </TableCell>
                  <TableCell className="text-right">
                    <span className="font-semibold">{scan.total_findings}</span>
                  </TableCell>
                  <TableCell className="text-right">
                    {scan.critical_findings > 0 ? (
                      <span className="text-red-600 font-semibold flex items-center justify-end gap-1">
                        <XCircle className="w-4 h-4" />
                        {scan.critical_findings}
                      </span>
                    ) : (
                      <span className="text-green-600 flex items-center justify-end gap-1">
                        <CheckCircle className="w-4 h-4" />
                        0
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    {scan.medium_findings > 0 ? (
                      <span className="text-orange-600 font-semibold flex items-center justify-end gap-1">
                        <AlertTriangle className="w-4 h-4" />
                        {scan.medium_findings}
                      </span>
                    ) : (
                      <span className="text-muted-foreground">0</span>
                    )}
                  </TableCell>
                  <TableCell className="text-right text-muted-foreground">
                    {scan.low_findings}
                  </TableCell>
                  <TableCell className="text-right text-muted-foreground text-sm">
                    {scan.scan_duration_ms}ms
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}

        <div className="mt-6 p-4 bg-blue-50 dark:bg-blue-950 rounded-lg border border-blue-200 dark:border-blue-800">
          <div className="flex items-start gap-3">
            <Shield className="w-5 h-5 text-blue-600 dark:text-blue-400 mt-0.5" />
            <div>
              <h4 className="font-semibold text-blue-900 dark:text-blue-100 mb-1">
                Automated Security Monitoring
              </h4>
              <p className="text-sm text-blue-700 dark:text-blue-300">
                Security scans run automatically every day at 2:00 AM UTC. Administrators will receive
                notifications if critical vulnerabilities are detected. You can also run manual scans
                at any time using the button above.
              </p>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};
