import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { format, differenceInHours, parseISO } from "date-fns";
import { de } from "date-fns/locale";
import { Download, Calculator, CheckCircle, XCircle, Clock, ChevronDown, User } from "lucide-react";

interface TravelExpense {
  id: string;
  expense_date: string;
  start_time: string | null;
  end_time: string | null;
  travel_purpose: string | null;
  travel_destination: string | null;
  amount: number;
  meal_allowance: number | null;
  incidental_costs: number | null;
  tax_deductible_amount: number | null;
  status: string;
  category: string;
  employee_name: string | null;
  cost_center: string | null;
  created_at: string;
}

interface ApprovalHistory {
  id: string;
  status: string;
  notes: string | null;
  created_at: string;
  approver_name: string | null;
}

// German meal allowance rates (Verpflegungspauschale)
const MEAL_ALLOWANCE_RATES = {
  fullDay: 28.00,      // 24 hours
  partialDay: 14.00,   // 8-24 hours
  shortTrip: 14.00     // < 8 hours (same as partial)
};

const calculateMealAllowance = (startTime: string | null, endTime: string | null, date: string): number => {
  if (!startTime || !endTime) return 0;
  
  try {
    const start = parseISO(`${date}T${startTime}`);
    const end = parseISO(`${date}T${endTime}`);
    const hours = differenceInHours(end, start);
    
    if (hours >= 24) return MEAL_ALLOWANCE_RATES.fullDay;
    if (hours >= 8) return MEAL_ALLOWANCE_RATES.partialDay;
    return MEAL_ALLOWANCE_RATES.shortTrip;
  } catch {
    return 0;
  }
};

