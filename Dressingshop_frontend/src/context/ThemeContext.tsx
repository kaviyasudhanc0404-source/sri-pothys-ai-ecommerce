import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { safeStorage } from "@/lib/storage";

interface ThemeContextType {
  isDark: boolean;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export const ThemeProvider = ({ children }: { children: ReactNode }) => {
  // Midnight silk is the default; theme-init.js applies the saved choice before paint.
  const [isDark, setIsDark] = useState(() => safeStorage.get("theme") !== "light");

  useEffect(() => {
    document.documentElement.classList.toggle("dark", isDark);
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", isDark ? "#0d0710" : "#fbf8f3");
    safeStorage.set("theme", isDark ? "dark" : "light");
  }, [isDark]);

  const value = useMemo(() => ({ isDark, toggleTheme: () => setIsDark((current) => !current) }), [isDark]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
};

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (!context) throw new Error("useTheme must be used within ThemeProvider");
  return context;
};
