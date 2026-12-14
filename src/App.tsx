import { useCallback, useEffect, useRef, useState } from "react";
import AfterDropView from "./components/AfterDropView";
import BeforeDropView from "./components/BeforeDropView";
import Header from "./components/Header";
import Toast, { type ToastAction } from "./components/Toast";
import { SAMPLE_CHAT_NAME, SAMPLE_CHAT_TEXT } from "./core/sampleChat";
import { useChatParser } from "./hooks/useChatParser";
import { useInstallPrompt } from "./hooks/useInstallPrompt";
import { useTheme } from "./hooks/useTheme";

const TOAST_MS = 2400;

interface ToastState {
  message: string;
  action?: ToastAction;
}

export default function App() {
  const { theme, toggleTheme } = useTheme();
  const { canInstall, promptInstall } = useInstallPrompt();
  const { parseText, addFiles, reset, clearError, isParsing, result, error } = useChatParser();
  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    },
    [],
  );

  useEffect(() => {
    if (!window.location.search.includes("shared=1")) return;
    window.history.replaceState({}, "", "/");
    void (async () => {
      try {
        const cache = await caches.open("tracedrop-share-v1");
        const metaResponse = await cache.match(
          new URL("/_shared/meta.json", window.location.origin).toString(),
        );
        if (!metaResponse) {
          await caches.delete("tracedrop-share-v1");
          return;
        }
        const meta: unknown = await metaResponse.json();
        const entries: Array<{ name?: unknown; type?: unknown }> = Array.isArray(meta)
          ? (meta as Array<{ name?: unknown; type?: unknown }>)
          : ((meta as { files?: Array<{ name?: unknown; type?: unknown }> }).files ?? []);
        const files: File[] = [];
        for (let i = 0; i < entries.length; i += 1) {
          const entry = entries[i];
          const fileResponse = await cache.match(
            new URL(`/_shared/file-${i}`, window.location.origin).toString(),
          );
          if (!fileResponse || !entry) continue;
          const blob = await fileResponse.blob();
          const name =
            typeof entry.name === "string" && entry.name ? entry.name : `shared-chat-${i}.txt`;
          const type =
            typeof entry.type === "string" && entry.type ? entry.type : blob.type || "text/plain";
          files.push(new File([blob], name, { type }));
        }
        await caches.delete("tracedrop-share-v1");
        if (files.length > 0) addFiles(files);
      } catch {
        await caches.delete("tracedrop-share-v1").catch(() => false);
      }
    })();
  }, [addFiles]);

  const showToast = useCallback((message: string, action?: ToastAction) => {
    setToast(action ? { message, action } : { message });
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), TOAST_MS);
  }, []);

  const handleToastAction = useCallback(() => {
    if (!toast?.action) return;
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    toast.action.onAction();
    setToast(null);
  }, [toast]);

  const handleTrySample = useCallback(
    () => parseText(SAMPLE_CHAT_TEXT, SAMPLE_CHAT_NAME),
    [parseText],
  );
  const handleBack = useCallback(() => reset(), [reset]);
  const handleAddFiles = useCallback(
    (files: File[]) => addFiles(files),
    [addFiles],
  );

  const showBack = result !== null;

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink">
      <Header
        theme={theme}
        onToggleTheme={toggleTheme}
        showBack={showBack}
        onBack={handleBack}
        showInstall={canInstall && !showBack}
        onInstall={promptInstall}
      />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:py-12" aria-busy={isParsing}>
        {result ? (
          <AfterDropView result={result} onAddFiles={handleAddFiles} onToast={showToast} />
        ) : (
          <BeforeDropView
            onParseFiles={addFiles}
            onParseText={parseText}
            onTrySample={handleTrySample}
            onClearError={clearError}
            isParsing={isParsing}
            error={error}
          />
        )}
      </main>
      <footer className="border-t border-hairline px-4 py-6 text-center text-xs text-muted">
        TraceDrop · 100% client-side · No cookies, no tracking, no server uploads.
      </footer>
      <Toast
        message={toast?.message ?? null}
        actionLabel={toast?.action?.label}
        onAction={toast?.action ? handleToastAction : undefined}
      />
    </div>
  );
}