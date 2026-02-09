import { SubsidiaryInvoiceGenerator } from "@/components/bc/SubsidiaryInvoiceGenerator";

export default function SubsidiaryBilling() {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-3xl font-bold tracking-tight">Tochterunternehmen-Abrechnung</h2>
        <p className="text-muted-foreground">
          Erstellen Sie monatliche Rechnungen für 1-2-3 Filter GmbH und Finum North America Corp
        </p>
      </div>
      <SubsidiaryInvoiceGenerator />
    </div>
  );
}