export default function TravelExpenseReport() {
  const { toast } = useToast();
  const [expenses, setExpenses] = useState<TravelExpense[]>([]);
  const [loading, setLoading] = useState(true);
  const [calculating, setCalculating] = useState(false);
  const [employeeName, setEmployeeName] = useState("");
  const [costCenter, setCostCenter] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [approvalHistory, setApprovalHistory] = useState<Record<string, ApprovalHistory[]>>({});

  useEffect(() => {
    fetchExpenses();
  }, []);

  const fetchExpenses = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data: profile } = await supabase
        .from("profiles")
        .select("full_name, personnel_number")
        .eq("id", user.id)
        .single();

      if (profile) {
        setEmployeeName(profile.full_name || "");
        setCostCenter(profile.personnel_number || "");
      }

      const { data, error } = await supabase
        .from("travel_expenses")
        .select("*")
        .eq("user_id", user.id)
        .order("expense_date", { ascending: true });

      if (error) throw error;
      
      const expensesData = (data as any) || [];
      setExpenses(expensesData);

      if (expensesData.length > 0) {
        const dates = expensesData.map((e: any) => new Date(e.expense_date));
        setDateFrom(format(new Date(Math.min(...dates.map(d => d.getTime()))), "dd.MM.yyyy"));
        setDateTo(format(new Date(Math.max(...dates.map(d => d.getTime()))), "dd.MM.yyyy"));
        
        // Fetch approval history for all expenses
        await fetchApprovalHistory(expensesData.map((e: any) => e.id));
      }
    } catch (error: any) {
      toast({
        title: "Fehler",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const fetchApprovalHistory = async (expenseIds: string[]) => {
    try {
      const { data, error } = await supabase
        .from("expense_approvals")
        .select(`
          id,
          expense_id,
          status,
          notes,
          created_at,
          approver:profiles!expense_approvals_approver_id_fkey(full_name)
        `)
        .in("expense_id", expenseIds)
        .order("created_at", { ascending: true });

      if (error) throw error;

      const historyMap: Record<string, ApprovalHistory[]> = {};
      (data || []).forEach((item: any) => {
        const expenseId = item.expense_id;
        if (!historyMap[expenseId]) {
          historyMap[expenseId] = [];
        }
        historyMap[expenseId].push({
          id: item.id,
          status: item.status,
          notes: item.notes,
          created_at: item.created_at,
          approver_name: item.approver?.full_name || "Unbekannt",
        });
      });

      setApprovalHistory(historyMap);
    } catch (error: any) {
      console.error("Error fetching approval history:", error.message);
    }
  };

  const autoCalculateAllowances = async () => {
    setCalculating(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      // Calculate meal allowances for all expenses
      const updates = expenses.map(expense => {
        const mealAllowance = calculateMealAllowance(
          expense.start_time, 
          expense.end_time, 
          expense.expense_date
        );
        
        // Tax deductible amount is 25% of meal allowance per German tax law
        const taxDeductible = mealAllowance * 0.25;
        
        return {
          id: expense.id,
          meal_allowance: mealAllowance,
          tax_deductible_amount: taxDeductible
        };
      });

      // Update all expenses in database
      for (const update of updates) {
        await supabase
          .from("travel_expenses")
          .update({
            meal_allowance: update.meal_allowance,
            tax_deductible_amount: update.tax_deductible_amount
          })
          .eq("id", update.id);
      }

      // Refresh the data
      await fetchExpenses();

      toast({
        title: "Erfolgreich berechnet",
        description: "Alle Pauschalen wurden automatisch berechnet",
      });
    } catch (error: any) {
      toast({
        title: "Fehler",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setCalculating(false);
    }
  };

  const totalMealAllowance = expenses.reduce((sum, e) => sum + (e.meal_allowance || 0), 0);
  const totalTaxDeductible = expenses.reduce((sum, e) => sum + (e.tax_deductible_amount || 0), 0);
  const totalIncidental = expenses.reduce((sum, e) => sum + (e.incidental_costs || 0), 0);
  
  // Get overall approval status (all must be approved for "approved", any rejected = "rejected", otherwise "pending")
  const overallStatus = expenses.length === 0 ? 'pending' :
    expenses.some(e => e.status === 'rejected') ? 'rejected' :
    expenses.every(e => e.status === 'approved') ? 'approved' : 'pending';
  
  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'approved':
        return (
          <Badge className="bg-green-500/10 text-green-700 dark:text-green-400 border-green-500/20">
            <CheckCircle className="h-3 w-3 mr-1" />
            Genehmigt
          </Badge>
        );
      case 'rejected':
        return (
          <Badge className="bg-red-500/10 text-red-700 dark:text-red-400 border-red-500/20">
            <XCircle className="h-3 w-3 mr-1" />
            Abgelehnt
          </Badge>
        );
      default:
        return (
          <Badge className="bg-yellow-500/10 text-yellow-700 dark:text-yellow-400 border-yellow-500/20">
            <Clock className="h-3 w-3 mr-1" />
            Ausstehend
          </Badge>
        );
    }
  };

  if (loading) {
    return (
      <Card>
        <CardContent className="flex justify-center py-8">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
        </CardContent>
      </Card>
    );
  }

  const handlePrint = () => {
    window.print();
  };

  return (
    <Card className="print:shadow-none">
      <CardHeader className="border-b bg-muted/30 print:bg-white">
        <div className="flex items-center justify-between mb-4 print:hidden">
          <div className="flex items-center gap-3">
            <CardTitle className="text-2xl font-bold">Reisekosten - Abrechnung</CardTitle>
            {getStatusBadge(overallStatus)}
          </div>
          <div className="flex gap-2">
            <Button 
              onClick={autoCalculateAllowances} 
              disabled={calculating}
              variant="outline"
              size="sm"
            >
              <Calculator className="h-4 w-4 mr-2" />
              {calculating ? "Berechne..." : "Auto-Berechnung"}
            </Button>
            <Button onClick={handlePrint} variant="outline" size="sm">
              <Download className="h-4 w-4 mr-2" />
              Drucken
            </Button>
          </div>
        </div>

        <div className="hidden print:block mb-4">
          <div className="flex items-center justify-between">
            <CardTitle className="text-2xl font-bold">Reisekosten - Abrechnung</CardTitle>
            {getStatusBadge(overallStatus)}
          </div>
        </div>
        
        <div className="grid grid-cols-2 gap-6 mt-4">
          <div className="space-y-2">
            <Label htmlFor="name" className="text-sm font-semibold">Name</Label>
            <Input 
              id="name"
              value={employeeName}
              onChange={(e) => setEmployeeName(e.target.value)}
              className="bg-background"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="kst" className="text-sm font-semibold">KST</Label>
            <Input 
              id="kst"
              value={costCenter}
              onChange={(e) => setCostCenter(e.target.value)}
              className="bg-background"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-6 mt-2">
          <div className="space-y-2">
            <Label htmlFor="from" className="text-sm font-semibold">vom</Label>
            <Input 
              id="from"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="bg-background"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="to" className="text-sm font-semibold">bis</Label>
            <Input 
              id="to"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="bg-background"
            />
          </div>
        </div>
      </CardHeader>

      <CardContent className="p-0 print:p-4">
        {expenses.length === 0 ? (
          <div className="text-center py-12 text-muted-foreground print:hidden">
            <p className="text-lg font-medium">Noch keine Reisekosten</p>
            <p className="text-sm">Reichen Sie Ihre erste Abrechnung ein</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table className="print:text-xs">
              <TableHeader>
                <TableRow className="bg-muted/50 print:bg-gray-100">
                  <TableHead className="font-bold border-r border-border print:border-black print:text-[10px] print:p-1">Datum</TableHead>
                  <TableHead className="font-bold border-r border-border print:border-black min-w-[100px] print:text-[10px] print:p-1">
                    <div>Beginn</div>
                    <div>Ende</div>
                  </TableHead>
                  <TableHead className="font-bold border-r border-border print:border-black min-w-[150px] print:text-[10px] print:p-1">Reiseanlass</TableHead>
                  <TableHead className="font-bold border-r border-border print:border-black min-w-[150px] print:text-[10px] print:p-1">
                    <div>Übernachtungsort</div>
                    <div>Reiseziel</div>
                  </TableHead>
                  <TableHead className="font-bold border-r border-border print:border-black text-right print:text-[10px] print:p-1">
                    Neben-<br />kosten
                  </TableHead>
                  <TableHead className="font-bold border-r border-border print:border-black text-right bg-rose-50 print:bg-pink-100 print:text-[10px] print:p-1">
                    Verpflegungs-<br />Pauschale
                  </TableHead>
                  <TableHead className="font-bold border-r border-border print:border-black text-right bg-rose-100 print:bg-pink-200 print:text-[10px] print:p-1">
                    Steuerpfl.<br />Arbeitslohn
                  </TableHead>
                  <TableHead className="font-bold border-border print:border-black text-right bg-rose-50 print:bg-pink-100 print:text-[10px] print:p-1">
                    Sachbezugs-<br />wert
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {expenses.map((expense) => {
                  const history = approvalHistory[expense.id] || [];
                  const hasHistory = history.length > 0;

                  return (
                    <>
                      <TableRow key={expense.id} className="hover:bg-muted/30 print:hover:bg-transparent print:text-[9px]">
                        <TableCell className="border-r border-border print:border-black font-medium print:p-1">
                          <div className="flex flex-col gap-1">
                            <span>{format(new Date(expense.expense_date), "dd.MM.yyyy")}</span>
                            <span className="print:hidden">{getStatusBadge(expense.status)}</span>
                            {hasHistory && (
                              <Collapsible className="print:hidden">
                                <CollapsibleTrigger asChild>
                                  <Button variant="ghost" size="sm" className="h-6 px-2 text-xs">
                                    <ChevronDown className="h-3 w-3 mr-1" />
                                    Historie
                                  </Button>
                                </CollapsibleTrigger>
                                <CollapsibleContent className="pt-2">
                                  <div className="space-y-2 text-xs">
                                    {history.map((item) => (
                                      <div key={item.id} className="flex flex-col gap-1 p-2 bg-muted/50 rounded border">
                                        <div className="flex items-center gap-2">
                                          <User className="h-3 w-3" />
                                          <span className="font-medium">{item.approver_name}</span>
                                          {item.status === 'approved' && (
                                            <Badge className="h-5 text-[10px] bg-green-500/10 text-green-700">
                                              Genehmigt
                                            </Badge>
                                          )}
                                          {item.status === 'rejected' && (
                                            <Badge className="h-5 text-[10px] bg-red-500/10 text-red-700">
                                              Abgelehnt
                                            </Badge>
                                          )}
                                        </div>
                                        <div className="text-muted-foreground">
                                          {format(new Date(item.created_at), "dd.MM.yyyy HH:mm", { locale: de })}
                                        </div>
                                        {item.notes && (
                                          <div className="text-foreground/80 italic">"{item.notes}"</div>
                                        )}
                                      </div>
                                    ))}
                                  </div>
                                </CollapsibleContent>
                              </Collapsible>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="border-r border-border print:border-black print:p-1">
                          <div className="text-sm print:text-[9px]">{expense.start_time || "-"}</div>
                          <div className="text-sm print:text-[9px]">{expense.end_time || "-"}</div>
                        </TableCell>
                        <TableCell className="border-r border-border print:border-black text-sm print:text-[9px] print:p-1">
                          {expense.travel_purpose || "-"}
                        </TableCell>
                        <TableCell className="border-r border-border print:border-black text-sm print:text-[9px] print:p-1">
                          <div>{expense.travel_destination || "-"}</div>
                        </TableCell>
                        <TableCell className="border-r border-border print:border-black text-right font-medium print:p-1">
                          {expense.incidental_costs ? expense.incidental_costs.toFixed(2) : "-"}
                        </TableCell>
                        <TableCell className="border-r border-border print:border-black text-right font-medium bg-rose-50/50 print:bg-pink-100 print:p-1">
                          {expense.meal_allowance ? expense.meal_allowance.toFixed(2) : "-"}
                        </TableCell>
                        <TableCell className="border-r border-border print:border-black text-right font-medium bg-rose-100/50 print:bg-pink-200 print:p-1">
                          {expense.tax_deductible_amount ? expense.tax_deductible_amount.toFixed(2) : "-"}
                        </TableCell>
                        <TableCell className="border-border print:border-black text-right font-medium bg-rose-50/50 print:bg-pink-100 print:p-1">
                          -
                        </TableCell>
                      </TableRow>
                    </>
                  );
                })}
                
                {/* Summary Row */}
                <TableRow className="font-bold bg-muted/50 print:bg-gray-100 print:text-[9px]">
                  <TableCell colSpan={4} className="text-right border-r border-border print:border-black print:p-1">
                    Summe:
                  </TableCell>
                  <TableCell className="text-right border-r border-border print:border-black print:p-1">
                    {totalIncidental.toFixed(2)}
                  </TableCell>
                  <TableCell className="text-right border-r border-border print:border-black bg-rose-50 print:bg-pink-100 print:p-1">
                    {totalMealAllowance.toFixed(2)}
                  </TableCell>
                  <TableCell className="text-right border-r border-border print:border-black bg-rose-100 print:bg-pink-200 print:p-1">
                    {totalTaxDeductible.toFixed(2)}
                  </TableCell>
                  <TableCell className="text-right border-border print:border-black bg-rose-50 print:bg-pink-100 print:p-1">
                    -
                  </TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </div>
        )}

        {/* Signature Section */}
        {expenses.length > 0 && (
          <div className="mt-8 pt-6 border-t grid grid-cols-2 gap-8 print:mt-6 print:pt-4">
            <div className="space-y-4">
              <Label className="text-sm font-semibold">Unterschrift Mitarbeiter</Label>
              <div className="pt-8 border-b-2 border-foreground/30 print:pt-12"></div>
              <div className="flex justify-between text-xs text-muted-foreground print:text-[9px]">
                <span>Datum</span>
                <span>Unterschrift</span>
              </div>
            </div>
            <div className="space-y-4">
              <Label className="text-sm font-semibold">Unterschrift Vorgesetzter</Label>
              <div className="pt-8 border-b-2 border-foreground/30 print:pt-12"></div>
              <div className="flex justify-between text-xs text-muted-foreground print:text-[9px]">
                <span>Datum</span>
                <span>Unterschrift</span>
              </div>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
