import { createContext, useContext, useState, type ReactNode } from 'react';

const messages = {
  en: {
    welcome: 'Assalam-o-Alaikum', subtitle: 'Your family, connected.',
    login: 'Sign in', loginPending: 'Member accounts will be enabled in the next development phase.',
    connection: 'Backend connection', check: 'Check connection', checking: 'Checking…',
    connected: 'Connected to the development API', unavailable: 'Backend unavailable. Check the server and network.',
    language: 'Language', appearance: 'Appearance', light: 'Light', dark: 'Dark',
    preview: 'Development preview', notConfigured: 'Backend URL is not configured.',
    settings: 'Settings', ready: 'Project foundation', back: 'Back'
  },
  romanUrdu: {
    welcome: 'Assalam-o-Alaikum', subtitle: 'Apna khandan, aik saath.',
    login: 'Sign in', loginPending: 'Member accounts aglay development marhalay mein chalu honge.',
    connection: 'Backend connection', check: 'Connection check karein', checking: 'Check ho raha hai…',
    connected: 'Development API se connection ho gaya', unavailable: 'Backend se connection nahi hua. Server aur network check karein.',
    language: 'Zaban', appearance: 'Theme', light: 'Light', dark: 'Dark',
    preview: 'Development preview', notConfigured: 'Backend URL configure nahi hai.',
    settings: 'Settings', ready: 'Project foundation', back: 'Wapas'
  }
} as const;
type Language = keyof typeof messages;
const LanguageContext = createContext<{ language: Language; setLanguage: (v: Language) => void; t: (typeof messages)[Language] } | null>(null);
export function LanguageProvider({children}: {children: ReactNode}) {
  const [language, setLanguage] = useState<Language>('en');
  return <LanguageContext.Provider value={{language,setLanguage,t:messages[language]}}>{children}</LanguageContext.Provider>;
}
export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) throw new Error('LanguageProvider is required');
  return context;
}
