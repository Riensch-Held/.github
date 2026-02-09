import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import Index from "./pages/Index";
import DepartmentSelection from "./pages/DepartmentSelection";
import DepartmentAuth from "./pages/DepartmentAuth";
import AdminAuth from "./pages/AdminAuth";
import Dashboard from "./pages/Dashboard";
import VacationRequests from "./pages/VacationRequests";
import TimeTracking from "./pages/TimeTracking";
import AdminPanel from "./pages/AdminPanel";
import AdminLayout from "./pages/admin/AdminLayout";
import BCLayout from "./pages/bc/BCLayout";
import AutomationMonitoring from "./pages/AutomationMonitoring";
import EmailTest from "./pages/EmailTest";
import PasswordReset from "./pages/PasswordReset";
import FirstAdmin from "./pages/FirstAdmin";
import CompanyInfo from "./pages/CompanyInfo";
import NotFound from "./pages/NotFound";
import EUDRTracking from "./pages/EUDRTracking";
import BCDashboard from "./pages/BCDashboard";
import Shop from "./pages/Shop";
import D365Connection from "./pages/admin/D365Connection";
import BurspedConnection from "./pages/admin/BurspedConnection";
import BCOnPremise from "./pages/admin/BCOnPremise";
import AIOrchestration from "./pages/AIOrchestration";
import ProjectOverview from "./pages/ProjectOverview";
import BCDashboardContent from "./pages/bc/BCDashboardContent";
import ShopifyIntegration from "./pages/bc/ShopifyIntegration";
import BCDocumentManagement from "./pages/bc/BCDocumentManagement";
import SendCloudManagement from "./pages/bc/SendCloudManagement";
import FinancialAnalysis from "./pages/bc/FinancialAnalysis";
import SubsidiaryBilling from "./pages/bc/SubsidiaryBilling";
import Overview from "./pages/admin/Overview";
import MyRequests from "./pages/admin/MyRequests";
import Employees from "./pages/admin/Employees";
import Users from "./pages/admin/Users";
import Invite from "./pages/admin/Invite";
import Notifications from "./pages/admin/Notifications";
import Expenses from "./pages/admin/Expenses";
import Vacation from "./pages/admin/Vacation";
import Events from "./pages/admin/Events";
import BCModules from "./pages/admin/BCModules";
import UserProfile from "./pages/admin/UserProfile";
import Logs from "./pages/admin/Logs";
import TodoPage from "./pages/TodoPage";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Index />} />
          <Route path="/select-department" element={<DepartmentSelection />} />
          <Route path="/auth/:department" element={<DepartmentAuth />} />
          <Route path="/auth/admin" element={<AdminAuth />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/vacation-requests" element={<VacationRequests />} />
          <Route path="/time-tracking" element={<TimeTracking />} />
          
          {/* Admin Routes with Sidebar */}
          <Route path="/admin/*" element={<AdminLayout />}>
            <Route index element={<UserProfile />} />
            <Route path="profile" element={<UserProfile />} />
            <Route path="my-requests" element={<MyRequests />} />
            <Route path="employees" element={<Employees />} />
            <Route path="users" element={<Users />} />
            <Route path="invite" element={<Invite />} />
            <Route path="notifications" element={<Notifications />} />
            <Route path="expenses" element={<Expenses />} />
            <Route path="vacation" element={<Vacation />} />
            <Route path="events" element={<Events />} />
            <Route path="bc-modules" element={<BCModules />} />
            <Route path="ai-orchestration" element={<AIOrchestration />} />
            <Route path="logs" element={<Logs />} />
          </Route>
          
          {/* BC Routes with Sidebar */}
          <Route path="/bc/*" element={<BCLayout />}>
            <Route index element={<BCDashboardContent />} />
            <Route path="shopify" element={<ShopifyIntegration />} />
            <Route path="sendcloud" element={<SendCloudManagement />} />
            <Route path="financial-analysis" element={<FinancialAnalysis />} />
            <Route path="subsidiary-billing" element={<SubsidiaryBilling />} />
            <Route path="documents" element={<BCDocumentManagement />} />
            <Route path="d365-connection" element={<D365Connection />} />
            <Route path="bursped-connection" element={<BurspedConnection />} />
            <Route path="on-premise" element={<BCOnPremise />} />
          </Route>
          
          <Route path="/automation-monitoring" element={<AutomationMonitoring />} />
          <Route path="/email-test" element={<EmailTest />} />
          <Route path="/password-reset" element={<PasswordReset />} />
          <Route path="/first-admin" element={<FirstAdmin />} />
          <Route path="/company-info" element={<CompanyInfo />} />
          <Route path="/eudr-tracking" element={<EUDRTracking />} />
          <Route path="/shop" element={<Shop />} />
          <Route path="/project-overview" element={<ProjectOverview />} />
          <Route path="/todo" element={<TodoPage />} />
          {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
          <Route path="*" element={<NotFound />} />
        </Routes>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
