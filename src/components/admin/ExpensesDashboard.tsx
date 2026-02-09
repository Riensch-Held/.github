import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Euro, TrendingUp, Clock, CheckCircle, XCircle, Eye } from "lucide-react";
import { format } from "date-fns";
import { de } from "date-fns/locale";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";

interface ExpenseStats {
  total: number;
  pending: number;
  approved: number;
  rejected: number;
  totalAmount: number;
  pendingAmount: number;
}

interface TravelExpense {
  id: string;
  user_id: string;
  expense_date: string;
  start_time: string | null;
  end_time: string | null;
  travel_purpose: string | null;
  travel_destination: string | null;
  category: string;
  amount: number;
  meal_allowance: number;
  incidental_costs: number;
  tax_deductible_amount: number;
  vendor: string;
  description: string;
  status: string;
  receipt_storage_path: string;
  created_at: string;
  profiles: {
    full_name: string;
    department: string;
  } | null;
}

export default function ExpensesDashboard() {
  const [expenses, setExpenses] = useState<TravelExpense[]>([]);
  const [stats, setStats] = useState<ExpenseStats>({
    total: 0,
    pending: 0,
    approved: 0,
    rejected: 0,
    totalAmount: 0,
    pendingAmount: 0,
  });
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [loading, setLoading] = useState(true);
  const [receiptPreview, setReceiptPreview] = useState<string | null>(null);
  const { toast } = useToast();

  useEffect(() => {
    fetchExpenses();

    // Echtzeit-Updates
    const channel = supabase
      .channel("expenses_realtime")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "travel_expenses" },
        () => {
          fetchExpenses();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const fetchExpenses = async () => {
    try {
      const { data: expensesData, error: expensesError } = await supabase
        .from("travel_expenses")
        .select("*")
        .order("created_at", { ascending: false });

      if (expensesError) throw expensesError;

      // Fetch profiles
      const userIds = [...new Set(expensesData?.map((e) => e.user_id) || [])];
      const { data: profilesData } = await supabase
        .from("profiles")
        .select("id, full_name, department")
        .in("id", userIds);

      const profilesMap = new Map(profilesData?.map((p) => [p.id, p]) || []);
      const mergedData = expensesData?.map((expense) => ({
        ...expense,
        profiles: profilesMap.get(expense.user_id) || null,
      })) || [];

      setExpenses(mergedData as TravelExpense[]);
      calculateStats(mergedData);
    } catch (error) {
      console.error("Fehler beim Laden der Ausgaben:", error);
    } finally {
      setLoading(false);
    }
  };

  const calculateStats = (data: any[]) => {
    const stats = data.reduce(
      (acc, expense) => {
        acc.total++;
        acc.totalAmount += expense.amount;
        
        if (expense.status === "pending") {
          acc.pending++;
          acc.pendingAmount += expense.amount;
        } else if (expense.status === "approved") {
          acc.approved++;
        } else if (expense.status === "rejected") {
          acc.rejected++;
        }
        
        return acc;
      },
      {
        total: 0,
        pending: 0,
        approved: 0,
        rejected: 0,
        totalAmount: 0,
        pendingAmount: 0,
      }
    );

    setStats(stats);
  };

  const filteredExpenses = expenses.filter((expense) => {
    const matchesStatus = statusFilter === "all" || expense.status === statusFilter;
    const matchesCategory = categoryFilter === "all" || expense.category === categoryFilter;
    return matchesStatus && matchesCategory;
  });

  const getCategoryLabel = (category: string) => {
    const labels: Record<string, string> = {
      transport: "Transport",
      accommodation: "Unterkunft",
      meals: "Verpflegung",
      other: "Sonstiges",
    };
    return labels[category] || category;
  };

  const getStatusBadge = (status: string) => {
    const variants: Record<string, { variant: "default" | "secondary" | "destructive"; label: string }> = {
      pending: { variant: "secondary", label: "Ausstehend" },
      approved: { variant: "default", label: "Genehmigt" },
      rejected: { variant: "destructive", label: "Abgelehnt" },
    };
    const config = variants[status] || variants.pending;
    return <Badge variant={config.variant}>{config.label}</Badge>;
  };

  const viewReceipt = async (storagePath: string) => {
    if (!storagePath) return;
    
    try {
      const { data, error } = await supabase.storage
        .from("receipts")
        .createSignedUrl(storagePath, 86400); // 24 hours
      
      if (error) throw error;
      setReceiptPreview(data.signedUrl);
    } catch (error: any) {
      toast({
        title: "Fehler",
        description: "Beleg konnte nicht geladen werden",
        variant: "destructive",
      });
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center p-8">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <>
      <div className="space-y-6">
        {/* Statistiken */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">Gesamt Ausgaben</CardTitle>
              <Euro className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.totalAmount.toFixed(2)} €</div>
              <p className="text-xs text-muted-foreground">{stats.total} Transaktionen</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">Ausstehend</CardTitle>
              <Clock className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.pendingAmount.toFixed(2)} €</div>
              <p className="text-xs text-muted-foreground">{stats.pending} zu prüfen</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">Genehmigt</CardTitle>
              <CheckCircle className="h-4 w-4 text-green-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.approved}</div>
              <p className="text-xs text-muted-foreground">Transaktionen</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">Abgelehnt</CardTitle>
              <XCircle className="h-4 w-4 text-red-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.rejected}</div>
              <p className="text-xs text-muted-foreground">Transaktionen</p>
            </CardContent>
          </Card>
        </div>

        {/* Filter und Tabelle */}
        <Card>
          <CardHeader>
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
              <div>
                <CardTitle>Alle Reisekosten</CardTitle>
                <CardDescription>Echtzeit-Übersicht aller Unternehmensaktivitäten</CardDescription>
              </div>
              <div className="flex gap-2">
                <Select value={statusFilter} onValueChange={setStatusFilter}>
                  <SelectTrigger className="w-[150px]">
                    <SelectValue placeholder="Status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Alle Status</SelectItem>
                    <SelectItem value="pending">Ausstehend</SelectItem>
                    <SelectItem value="approved">Genehmigt</SelectItem>
                    <SelectItem value="rejected">Abgelehnt</SelectItem>
                  </SelectContent>
                </Select>
                <Select value={categoryFilter} onValueChange={setCategoryFilter}>
                  <SelectTrigger className="w-[150px]">
                    <SelectValue placeholder="Kategorie" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Alle Kategorien</SelectItem>
                    <SelectItem value="transport">Transport</SelectItem>
                    <SelectItem value="accommodation">Unterkunft</SelectItem>
                    <SelectItem value="meals">Verpflegung</SelectItem>
                    <SelectItem value="other">Sonstiges</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {filteredExpenses.length === 0 ? (
              <p className="text-center text-muted-foreground py-8">Keine Ausgaben gefunden</p>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Datum</TableHead>
                      <TableHead>Beginn/Ende</TableHead>
                      <TableHead>Reiseanlass</TableHead>
                      <TableHead>Reiseziel</TableHead>
                      <TableHead>Nebenkosten</TableHead>
                      <TableHead>Verpflegungspauschale</TableHead>
                      <TableHead>Summe</TableHead>
                      <TableHead>Steuerpfl. Arbeitslohn</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Beleg</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredExpenses.map((expense) => (
                      <TableRow key={expense.id}>
                        <TableCell className="font-medium">
                          {format(new Date(expense.expense_date), "dd.MM.yyyy", { locale: de })}
                        </TableCell>
                        <TableCell>
                          {expense.start_time && expense.end_time ? (
                            <div className="text-sm">
                              <div>{expense.start_time.substring(0, 5)}</div>
                              <div>{expense.end_time.substring(0, 5)}</div>
                            </div>
                          ) : (
                            "-"
                          )}
                        </TableCell>
                        <TableCell className="max-w-[150px] truncate">
                          {expense.travel_purpose || "-"}
                        </TableCell>
                        <TableCell className="max-w-[150px] truncate">
                          {expense.travel_destination || "-"}
                        </TableCell>
                        <TableCell>{expense.incidental_costs?.toFixed(2)} €</TableCell>
                        <TableCell>{expense.meal_allowance?.toFixed(2)} €</TableCell>
                        <TableCell className="font-bold">{expense.amount.toFixed(2)} €</TableCell>
                        <TableCell className="text-red-600">
                          {expense.tax_deductible_amount?.toFixed(2)} €
                        </TableCell>
                        <TableCell>{getStatusBadge(expense.status)}</TableCell>
                        <TableCell>
                          {expense.receipt_storage_path ? (
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => viewReceipt(expense.receipt_storage_path)}
                            >
                              <Eye className="h-4 w-4" />
                            </Button>
                          ) : (
                            "-"
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Dialog open={!!receiptPreview} onOpenChange={() => setReceiptPreview(null)}>
        <DialogContent className="max-w-4xl">
          <DialogHeader>
            <DialogTitle>Beleg-Vorschau</DialogTitle>
          </DialogHeader>
          {receiptPreview && (
            <div className="flex justify-center">
              <img
                src={receiptPreview}
                alt="Receipt"
                className="max-w-full max-h-[70vh] object-contain"
              />
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
