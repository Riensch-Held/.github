import VacationManagement from "@/components/admin/VacationManagement";

export default function Vacation() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold mb-2">Urlaubsverwaltung</h1>
        <p className="text-muted-foreground">
          Urlaubsanträge verwalten und genehmigen
        </p>
      </div>
      <VacationManagement />
    </div>
  );
}
