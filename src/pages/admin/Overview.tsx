import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Users, Receipt, CalendarDays, Bell, FileCheck, Activity } from "lucide-react";
import { useNavigate } from "react-router-dom";

export default function Overview() {
  const navigate = useNavigate();

  const cards = [
    {
      title: "Meine Anträge",
      description: "Verwalten Sie Ihre persönlichen Anträge",
      icon: Users,
      path: "/admin/my-requests",
      color: "text-blue-600",
    },
    {
      title: "Mitarbeiter",
      description: "Mitarbeiterverwaltung und -übersicht",
      icon: Users,
      path: "/admin/employees",
      color: "text-green-600",
    },
    {
      title: "Reisekosten",
      description: "Reisekostenabrechnungen prüfen",
      icon: Receipt,
      path: "/admin/expenses",
      color: "text-purple-600",
    },
    {
      title: "Urlaub",
      description: "Urlaubsanträge verwalten",
      icon: CalendarDays,
      path: "/admin/vacation",
      color: "text-orange-600",
    },
    {
      title: "Alle Anträge",
      description: "Übersicht aller offenen Anträge",
      icon: Bell,
      path: "/admin/notifications",
      color: "text-red-600",
    },
    {
      title: "Termine",
      description: "Firmenevents und Termine",
      icon: CalendarDays,
      path: "/admin/events",
      color: "text-indigo-600",
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold mb-2">Admin Übersicht</h1>
        <p className="text-muted-foreground">
          Willkommen im Administrationsbereich
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {cards.map((card) => (
          <Card
            key={card.path}
            className="cursor-pointer hover:shadow-lg transition-shadow"
            onClick={() => navigate(card.path)}
          >
            <CardHeader>
              <div className="flex items-center gap-2">
                <card.icon className={`h-5 w-5 ${card.color}`} />
                <CardTitle>{card.title}</CardTitle>
              </div>
              <CardDescription>{card.description}</CardDescription>
            </CardHeader>
          </Card>
        ))}
      </div>
    </div>
  );
}
