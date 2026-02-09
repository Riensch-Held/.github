import NotificationsOverview from "@/components/admin/NotificationsOverview";

export default function Notifications() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold mb-2">Alle Anträge</h1>
        <p className="text-muted-foreground">
          Übersicht aller offenen Anträge und Benachrichtigungen
        </p>
      </div>
      <NotificationsOverview />
    </div>
  );
}
