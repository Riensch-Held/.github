import MyRequestsView from "@/components/admin/MyRequestsView";

export default function MyRequests() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold mb-2">Meine Anträge</h1>
        <p className="text-muted-foreground">
          Übersicht Ihrer persönlichen Anträge
        </p>
      </div>
      <MyRequestsView />
    </div>
  );
}
