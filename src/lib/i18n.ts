// Internationalization utilities for German/English
export type Language = 'de' | 'en';

export interface Translations {
  [key: string]: {
    de: string;
    en: string;
  };
}

export const translations: Translations = {
  // Common
  'common.welcome': {
    de: 'Willkommen',
    en: 'Welcome',
  },
  'common.logout': {
    de: 'Abmelden',
    en: 'Logout',
  },
  'common.login': {
    de: 'Anmelden',
    en: 'Login',
  },
  'common.register': {
    de: 'Registrieren',
    en: 'Register',
  },
  'common.email': {
    de: 'E-Mail',
    en: 'Email',
  },
  'common.password': {
    de: 'Passwort',
    en: 'Password',
  },
  'common.name': {
    de: 'Name',
    en: 'Name',
  },
  'common.department': {
    de: 'Abteilung',
    en: 'Department',
  },
  'common.save': {
    de: 'Speichern',
    en: 'Save',
  },
  'common.cancel': {
    de: 'Abbrechen',
    en: 'Cancel',
  },
  
  // Departments
  'dept.administration': {
    de: 'Verwaltung',
    en: 'Administration',
  },
  'dept.production': {
    de: 'Produktion',
    en: 'Production',
  },
  
  // Auth
  'auth.signIn': {
    de: 'Mit Ihrem Konto anmelden',
    en: 'Sign in to your account',
  },
  'auth.noAccount': {
    de: 'Noch kein Konto?',
    en: "Don't have an account?",
  },
  'auth.hasAccount': {
    de: 'Bereits ein Konto?',
    en: 'Already have an account?',
  },
  'auth.createAccount': {
    de: 'Konto erstellen',
    en: 'Create account',
  },
  'auth.personnelNumber': {
    de: 'Personalnummer',
    en: 'Personnel Number',
  },
  'auth.personnelNumberRequired': {
    de: 'Personalnummer erforderlich für Produktion',
    en: 'Personnel number required for production',
  },
  'auth.profilePicture': {
    de: 'Profilbild',
    en: 'Profile Picture',
  },
  
  // Dashboard
  'dashboard.title': {
    de: 'Mitarbeiterportal',
    en: 'Employee Portal',
  },
  'dashboard.vacationDays': {
    de: 'Verfügbare Urlaubstage',
    en: 'Available Vacation Days',
  },
  'dashboard.workedDays': {
    de: 'Gearbeitete Tage',
    en: 'Days Worked',
  },
  'dashboard.weeklyAverage': {
    de: 'Wochendurchschnitt',
    en: 'Weekly Average',
  },
  'dashboard.legalQuote': {
    de: 'Gemäß § 3 Bundesurlaubsgesetz beträgt der Urlaubsanspruch jährlich mindestens 24 Werktage.',
    en: 'According to § 3 Federal Vacation Act, the annual vacation entitlement is at least 24 working days.',
  },
  'dashboard.statistics': {
    de: 'Ihre Statistiken',
    en: 'Your Statistics',
  },
};

export const t = (key: string, lang: Language): string => {
  return translations[key]?.[lang] || key;
};

export const useLanguage = () => {
  const [language, setLanguage] = React.useState<Language>('de');
  
  return { language, setLanguage };
};

import React from 'react';
