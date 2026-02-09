import { NavLink, useLocation } from "react-router-dom";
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
import { Building2, Settings, Truck, Server, ShoppingBag, FileText, Package, TrendingUp, Receipt } from "lucide-react";

const navItems = [
  {
    title: "Dashboard",
    url: "/bc",
    icon: Building2,
  },
  {
    title: "Dokumente",
    url: "/bc/documents",
    icon: FileText,
  },
  {
    title: "Shopify Integration",
    url: "/bc/shopify",
    icon: ShoppingBag,
  },
  {
    title: "SendCloud Versand",
    url: "/bc/sendcloud",
    icon: Package,
  },
  {
    title: "Finanzanalyse",
    url: "/bc/financial-analysis",
    icon: TrendingUp,
  },
  {
    title: "Tochter-Abrechnung",
    url: "/bc/subsidiary-billing",
    icon: Receipt,
  },
  {
    title: "Dynamics 365",
    url: "/bc/d365-connection",
    icon: Settings,
  },
  {
    title: "On-Premise API",
    url: "/bc/on-premise",
    icon: Server,
  },
  {
    title: "Bursped Transport",
    url: "/bc/bursped-connection",
    icon: Truck,
  },
];

export function BCSidebar() {
  const { state } = useSidebar();
  const location = useLocation();
  const collapsed = state === "collapsed";

  return (
    <Sidebar
      className={collapsed ? "w-14" : "w-60"}
      collapsible="icon"
    >
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Business Central</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {navItems.map((item) => {
                const isActive = location.pathname === item.url;
                return (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton asChild isActive={isActive}>
                      <NavLink
                        to={item.url}
                        className={({ isActive }) =>
                          isActive
                            ? "bg-[#0078d4]/10 text-[#0078d4] font-medium"
                            : "hover:bg-muted/50"
                        }
                      >
                        <item.icon className="h-4 w-4" />
                        {!collapsed && <span>{item.title}</span>}
                      </NavLink>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
    </Sidebar>
  );
}
