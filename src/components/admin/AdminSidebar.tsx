import { NavLink, useLocation } from "react-router-dom";
import {
  Shield,
  Users,
  UserPlus,
  CalendarDays,
  Receipt,
  Bell,
  UserCheck,
  Settings,
  Activity,
  Bot,
  User as UserIcon,
  ScrollText,
  LayoutDashboard,
  CheckSquare,
} from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";

const adminItems = [
  { title: "Mein Profil", url: "/admin/profile", icon: UserIcon },
  { title: "Meine Anträge", url: "/admin/my-requests", icon: UserCheck },
  { title: "To-Do Liste", url: "/todo", icon: CheckSquare },
  { title: "Mitarbeiter", url: "/admin/employees", icon: Users },
  { title: "Benutzer", url: "/admin/users", icon: Shield },
  { title: "Einladen", url: "/admin/invite", icon: UserPlus },
  { title: "Alle Anträge", url: "/admin/notifications", icon: Bell },
  { title: "Reisekosten", url: "/admin/expenses", icon: Receipt },
  { title: "Urlaub", url: "/admin/vacation", icon: CalendarDays },
  { title: "Termine", url: "/admin/events", icon: CalendarDays },
  { title: "BC Module", url: "/admin/bc-modules", icon: Settings },
  { title: "KI Orchestrierung", url: "/admin/ai-orchestration", icon: Bot },
  { title: "System Logs", url: "/admin/logs", icon: ScrollText },
];

const automationItems = [
  { title: "Automation Monitor", url: "/automation-monitoring", icon: Activity },
  { title: "Projekt-Übersicht", url: "/project-overview", icon: LayoutDashboard },
];

export function AdminSidebar() {
  const { state } = useSidebar();
  const location = useLocation();
  const isCollapsed = state === "collapsed";

  const isActive = (path: string) => {
    return location.pathname === path || location.pathname.startsWith(path + "/");
  };

  const getNavCls = (path: string) =>
    isActive(path)
      ? "bg-primary text-primary-foreground font-medium"
      : "hover:bg-muted/50";

  return (
    <Sidebar collapsible="icon">
      <SidebarContent>
        {/* Admin Section */}
        <SidebarGroup>
          <SidebarGroupLabel>Administration</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {adminItems.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton asChild>
                    <NavLink
                      to={item.url}
                      className={getNavCls(item.url)}
                    >
                      <item.icon className="h-4 w-4" />
                      {!isCollapsed && <span>{item.title}</span>}
                    </NavLink>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        {/* Automation Section */}
        <SidebarGroup>
          <SidebarGroupLabel>Automation</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {automationItems.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton asChild>
                    <NavLink to={item.url} className={getNavCls(item.url)}>
                      <item.icon className="h-4 w-4" />
                      {!isCollapsed && <span>{item.title}</span>}
                    </NavLink>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
    </Sidebar>
  );
}
