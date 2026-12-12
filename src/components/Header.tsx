import { Moon, RotateCcw, Sun } from "lucide-react";
import { APP_NAME } from "../core/constants";
import type { Theme } from "../hooks/useTheme";
import { ICON_BUTTON, SECONDARY_BUTTON } from "./classes";

interface HeaderProps {
  theme: Theme;
  onToggleTheme: () => void;
  showNewChat: boolean;
  onNewChat: () => void;
}

export default function Header({ theme, onToggleTheme, showNewChat, onNewChat }: HeaderProps) {
  return (
    <header className="border-b border-hairline bg-card">
      <div className="mx-auto flex w-full max-w-3xl items-center justify-between gap-2 px-4 py-3">
        <div className="flex min-w-0 items-center gap-2">
          <span aria-hidden="true" className="h-2.5 w-2.5 shrink-0 rounded-full bg-accent" />
          <span className="truncate text-lg font-semibold tracking-tight text-ink">{APP_NAME}</span>
          <span className="hidden rounded-sm border border-hairline px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-widest text-muted sm:inline-block">
            100% OFFLINE
          </span>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {showNewChat && (
            <button
              type="button"
              onClick={onNewChat}
              className={`${SECONDARY_BUTTON} px-3 py-1.5 text-xs`}
            >
              <RotateCcw aria-hidden="true" className="h-3.5 w-3.5" />
              New Chat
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
