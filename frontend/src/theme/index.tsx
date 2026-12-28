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
    const restore = () => {
      try {
        const saved = localStorage.getItem("tc.mode");
        if (saved === "light" || saved === "dark") setMode(saved);
      } catch {}
    };
    const frame = requestAnimationFrame(restore);
    return () => cancelAnimationFrame(frame);
  }, []);
  function change(value: Mode) {
    setMode(value);
    try {
      localStorage.setItem("tc.mode", value);
    } catch {}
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
