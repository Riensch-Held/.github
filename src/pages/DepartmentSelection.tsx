import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Building2, Factory, Shield, Info, Activity, FileCheck, Link2, Truck } from "lucide-react";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import SimpleLogoDisplay from "@/components/SimpleLogoDisplay";
import { supabase } from "@/integrations/supabase/client";
export default function DepartmentSelection() {
  const navigate = useNavigate();
  const [showAdminMenu, setShowAdminMenu] = useState(false);
  const handleProtectedNavigation = async (path: string) => {
    const {
      data: {
        session
      }
    } = await supabase.auth.getSession();
    if (!session) {
      setShowAdminMenu(false);
      navigate("/auth/admin", {
        state: {
          returnTo: path
        }
      });
      return;
    }
    setShowAdminMenu(false);
    navigate(path);
  };
  return <div className="min-h-screen bg-background relative overflow-hidden">
      {/* Decorative background pattern */}
      <div className="absolute inset-0 opacity-[0.03]">
        <div className="absolute top-0 left-1/4 w-96 h-96 bg-primary rounded-full blur-3xl" />
        <div className="absolute bottom-0 right-1/4 w-96 h-96 bg-accent rounded-full blur-3xl" />
      </div>
      
      {/* Header with logo */}
      <header className="relative z-30 bg-background/80 backdrop-blur-sm border-b border-border">
        <div className="container mx-auto px-8 py-6 flex items-center justify-between">
          <SimpleLogoDisplay />
          
          <div className="flex items-center gap-4">
            {/* Company Info Button */}
            <button onClick={() => navigate("/company-info")} className="p-2 hover:bg-secondary rounded-full transition-colors text-foreground" aria-label="Unternehmensinfo">
              <Info className="w-5 h-5" />
            </button>

            {/* Admin Menu Toggle */}
            <button onClick={() => setShowAdminMenu(!showAdminMenu)} className="p-2 hover:bg-secondary rounded-full transition-colors text-foreground" aria-label="Admin Menu">
              <Shield className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      {/* Admin Menu Backdrop and Card */}
      {showAdminMenu && <>
          {/* Backdrop to close menu when clicking outside */}
          <div className="fixed inset-0 z-30" onClick={() => setShowAdminMenu(false)} />
          
          <Card className="absolute top-24 right-8 w-64 shadow-lg animate-fade-in z-40 bg-card/95 backdrop-blur-sm">
            <CardHeader>
              <CardTitle className="text-lg">Administrator</CardTitle>
              <CardDescription>Zugang für System-Administratoren</CardDescription>
            </CardHeader>
            <div className="p-4 pt-0 space-y-2">
              <Button onClick={() => {
            setShowAdminMenu(false);
            navigate("/auth/admin");
          }} variant="outline" className="w-full justify-start">
                <Shield className="w-4 h-4 mr-2" />
                Admin Login
              </Button>
              <Button onClick={() => handleProtectedNavigation("/eudr-tracking")} variant="outline" className="w-full justify-start">
                <FileCheck className="w-4 h-4 mr-2" />
                EUDR Tracking
              </Button>
              <Button onClick={() => handleProtectedNavigation("/automation-monitoring")} variant="outline" className="w-full justify-start">
                <Activity className="w-4 h-4 mr-2" />
                Automation Monitor
              </Button>
              <Button onClick={() => handleProtectedNavigation("/bc")} variant="outline" className="w-full justify-start">
                <Building2 className="w-4 h-4 mr-2" />
                Business Central
              </Button>
            </div>
          </Card>
        </>}

      {/* Main Content */}
      <main className="container mx-auto px-8 py-12 relative z-10">
        <div className="text-center mb-16 animate-fade-in">
          {/* Decorative flourish top */}
          <div className="flex items-center justify-center mb-8">
            <svg className="w-32 h-8 text-primary/40" viewBox="0 0 128 32" fill="currentColor">
              <path d="M64 16 L48 8 L56 16 L48 24 Z" />
              <path d="M64 16 L80 8 L72 16 L80 24 Z" />
              <circle cx="64" cy="16" r="3" />
              <circle cx="32" cy="16" r="2" opacity="0.5" />
              <circle cx="96" cy="16" r="2" opacity="0.5" />
              <line x1="8" y1="16" x2="28" y2="16" stroke="currentColor" strokeWidth="1" opacity="0.3" />
              <line x1="100" y1="16" x2="120" y2="16" stroke="currentColor" strokeWidth="1" opacity="0.3" />
            </svg>
          </div>
          
          <h1 className="text-5xl md:text-6xl font-bold mb-3 text-foreground tracking-wide">Willkommen</h1>
          <p className="text-xl text-muted-foreground mb-6">Wählen Sie Ihren Bereich</p>
          
          {/* Decorative flourish bottom */}
          <div className="flex items-center justify-center mt-8">
            <svg className="w-40 h-2 text-accent/30" viewBox="0 0 160 8" fill="none" stroke="currentColor">
              <line x1="0" y1="4" x2="70" y2="4" strokeWidth="1" />
              <circle cx="80" cy="4" r="2" fill="currentColor" />
              <line x1="90" y1="4" x2="160" y2="4" strokeWidth="1" />
            </svg>
          </div>
        </div>

        {/* Department Cards Container */}
        <div className="grid md:grid-cols-2 gap-8 max-w-5xl mx-auto mb-16">
          {/* Production Card */}
          <div className="group relative cursor-pointer transition-all duration-700 hover:scale-[1.02] animate-fade-in rounded-2xl overflow-hidden shadow-xl hover:shadow-2xl" style={{
          background: 'var(--gradient-production)',
          animationDelay: '0.1s'
        }} onClick={() => navigate("/auth/production")}>
            {/* Glow effect on hover */}
            <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-700 bg-gradient-to-br from-white/10 via-transparent to-transparent pointer-events-none" />
            
            {/* Content */}
            <div className="relative z-10 p-10 min-h-[380px] flex flex-col items-center justify-center text-white">
              {/* Classic decorative corner lines */}
              <div className="absolute top-6 left-6 w-12 h-12">
                <div className="absolute top-0 left-0 w-full h-px bg-white/30" />
                <div className="absolute top-0 left-0 w-px h-full bg-white/30" />
              </div>
              <div className="absolute top-6 right-6 w-12 h-12">
                <div className="absolute top-0 right-0 w-full h-px bg-white/30" />
                <div className="absolute top-0 right-0 w-px h-full bg-white/30" />
              </div>
              <div className="absolute bottom-6 left-6 w-12 h-12">
                <div className="absolute bottom-0 left-0 w-full h-px bg-white/30" />
                <div className="absolute bottom-0 left-0 w-px h-full bg-white/30" />
              </div>
              <div className="absolute bottom-6 right-6 w-12 h-12">
                <div className="absolute bottom-0 right-0 w-full h-px bg-white/30" />
                <div className="absolute bottom-0 right-0 w-px h-full bg-white/30" />
              </div>
              
              <div className="relative space-y-6 text-center">
                <div className="mx-auto w-24 h-24 rounded-full bg-white/10 backdrop-blur-md flex items-center justify-center transition-all duration-700 group-hover:scale-110 group-hover:bg-white/15 border border-white/30 shadow-xl">
                  <Factory className="w-12 h-12 drop-shadow-lg" />
                </div>
                
                {/* Decorative line above title */}
                <div className="flex items-center justify-center">
                  <div className="h-px w-16 bg-white/40" />
                </div>
                
                <div className="space-y-2">
                  <h2 className="text-3xl font-bold tracking-wider drop-shadow-xl">
                    PRODUKTION
                  </h2>
                  <p className="text-base text-white/90 font-light">
                    Für Mitarbeiter in der Produktion
                  </p>
                </div>
                
                {/* Decorative line below description */}
                <div className="flex items-center justify-center pt-2">
                  <div className="h-px w-16 bg-white/40" />
                </div>

                <Button size="lg" className="bg-white hover:bg-white/95 font-semibold px-10 py-5 text-base transition-all duration-500 group-hover:scale-105 shadow-lg rounded-lg text-gray-800">
                  Jetzt anmelden
                </Button>
              </div>
            </div>
          </div>

          {/* Administration Card */}
          <div className="group relative cursor-pointer transition-all duration-700 hover:scale-[1.02] animate-fade-in rounded-2xl overflow-hidden shadow-xl hover:shadow-2xl" style={{
          background: 'var(--gradient-administration)',
          animationDelay: '0.2s'
        }} onClick={() => navigate("/auth/administration")}>
            {/* Glow effect on hover */}
            <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-700 bg-gradient-to-br from-white/10 via-transparent to-transparent pointer-events-none" />
            
            {/* Content */}
            <div className="relative z-10 p-10 min-h-[380px] flex flex-col items-center justify-center text-white">
              {/* Classic decorative corner lines */}
              <div className="absolute top-6 left-6 w-12 h-12">
                <div className="absolute top-0 left-0 w-full h-px bg-white/30" />
                <div className="absolute top-0 left-0 w-px h-full bg-white/30" />
              </div>
              <div className="absolute top-6 right-6 w-12 h-12">
                <div className="absolute top-0 right-0 w-full h-px bg-white/30" />
                <div className="absolute top-0 right-0 w-px h-full bg-white/30" />
              </div>
              <div className="absolute bottom-6 left-6 w-12 h-12">
                <div className="absolute bottom-0 left-0 w-full h-px bg-white/30" />
                <div className="absolute bottom-0 left-0 w-px h-full bg-white/30" />
              </div>
              <div className="absolute bottom-6 right-6 w-12 h-12">
                <div className="absolute bottom-0 right-0 w-full h-px bg-white/30" />
                <div className="absolute bottom-0 right-0 w-px h-full bg-white/30" />
              </div>
              
              <div className="relative space-y-6 text-center">
                <div className="mx-auto w-24 h-24 rounded-full bg-white/10 backdrop-blur-md flex items-center justify-center transition-all duration-700 group-hover:scale-110 group-hover:bg-white/15 border border-white/30 shadow-xl">
                  <Building2 className="w-12 h-12 drop-shadow-lg" />
                </div>
                
                {/* Decorative line above title */}
                <div className="flex items-center justify-center">
                  <div className="h-px w-16 bg-white/40" />
                </div>
                
                <div className="space-y-2">
                  <h2 className="text-3xl font-bold tracking-wider drop-shadow-xl">
                    VERWALTUNG
                  </h2>
                  <p className="text-base text-white/90 font-light">
                    Für Mitarbeiter in der Verwaltung
                  </p>
                </div>
                
                {/* Decorative line below description */}
                <div className="flex items-center justify-center pt-2">
                  <div className="h-px w-16 bg-white/40" />
                </div>

                <Button size="lg" className="bg-white text-gray-800 hover:bg-white/95 font-semibold px-10 py-5 text-base transition-all duration-500 group-hover:scale-105 shadow-lg rounded-lg">
                  Jetzt anmelden
                </Button>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>;
}