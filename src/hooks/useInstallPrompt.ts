import { useCallback, useEffect, useState } from "react";

/**
 * Minimal shape of the non-standard `beforeinstallprompt` event (not in lib.dom).
 * Chromium browsers fire it once the app is installable; calling `prompt()`
 * shows the native install dialog.
 */
interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

/** True when the app is already running as an installed PWA (standalone window). */
function isStandaloneDisplay(): boolean {
  return window.matchMedia?.("(display-mode: standalone)").matches === true;
}

/**
 * Captures the deferred `beforeinstallprompt` event and exposes a way to
 * trigger the native install prompt from an in-app button. `canInstall` stays
 * false when the browser never fires the event or the app is already installed.
 */
export function useInstallPrompt(): {
  canInstall: boolean;
  promptInstall: () => Promise<void>;
} {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState<boolean>(isStandaloneDisplay);

  useEffect(() => {
    const handleBeforeInstallPrompt = (event: Event) => {
      // Suppress the browser's own mini-infobar so the in-app button is the
      // only install affordance; the event is still reusable via prompt().
      event.preventDefault();
      setDeferredPrompt(event as BeforeInstallPromptEvent);
    };
    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("appinstalled", handleAppInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  const promptInstall = useCallback(async () => {
    if (!deferredPrompt) return;
    try {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === "accepted") setIsInstalled(true);
    } catch {
      // The prompt can only be shown once; ignore a stale/failed invocation.
    } finally {
      setDeferredPrompt(null);
    }
  }, [deferredPrompt]);

  return { canInstall: deferredPrompt !== null && !isInstalled, promptInstall };
}
