import { createContext, type ReactNode, useContext, useEffect, useMemo, useState } from "react";

export type Theme = "light" | "dark" | "system";

const STORAGE_KEY = "harness.theme";

function readStored(): Theme {
  try {
    const value = localStorage.getItem(STORAGE_KEY);
    if (value === "light" || value === "dark" || value === "system") return value;
  } catch {}
  return "system";
}

function isDark(theme: Theme): boolean {
  return (
    theme === "dark" || (theme === "system" && matchMedia("(prefers-color-scheme: dark)").matches)
  );
}

function apply(dark: boolean) {
  document.documentElement.classList.toggle("dark", dark);
}

interface ThemeContextValue {
  /** What the user chose (system follows the operating system). */
  theme: Theme;
  /** What is shown right now. */
  resolved: "light" | "dark";
  setTheme: (theme: Theme) => void;
  /** Switches between light and dark (a user who picks explicitly leaves "system"). */
  toggle: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<Theme>(readStored);
  const [dark, setDark] = useState(() => isDark(readStored()));

  useEffect(() => {
    const update = () => {
      const next = isDark(theme);
      apply(next);
      setDark(next);
    };
    update();
    if (theme !== "system") return;
    const query = matchMedia("(prefers-color-scheme: dark)");
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, [theme]);

  const value = useMemo<ThemeContextValue>(() => {
    const setTheme = (next: Theme) => {
      try {
        localStorage.setItem(STORAGE_KEY, next);
      } catch {}
      setThemeState(next);
    };
    return {
      theme,
      resolved: dark ? "dark" : "light",
      setTheme,
      toggle: () => setTheme(dark ? "light" : "dark"),
    };
  }, [theme, dark]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) throw new Error("useTheme needs a ThemeProvider");
  return context;
}
