"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";

const STORAGE_KEY = "roadguard-theme";
const VALID_THEMES = ["light", "dark", "system"];

const ThemeContext = createContext(null);

export function ThemeProvider({ children }) {
  // theme = what the user chose ("light" | "dark" | "system")
  // resolvedTheme = what is actually shown ("light" | "dark")
  const [theme, setThemeState] = useState("system");
  const [resolvedTheme, setResolvedTheme] = useState("light");
  const [ready, setReady] = useState(false);

  // 1) On first load, read the saved choice from the browser.
  useEffect(() => {
    let saved = null;
    try {
      saved = localStorage.getItem(STORAGE_KEY);
    } catch {
      // localStorage can be blocked (private mode). We just fall back to "system".
    }
    if (VALID_THEMES.includes(saved)) setThemeState(saved);
    setReady(true);
  }, []);

  // 2) Whenever the choice changes, add/remove the "dark" class on <html>.
  useEffect(() => {
    if (!ready) return;

    const media = window.matchMedia("(prefers-color-scheme: dark)");

    function applyTheme() {
      const isDark = theme === "dark" || (theme === "system" && media.matches);
      document.documentElement.classList.toggle("dark", isDark);
      setResolvedTheme(isDark ? "dark" : "light");
    }

    applyTheme();

    // In "system" mode, follow the operating system if it changes while the app is open.
    if (theme === "system") {
      media.addEventListener("change", applyTheme);
      return () => media.removeEventListener("change", applyTheme);
    }
  }, [theme, ready]);

  const setTheme = useCallback((nextTheme) => {
    if (!VALID_THEMES.includes(nextTheme)) return;
    setThemeState(nextTheme);
    try {
      localStorage.setItem(STORAGE_KEY, nextTheme);
    } catch {
      // ignore: the theme still changes for this visit
    }
  }, []);

  return (
    <ThemeContext.Provider value={{ theme, resolvedTheme, setTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) throw new Error("useTheme must be used inside <ThemeProvider>");
  return context;
}
