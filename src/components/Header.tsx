import { ArrowLeft, Download, Moon, Sun } from "lucide-react";
import { APP_NAME } from "../core/constants";
import type { Theme } from "../hooks/useTheme";
import { ICON_BUTTON } from "./classes";

interface HeaderProps {
  theme: Theme;
  onToggleTheme: () => void;
  showBack: boolean;
  onBack: () => void;
  /** Home screen only, and only while the browser has offered an install prompt. */
  showInstall?: boolean;
  onInstall?: () => void;
}

export default function Header({
  theme,
  onToggleTheme,
  showBack,
  onBack,
  showInstall = false,
  onInstall,
}: HeaderProps) {
  return (
    <header className="border-b border-hairline bg-card">
      <div className="mx-auto flex w-full max-w-4xl items-center justify-between gap-2 px-4 py-3">
        {/* Left group: Brand mark (clickable to go Home) + "100% Private · Offline" badge */}
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 cursor-pointer select-none focus-visible:outline-2 focus-visible:outline-accent rounded-lg"
            aria-label="Back to upload"
          >
            <span aria-hidden="true" className="h-2.5 w-2.5 shrink-0 rounded-full bg-accent" />
            <span className="truncate text-lg font-semibold tracking-tight text-ink">{APP_NAME}</span>
            <span className="hidden shrink-0 rounded-sm border border-hairline px-2 py-0.5 font-mono text-[10px] uppercase tracking-widest text-secondary sm:inline-flex">
              100% Private · Offline
            </span>
          </button>
        </div>

        {/* Right group: Install (Home only) + ← Back (Results only), left of the Light/Dark toggle */}
        <div className="flex shrink-0 items-center gap-2">
          {showInstall && (
            <button
              type="button"
              onClick={onInstall}
              aria-label="Install TraceDrop app"
              title="Install TraceDrop as an offline app"
              className="inline-flex shrink-0 items-center gap-1.5 border border-hairline bg-card px-2.5 py-1.5 text-xs font-medium text-secondary transition-colors hover:bg-subtle hover:text-ink focus-visible:outline-2 focus-visible:outline-accent rounded-full"
            >
              <Download aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
              Install App
            </button>
          )}
          {showBack && (
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-sm font-medium text-secondary hover:text-ink hover:bg-subtle focus-visible:outline-2 focus-visible:outline-accent rounded-lg transition-colors shrink-0"
              aria-label="Back to upload"
            >
              <ArrowLeft aria-hidden="true" className="h-4 w-4 shrink-0" />
              Back
            </button>
          )}
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
            title={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
            className={ICON_BUTTON}
          >
            {theme === "dark" ? (
              <Sun aria-hidden="true" className="h-4 w-4" />
            ) : (
              <Moon aria-hidden="true" className="h-4 w-4" />
            )}
          </button>
        </div>
      </div>
    </header>
  );
}