import { Button } from "@/components/ui/button";
import { Globe } from "lucide-react";
import type { Language } from "@/lib/i18n";

interface LanguageSwitcherProps {
  language: Language;
  onLanguageChange: (lang: Language) => void;
}

export const LanguageSwitcher = ({ language, onLanguageChange }: LanguageSwitcherProps) => {
  return (
    <Button
      variant="ghost"
      size="sm"
      onClick={() => onLanguageChange(language === 'de' ? 'en' : 'de')}
      className="gap-2"
    >
      <Globe className="h-4 w-4" />
      <span className="font-medium">{language.toUpperCase()}</span>
    </Button>
  );
};
