import { useCallback, useEffect, useState } from "react";

export type Theme = "light" | "dark";

const STORAGE_KEY = "tracedrop:theme";

function readStoredTheme(): Theme | null {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored === "light" || stored === "dark") return stored;
  } catch {
    // localStorage unavailable (private mode / blocked) — fall through
  }
  return null;
}

function preferredTheme(): Theme {
  if (window.matchMedia?.("(prefers-color-scheme: dark)").matches) return "dark";
  return "light";
}

/**
 * Applies the stored theme class to <html> before first paint.
 * Called from `main.tsx` — no inline script needed (CSP `default-src 'self'`
 * would block one anyway), so there is no dark-mode flash.
 */
export function applyStoredTheme(): void {
  const stored = readStoredTheme();
  if (stored === "dark" || (!stored && preferredTheme() === "dark")) {
    document.documentElement.classList.add("dark");
  }
}

export function useTheme(): { theme: Theme; toggleTheme: () => void } {
  const [theme, setTheme] = useState<Theme>(() => readStoredTheme() ?? preferredTheme());

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
    try {
      window.localStorage.setItem(STORAGE_KEY, theme);
    } catch {
      // Persistence is best-effort; the toggle still works for this session.
    }
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((current) => (current === "dark" ? "light" : "dark"));
  }, []);

  return { theme, toggleTheme };
}
