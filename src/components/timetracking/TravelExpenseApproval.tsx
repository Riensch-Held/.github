import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Check, X, Eye } from "lucide-react";
import { format } from "date-fns";

interface TravelExpense {
  id: string;
  user_id: string;
  expense_date: string;
  category: string;
  amount: number;
  vendor: string;
  description: string;
  status: string;
  receipt_url: string;
  receipt_storage_path: string;
  created_at: string;
  profiles: {
    full_name: string;
  } | null;
}

export default function TravelExpenseApproval() {
  const [expenses, setExpenses] = useState<TravelExpense[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedExpenses, setSelectedExpenses] = useState<Set<string>>(new Set());
  const [receiptPreview, setReceiptPreview] = useState<string | null>(null);
  const { toast } = useToast();

  useEffect(() => {
    fetchPendingExpenses();

    const channel = supabase
      .channel("travel_expenses_changes")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "travel_expenses" },
        () => {
          fetchPendingExpenses();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const fetchPendingExpenses = async () => {
    try {
      const { data: expensesData, error: expensesError } = await supabase
        .from("travel_expenses")
        .select("*")
        .eq("status", "pending")
        .order("created_at", { ascending: false });

      if (expensesError) throw expensesError;

      // Fetch profiles separately
      const userIds = [...new Set(expensesData?.map(e => e.user_id) || [])];
      const { data: profilesData, error: profilesError } = await supabase
        .from("profiles")
        .select("id, full_name")
        .in("id", userIds);

      if (profilesError) throw profilesError;

      // Merge data
      const profilesMap = new Map(profilesData?.map(p => [p.id, p]) || []);
      const mergedData = expensesData?.map(expense => ({
        ...expense,
        profiles: profilesMap.get(expense.user_id) || null,
      })) || [];

      setExpenses(mergedData as TravelExpense[]);
    } catch (error: any) {
      toast({
        title: "Fehler",
        description: "Reisekosten konnten nicht geladen werden",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelectedExpenses(new Set(expenses.map(e => e.id)));
    } else {
      setSelectedExpenses(new Set());
    }
  };

  const handleSelectExpense = (expenseId: string, checked: boolean) => {
    const newSelected = new Set(selectedExpenses);
    if (checked) {
      newSelected.add(expenseId);
    } else {
      newSelected.delete(expenseId);
    }
    setSelectedExpenses(newSelected);
  };

  const handleBulkApproval = async (status: "approved" | "rejected") => {
    if (selectedExpenses.size === 0) {
      toast({
        title: "Hinweis",
        description: "Bitte wählen Sie mindestens eine Reisekosten aus",
        variant: "destructive",
      });
      return;
    }

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      const updates = Array.from(selectedExpenses).map(expenseId =>
        supabase
          .from("travel_expenses")
          .update({
            status,
            reviewed_by: user.id,
            reviewed_at: new Date().toISOString(),
          })
          .eq("id", expenseId)
      );

      await Promise.all(updates);

      toast({
        title: "Erfolg",
        description: `${selectedExpenses.size} Reisekosten wurde(n) ${
          status === "approved" ? "genehmigt" : "abgelehnt"
        }`,
      });

      setSelectedExpenses(new Set());
      fetchPendingExpenses();
    } catch (error: any) {
      toast({
        title: "Fehler",
        description: error.message,
        variant: "destructive",
      });
    }
  };

  const handleSingleApproval = async (expenseId: string, status: "approved" | "rejected") => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      const { error } = await supabase
        .from("travel_expenses")
        .update({
          status,
          reviewed_by: user.id,
          reviewed_at: new Date().toISOString(),
        })
        .eq("id", expenseId);

      if (error) throw error;

      toast({
        title: "Erfolg",
        description: `Reisekosten wurde ${
          status === "approved" ? "genehmigt" : "abgelehnt"
        }`,
      });

      fetchPendingExpenses();
    } catch (error: any) {
      toast({
        title: "Fehler",
        description: error.message,
        variant: "destructive",
      });
    }
  };

  const viewReceipt = async (storagePath: string) => {
    if (!storagePath) {
      toast({
        title: "Hinweis",
        description: "Kein Beleg vorhanden",
      });
      return;
    }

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

  const getCategoryLabel = (category: string) => {
    const labels: Record<string, string> = {
      transport: "Transport",
      accommodation: "Unterkunft",
      meals: "Verpflegung",
      other: "Sonstiges",
    };
    return labels[category] || category;
  };

  if (loading) {
    return <div className="text-center p-4">Laden...</div>;
  }

  return (
    <>
      <Card>
        <CardHeader>
          <div className="flex justify-between items-center">
            <CardTitle>Reisekosten genehmigen</CardTitle>
            {selectedExpenses.size > 0 && (
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="default"
                  onClick={() => handleBulkApproval("approved")}
                >
                  <Check className="h-4 w-4 mr-1" />
                  {selectedExpenses.size} genehmigen
                </Button>
                <Button
                  size="sm"
                  variant="destructive"
                  onClick={() => handleBulkApproval("rejected")}
                >
                  <X className="h-4 w-4 mr-1" />
                  {selectedExpenses.size} ablehnen
                </Button>
              </div>
            )}
          </div>
        </CardHeader>
        <CardContent>
          {expenses.length === 0 ? (
            <p className="text-center text-muted-foreground">Keine ausstehenden Reisekosten</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-12">
                    <Checkbox
                      checked={selectedExpenses.size === expenses.length}
                      onCheckedChange={handleSelectAll}
                    />
                  </TableHead>
                  <TableHead>Mitarbeiter</TableHead>
                  <TableHead>Datum</TableHead>
                  <TableHead>Kategorie</TableHead>
                  <TableHead>Betrag</TableHead>
                  <TableHead>Händler</TableHead>
                  <TableHead>Beleg</TableHead>
                  <TableHead>Eingereicht</TableHead>
                  <TableHead>Aktionen</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {expenses.map((expense) => (
                  <TableRow key={expense.id}>
                    <TableCell>
                      <Checkbox
                        checked={selectedExpenses.has(expense.id)}
                        onCheckedChange={(checked) =>
                          handleSelectExpense(expense.id, checked as boolean)
                        }
                      />
                    </TableCell>
                    <TableCell>{expense.profiles?.full_name}</TableCell>
                    <TableCell>{format(new Date(expense.expense_date), "dd.MM.yyyy")}</TableCell>
                    <TableCell>{getCategoryLabel(expense.category)}</TableCell>
                    <TableCell>{expense.amount.toFixed(2)} €</TableCell>
                    <TableCell>{expense.vendor || "-"}</TableCell>
                    <TableCell>
                      {expense.receipt_storage_path ? (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => viewReceipt(expense.receipt_storage_path)}
                        >
                          <Eye className="h-4 w-4" />
                        </Button>
                      ) : (
                        "-"
                      )}
                    </TableCell>
                    <TableCell>{format(new Date(expense.created_at), "dd.MM.yyyy")}</TableCell>
                    <TableCell>
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          variant="default"
                          onClick={() => handleSingleApproval(expense.id, "approved")}
                        >
                          <Check className="h-4 w-4" />
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() => handleSingleApproval(expense.id, "rejected")}
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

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
