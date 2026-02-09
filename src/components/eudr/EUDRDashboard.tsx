import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Package, FileText, Archive, AlertTriangle, CheckCircle, Clock } from "lucide-react";

export default function EUDRDashboard() {
  const [stats, setStats] = useState({
    totalProducts: 0,
    activeDDS: 0,
    totalLots: 0,
    pendingDDS: 0,
    approvedDDS: 0,
    expiringCertificates: 0,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchStats();
  }, []);

  const fetchStats = async () => {
    try {
      const [products, dds, lots, expiring] = await Promise.all([
        supabase.from("eudr_products").select("id", { count: "exact" }),
        supabase.from("eudr_dds_statements").select("id, status", { count: "exact" }),
        supabase.from("eudr_lots").select("id", { count: "exact" }),
        supabase
          .from("eudr_lots")
          .select("id")
          .not("fsc_certificate_expiry", "is", null)
          .gte("fsc_certificate_expiry", new Date().toISOString().split("T")[0])
          .lte("fsc_certificate_expiry", new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString().split("T")[0]),
      ]);

      const pendingCount = dds.data?.filter(d => d.status === "pending").length || 0;
      const approvedCount = dds.data?.filter(d => d.status === "approved").length || 0;

      setStats({
        totalProducts: products.count || 0,
        activeDDS: dds.count || 0,
        totalLots: lots.count || 0,
        pendingDDS: pendingCount,
        approvedDDS: approvedCount,
        expiringCertificates: expiring.count || 0,
      });
    } catch (error) {
      console.error("Error fetching stats:", error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {[...Array(6)].map((_, i) => (
          <Card key={i}>
            <CardHeader className="animate-pulse">
              <div className="h-4 bg-muted rounded w-1/2"></div>
            </CardHeader>
            <CardContent>
              <div className="h-8 bg-muted rounded w-1/4"></div>
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Products</CardTitle>
            <Package className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.totalProducts}</div>
            <p className="text-xs text-muted-foreground">
              Articles with customs codes
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active DDS</CardTitle>
            <FileText className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.activeDDS}</div>
            <p className="text-xs text-muted-foreground">
              Due diligence statements
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Lots</CardTitle>
            <Archive className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.totalLots}</div>
            <p className="text-xs text-muted-foreground">
              Tracked batches
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Pending DDS</CardTitle>
            <Clock className="h-4 w-4 text-yellow-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.pendingDDS}</div>
            <p className="text-xs text-muted-foreground">
              Awaiting approval
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Approved DDS</CardTitle>
            <CheckCircle className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.approvedDDS}</div>
            <p className="text-xs text-muted-foreground">
              Ready for customs
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Expiring Certificates</CardTitle>
            <AlertTriangle className="h-4 w-4 text-orange-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.expiringCertificates}</div>
            <p className="text-xs text-muted-foreground">
              Within 90 days
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>System Information</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <h3 className="font-semibold mb-2">EUDR Compliance Overview</h3>
              <ul className="text-sm text-muted-foreground space-y-1">
                <li>• Track HS (6), CN (8), TARIC (10) codes</li>
                <li>• Manage C717 (DDS reference) and Y129 declarations</li>
                <li>• TRACES integration for geodata submissions</li>
                <li>• FSC certificate management</li>
              </ul>
            </div>
            <div>
              <h3 className="font-semibold mb-2">Key Features</h3>
              <ul className="text-sm text-muted-foreground space-y-1">
                <li>• Polygon/point geodata for plots &gt;4 hectares</li>
                <li>• Multi-shipment DDS reuse ("in excess")</li>
                <li>• Risk classification tracking</li>
                <li>• Customs clearance documentation</li>
              </ul>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
