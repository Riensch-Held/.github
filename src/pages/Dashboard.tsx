import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { t, type Language } from "@/lib/i18n";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { NotificationCenter } from "@/components/admin/NotificationCenter";
import { Calendar, TrendingUp, Clock, LogOut, Plane, Bot } from "lucide-react";
import logo from "@/assets/logo.png";
import CompanyCalendar from "@/components/calendar/CompanyCalendar";

interface Profile {
  full_name: string;
  department: string;
  personnel_number: string | null;
}

interface VacationStats {
  total_vacation_days: number;
  used_vacation_days: number;
  worked_days: number;
}

export default function Dashboard() {
  const [language, setLanguage] = useState<Language>('de');
  const [profile, setProfile] = useState<Profile | null>(null);
  const [stats, setStats] = useState<VacationStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeButton, setActiveButton] = useState<'vacation' | 'time' | null>(null);
  const navigate = useNavigate();
  const { toast } = useToast();

  useEffect(() => {
    checkAuth();
  }, []);

  const checkAuth = async () => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      
      if (!session) {
        navigate('/');
        return;
      }

      // Fetch profile
      const { data: profileData, error: profileError } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', session.user.id)
        .single();

      if (profileError) throw profileError;
      setProfile(profileData);

      // Fetch vacation stats
      const { data: statsData, error: statsError } = await supabase
        .from('vacation_stats')
        .select('*')
        .eq('user_id', session.user.id)
        .maybeSingle();

      if (statsError) throw statsError;
      
      // Create vacation stats if they don't exist
      if (!statsData) {
        const { data: newStats, error: createError } = await supabase
          .from('vacation_stats')
          .insert({
            user_id: session.user.id,
            total_vacation_days: 30,
            used_vacation_days: 0,
            worked_days: 0,
          })
          .select()
          .single();
        
        if (createError) throw createError;
        setStats(newStats);
      } else {
        setStats(statsData);
      }
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    navigate('/');
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-pulse text-muted-foreground">
          {language === 'de' ? 'Laden...' : 'Loading...'}
        </div>
      </div>
    );
  }

  const availableVacationDays = stats
    ? stats.total_vacation_days - stats.used_vacation_days
    : 0;

  const weeklyAverage = stats && stats.worked_days > 0
    ? (stats.worked_days / 52).toFixed(1)
    : '0.0';

  return (
    <div className="min-h-screen bg-gradient-subtle">
      <header className="border-b bg-card shadow-card">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <img src={logo} alt="Reinsch & Held" className="h-10 w-auto" />
            <div>
              <h1 className="text-xl font-semibold">{t('dashboard.title', language)}</h1>
              {profile && (
                <p className="text-sm text-muted-foreground">
                  {profile.full_name} · {t(`dept.${profile.department}`, language)}
                </p>
              )}
            </div>
          </div>
          
          <div className="flex items-center gap-2">
            <NotificationCenter />
            <LanguageSwitcher language={language} onLanguageChange={setLanguage} />
            <Button variant="ghost" size="icon" onClick={handleLogout}>
              <LogOut className="h-5 w-5" />
            </Button>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8">
        <div className="mb-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
            <button
              onClick={() => {
                setActiveButton('vacation');
                setTimeout(() => {
                  navigate('/vacation-requests');
                }, 200);
              }}
              className={`
                relative px-6 py-4 rounded-lg text-white font-medium text-lg
                transition-all duration-200 shadow-lg
                flex items-center justify-center gap-3
                ${activeButton === 'vacation' 
                  ? 'bg-red-600 scale-95 shadow-xl' 
                  : 'bg-red-500 hover:bg-red-600 hover:scale-[1.02] active:scale-95'
                }
              `}
            >
              <Plane className="h-5 w-5" />
              {language === 'de' ? 'Urlaubs-Management' : 'Vacation Management'}
            </button>
            <button
              onClick={() => {
                setActiveButton('time');
                setTimeout(() => {
                  navigate('/time-tracking');
                }, 200);
              }}
              className={`
                relative px-6 py-4 rounded-lg font-medium text-lg
                transition-all duration-200 shadow-lg
                flex items-center justify-center gap-3
                ${activeButton === 'time'
                  ? 'bg-muted text-foreground scale-95 shadow-xl border-2 border-primary'
                  : 'bg-card text-foreground hover:bg-muted hover:scale-[1.02] active:scale-95 border border-border'
                }
              `}
            >
              <Clock className="h-5 w-5" />
              {language === 'de' ? 'Zeiterfassung' : 'Time Tracking'}
            </button>
            <button
              onClick={() => navigate('/ai-orchestration')}
              className="
                relative px-6 py-4 rounded-lg font-medium text-lg
                transition-all duration-200 shadow-lg
                flex items-center justify-center gap-3
                bg-gradient-to-r from-purple-500 to-pink-500 text-white
                hover:from-purple-600 hover:to-pink-600 hover:scale-[1.02] active:scale-95
              "
            >
              <Bot className="h-5 w-5" />
              {language === 'de' ? 'KI-Orchestrierung' : 'AI Orchestration'}
            </button>
          </div>
        </div>

        <div className="mb-8">
          <CompanyCalendar />
        </div>

        <div className="mb-6">
          <h2 className="text-2xl font-semibold mb-4">{t('dashboard.statistics', language)}</h2>
        </div>

        <div className="grid gap-6 md:grid-cols-3">
          <Card className="shadow-card hover:shadow-elegant transition-shadow fade-in" style={{ animationDelay: '0.1s' }}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">
                {t('dashboard.vacationDays', language)}
              </CardTitle>
              <Calendar className="h-5 w-5 text-primary" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-primary">{availableVacationDays}</div>
              <p className="text-xs text-muted-foreground mt-1">
                {language === 'de'
                  ? `von ${stats?.total_vacation_days} Tagen`
                  : `of ${stats?.total_vacation_days} days`}
              </p>
            </CardContent>
          </Card>

          <Card className="shadow-card hover:shadow-elegant transition-shadow fade-in" style={{ animationDelay: '0.2s' }}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">
                {t('dashboard.workedDays', language)}
              </CardTitle>
              <TrendingUp className="h-5 w-5 text-accent" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-accent">{stats?.worked_days || 0}</div>
              <p className="text-xs text-muted-foreground mt-1">
                {language === 'de' ? 'Tage dieses Jahr' : 'days this year'}
              </p>
            </CardContent>
          </Card>

          <Card className="shadow-card hover:shadow-elegant transition-shadow fade-in" style={{ animationDelay: '0.3s' }}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">
                {t('dashboard.weeklyAverage', language)}
              </CardTitle>
              <Clock className="h-5 w-5 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold">{weeklyAverage}</div>
              <p className="text-xs text-muted-foreground mt-1">
                {language === 'de' ? 'Tage pro Woche' : 'days per week'}
              </p>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}
