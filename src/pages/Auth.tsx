import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { t, type Language } from "@/lib/i18n";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import heroBg from "@/assets/hero-bg.jpg";
import logo from "@/assets/logo.png";

export default function Auth() {
  const [language, setLanguage] = useState<Language>('de');
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [department, setDepartment] = useState<"administration" | "production" | "">("");
  const [personnelNumber, setPersonnelNumber] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const { toast } = useToast();

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      if (isLogin) {
        const { error } = await supabase.auth.signInWithPassword({
          email,
          password,
        });

        if (error) throw error;

        toast({
          title: t('common.welcome', language),
          description: language === 'de' ? 'Erfolgreich angemeldet' : 'Successfully logged in',
        });

        navigate('/dashboard');
      } else {
        // Registration
        if (!department) {
          toast({
            title: "Error",
            description: language === 'de' ? 'Bitte wählen Sie eine Abteilung' : 'Please select a department',
            variant: "destructive",
          });
          setLoading(false);
          return;
        }

        if (department === 'production' && !personnelNumber) {
          toast({
            title: "Error",
            description: t('auth.personnelNumberRequired', language),
            variant: "destructive",
          });
          setLoading(false);
          return;
        }

        const { data: authData, error: signUpError } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/dashboard`,
          },
        });

        if (signUpError) throw signUpError;

        if (authData.user) {
          // Create profile
          const { error: profileError } = await supabase
            .from('profiles')
            .insert({
              id: authData.user.id,
              full_name: fullName,
              department,
              personnel_number: department === 'production' ? personnelNumber : null,
            });

          if (profileError) throw profileError;

          toast({
            title: language === 'de' ? 'Konto erstellt' : 'Account created',
            description: language === 'de' ? 'Sie können sich jetzt anmelden' : 'You can now sign in',
          });

          setIsLogin(true);
        }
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

  return (
    <div 
      className="min-h-screen flex items-center justify-center p-4 bg-cover bg-center bg-no-repeat relative"
      style={{ backgroundImage: `url(${heroBg})` }}
    >
      {/* Overlay for better readability */}
      <div className="absolute inset-0 bg-background/80 backdrop-blur-sm" />
      
      <div className="relative z-10 w-full max-w-md">
        <div className="flex justify-end mb-4">
          <LanguageSwitcher language={language} onLanguageChange={setLanguage} />
        </div>

        <Card className="p-8 shadow-elegant">
          <div className="flex justify-center mb-6">
            <img src={logo} alt="Reinsch & Held" className="h-16 w-auto" />
          </div>

          <h2 className="text-2xl font-semibold text-center mb-6">
            {isLogin ? t('auth.signIn', language) : t('auth.createAccount', language)}
          </h2>

          <form onSubmit={handleAuth} className="space-y-4">
            {!isLogin && (
              <div className="space-y-2">
                <Label htmlFor="fullName">{t('common.name', language)}</Label>
                <Input
                  id="fullName"
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                />
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="email">{t('common.email', language)}</Label>
              <Input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="password">{t('common.password', language)}</Label>
              <Input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={6}
              />
            </div>

            {!isLogin && (
              <>
                <div className="space-y-2">
                  <Label htmlFor="department">{t('common.department', language)}</Label>
                  <Select value={department} onValueChange={(value: any) => setDepartment(value)}>
                    <SelectTrigger>
                      <SelectValue placeholder={t('common.department', language)} />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="administration">
                        {t('dept.administration', language)}
                      </SelectItem>
                      <SelectItem value="production">
                        {t('dept.production', language)}
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {department === 'production' && (
                  <div className="space-y-2">
                    <Label htmlFor="personnelNumber">{t('auth.personnelNumber', language)}</Label>
                    <Select value={personnelNumber} onValueChange={setPersonnelNumber}>
                      <SelectTrigger>
                        <SelectValue placeholder={t('auth.personnelNumber', language)} />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="P-001">P-001</SelectItem>
                        <SelectItem value="P-002">P-002</SelectItem>
                        <SelectItem value="P-003">P-003</SelectItem>
                        <SelectItem value="P-004">P-004</SelectItem>
                        <SelectItem value="P-005">P-005</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                )}
              </>
            )}

            <Button
              type="submit"
              className="w-full bg-gradient-hero hover:opacity-90 transition-opacity"
              disabled={loading}
            >
              {loading
                ? (language === 'de' ? 'Bitte warten...' : 'Please wait...')
                : isLogin
                ? t('common.login', language)
                : t('common.register', language)}
            </Button>
          </form>

          <div className="mt-4 text-center text-sm space-y-2">
            <button
              type="button"
              onClick={() => setIsLogin(!isLogin)}
              className="text-primary hover:underline"
            >
              {isLogin ? t('auth.noAccount', language) : t('auth.hasAccount', language)}
            </button>
            {isLogin && (
              <div>
                <button
                  type="button"
                  onClick={() => navigate('/password-reset')}
                  className="text-muted-foreground hover:text-primary hover:underline text-xs"
                >
                  {language === 'de' ? 'Passwort vergessen?' : 'Forgot password?'}
                </button>
              </div>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
