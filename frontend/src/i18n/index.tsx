import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

const messages = {
  en: {
    welcome: "Assalam-o-Alaikum",
    subtitle: "Your family, connected.",
    login: "Sign in",
    username: "Username",
    password: "Password",
    help: "For access or a password reset, contact your family administrator.",
    error: "Check your sign-in details or contact your administrator.",
    logout: "Sign out",
    profile: "My profile",
    working: "Signing in…",
    language: "Language",
    appearance: "Appearance",
    light: "Light",
    dark: "Dark",
    settings: "Settings",
    ready: "Project foundation",
    back: "Back",
  },
  romanUrdu: {
    welcome: "Assalam-o-Alaikum",
    subtitle: "Apna khandan, aik saath.",
    login: "Sign in",
    username: "Username",
    password: "Password",
    help: "Account ya password reset ke liye apne family administrator se rabta karein.",
    error: "Apni maloomat check karein ya administrator se rabta karein.",
    logout: "Sign out",
    profile: "Meri profile",
    working: "Sign in ho raha hai…",
    language: "Zaban",
    appearance: "Theme",
    light: "Light",
    dark: "Dark",
    settings: "Settings",
    ready: "Project foundation",
    back: "Wapas",
  },
} as const;
type Language = keyof typeof messages;
const LanguageContext = createContext<{
  language: Language;
  setLanguage: (v: Language) => void;
  t: (typeof messages)[Language];
} | null>(null);
export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguage] = useState<Language>("en");
  useEffect(() => {
    let active = true;
    AsyncStorage.getItem("tc.language")
      .then((saved) => {
        if (!active) return;
        if (saved === "en" || saved === "romanUrdu") setLanguage(saved);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);
  function change(value: Language) {
    setLanguage(value);
    void AsyncStorage.setItem("tc.language", value).catch(() => {});
  }
  return (
    <LanguageContext.Provider
      value={{ language, setLanguage: change, t: messages[language] }}
    >
      {children}
    </LanguageContext.Provider>
  );
}
export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) throw new Error("LanguageProvider is required");
  return context;
}
