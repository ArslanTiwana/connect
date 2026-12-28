import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import tokens from "../../../design-tokens.json";

export type Mode = keyof typeof tokens.colors;
export type Colors = (typeof tokens.colors)[Mode];
export { tokens };
const ThemeContext = createContext<{
  mode: Mode;
  setMode: (mode: Mode) => void;
  colors: Colors;
} | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [mode, setMode] = useState<Mode>("light");
  useEffect(() => {
    let active = true;
    AsyncStorage.getItem("tc.mode")
      .then((saved) => {
        if (!active) return;
        if (saved === "light" || saved === "dark") setMode(saved);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);
  function change(value: Mode) {
    setMode(value);
    void AsyncStorage.setItem("tc.mode", value).catch(() => {});
  }
  return (
    <ThemeContext.Provider
      value={{ mode, setMode: change, colors: tokens.colors[mode] }}
    >
      {children}
    </ThemeContext.Provider>
  );
}
export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) throw new Error("ThemeProvider is required");
  return context;
}
