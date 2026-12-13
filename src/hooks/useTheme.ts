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
  // A stored value means the user manually picked a theme; until then the theme
  // follows the OS preference live instead of being frozen on first load.
  const [hasManualOverride, setHasManualOverride] = useState<boolean>(
    () => readStoredTheme() !== null,
  );

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
  }, [theme]);

  useEffect(() => {
    if (hasManualOverride) return;
    if (!window.matchMedia) return;
    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
    const handleChange = (event: MediaQueryListEvent) => {
      setTheme(event.matches ? "dark" : "light");
    };
    mediaQuery.addEventListener("change", handleChange);
    return () => {
      mediaQuery.removeEventListener("change", handleChange);
    };
  }, [hasManualOverride]);

  const toggleTheme = useCallback(() => {
    const next: Theme = theme === "dark" ? "light" : "dark";
    setHasManualOverride(true);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Persistence is best-effort; the toggle still works for this session.
    }
    setTheme(next);
  }, [theme]);

  return { theme, toggleTheme };
}
