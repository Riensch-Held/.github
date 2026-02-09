import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { RefreshCw, AlertCircle, TrendingUp, DollarSign } from "lucide-react";
import { format } from "date-fns";
import { de } from "date-fns/locale";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface ReconciliationRecord {
  id: string;
  tenant_name: string;
  reconciliation_date: string;
  platform: string;
  total_sales: number;
  total_fees: number;
  net_amount: number;
  payment_status: string;
  discrepancies: any;
  reconciled_at: string | null;
  notes: string | null;
}

export default function ReconciliationDashboard() {
  const [records, setRecords] = useState<ReconciliationRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [totalReconciled, setTotalReconciled] = useState(0);
  const [totalPending, setTotalPending] = useState(0);

  useEffect(() => {
    fetchReconciliationRecords();

    const channel = supabase
      .channel('reconciliation-changes')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'reconciliation_records'
        },
        () => {
          fetchReconciliationRecords();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const fetchReconciliationRecords = async () => {
    try {
      const { data, error } = await supabase
        .from("reconciliation_records")
        .select("*")
        .order("reconciliation_date", { ascending: false })
        .limit(30);

      if (error) throw error;
      
      const reconciled = data?.filter(r => r.payment_status === "reconciled")
        .reduce((sum, r) => sum + Number(r.net_amount), 0) || 0;
      
      const pending = data?.filter(r => r.payment_status === "pending")
        .reduce((sum, r) => sum + Number(r.net_amount), 0) || 0;

      setRecords(data || []);
      setTotalReconciled(reconciled);
      setTotalPending(pending);
    } catch (error) {
      console.error("Error fetching reconciliation records:", error);
    } finally {
      setLoading(false);
    }
  };

  const getPaymentStatusBadge = (status: string) => {
    const variants: Record<string, { variant: "default" | "secondary" | "destructive" | "outline", text: string }> = {
      reconciled: { variant: "default", text: "Reconciled" },
      pending: { variant: "secondary", text: "Pending" },
      discrepancy: { variant: "destructive", text: "Discrepancy" },
      reviewed: { variant: "outline", text: "Reviewed" },
    };

    const config = variants[status] || { variant: "outline", text: status };
    return <Badge variant={config.variant}>{config.text}</Badge>;
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center py-8">
        <RefreshCw className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Total Reconciled</CardTitle>
            <TrendingUp className="h-4 w-4 text-green-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              €{totalReconciled.toLocaleString("de-DE", { minimumFractionDigits: 2 })}
            </div>
            <p className="text-xs text-muted-foreground">
              Successfully reconciled payments
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Pending Reconciliation</CardTitle>
            <DollarSign className="h-4 w-4 text-orange-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              €{totalPending.toLocaleString("de-DE", { minimumFractionDigits: 2 })}
            </div>
            <p className="text-xs text-muted-foreground">
              Awaiting reconciliation
            </p>
          </CardContent>
        </Card>
      </div>

      {records.length === 0 ? (
        <div className="text-center py-8 text-muted-foreground">
          <AlertCircle className="h-12 w-12 mx-auto mb-4 opacity-50" />
          <p>No reconciliation records found</p>
        </div>
      ) : (
        <div className="rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead>Tenant</TableHead>
                <TableHead>Platform</TableHead>
                <TableHead>Total Sales</TableHead>
                <TableHead>Fees</TableHead>
                <TableHead>Net Amount</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Reconciled</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {records.map((record) => (
                <TableRow key={record.id}>
                  <TableCell>
                    {format(new Date(record.reconciliation_date), "PP", { locale: de })}
                  </TableCell>
                  <TableCell className="font-medium">{record.tenant_name}</TableCell>
                  <TableCell>{record.platform}</TableCell>
                  <TableCell>
                    €{Number(record.total_sales).toLocaleString("de-DE", { minimumFractionDigits: 2 })}
                  </TableCell>
                  <TableCell className="text-red-600">
                    -€{Number(record.total_fees).toLocaleString("de-DE", { minimumFractionDigits: 2 })}
                  </TableCell>
                  <TableCell className="font-semibold">
                    €{Number(record.net_amount).toLocaleString("de-DE", { minimumFractionDigits: 2 })}
                  </TableCell>
                  <TableCell>{getPaymentStatusBadge(record.payment_status)}</TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {record.reconciled_at 
                      ? format(new Date(record.reconciled_at), "PP", { locale: de })
                      : "—"
                    }
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}