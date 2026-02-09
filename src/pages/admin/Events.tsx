import EventManagement from "@/components/admin/EventManagement";

export default function Events() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold mb-2">Termine & Events</h1>
        <p className="text-muted-foreground">
          Firmenevents und Termine verwalten
        </p>
      </div>
      <EventManagement />
    </div>
  );
}
