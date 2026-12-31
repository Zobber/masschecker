import React, { useEffect, useState } from "react";
import { ThemeContext, type Theme } from "./theme-context";

function readSavedTheme(): Theme | null {
  try {
    const saved = localStorage.getItem("theme");
    if (saved === "light" || saved === "dark") return saved;
  } catch {
    // Ignore storage access errors
  }
  return null;
}

function getSystemTheme(): Theme {
  return window.matchMedia?.("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [hasExplicitPreference, setHasExplicitPreference] = useState(
    () => readSavedTheme() !== null,
  );
  const [theme, setTheme] = useState<Theme>(
    () => readSavedTheme() ?? getSystemTheme(),
  );

  useEffect(() => {
    document.documentElement.classList.remove("light", "dark");
    document.documentElement.classList.add(theme);
    if (hasExplicitPreference) {
      try {
        localStorage.setItem("theme", theme);
      } catch {
        // Ignore storage access errors
      }
    }
  }, [theme, hasExplicitPreference]);

  useEffect(() => {
    if (hasExplicitPreference || !window.matchMedia) return;
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = (event: MediaQueryListEvent) => {
      setTheme(event.matches ? "dark" : "light");
    };
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, [hasExplicitPreference]);

  const toggleTheme = () => {
    setHasExplicitPreference(true);
    setTheme((prev) => (prev === "light" ? "dark" : "light"));
  };

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
};
