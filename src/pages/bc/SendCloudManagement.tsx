import { SendCloudDashboard } from "@/components/bc/SendCloudDashboard";

export default function SendCloudManagement() {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-3xl font-bold tracking-tight">SendCloud Versandverwaltung</h2>
        <p className="text-muted-foreground">
          Verwalten Sie Ihre Sendungen und Labels über SendCloud
        </p>
      </div>
      <SendCloudDashboard />
    </div>
  );
}