import { FinancialReconciliation } from "@/components/bc/FinancialReconciliation";

export default function FinancialAnalysis() {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-3xl font-bold tracking-tight">Finanzanalyse & Abstimmung</h2>
        <p className="text-muted-foreground">
          KI-gestützte Analyse Ihrer Plattform-Umsätze und Gebühren
        </p>
      </div>
      <FinancialReconciliation />
    </div>
  );
}