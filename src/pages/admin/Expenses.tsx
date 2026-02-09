import ExpensesDashboard from "@/components/admin/ExpensesDashboard";

export default function Expenses() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold mb-2">Reisekosten</h1>
        <p className="text-muted-foreground">
          Reisekostenabrechnungen prüfen und genehmigen
        </p>
      </div>
      <ExpensesDashboard />
    </div>
  );
}
