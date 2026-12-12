import { useCallback, useEffect, useRef, useState } from "react";
import AfterDropView from "./components/AfterDropView";
import BeforeDropView from "./components/BeforeDropView";
import Header from "./components/Header";
import Toast from "./components/Toast";
import { SAMPLE_CHAT_NAME, SAMPLE_CHAT_TEXT } from "./core/sampleChat";
import { useChatParser } from "./hooks/useChatParser";
import { useTheme } from "./hooks/useTheme";

const TOAST_MS = 2400;

export default function App() {
  const { theme, toggleTheme } = useTheme();
  const { parseText, addFiles, reset, isParsing, result, error } = useChatParser();
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    },
    [],
  );

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), TOAST_MS);
  }, []);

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
      />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:py-12" aria-busy={isParsing}>
        {result ? (
          <AfterDropView result={result} onAddFiles={handleAddFiles} onToast={showToast} />
        ) : (
          <BeforeDropView
            onParseFiles={addFiles}
            onParseText={parseText}
            onTrySample={handleTrySample}
            isParsing={isParsing}
            error={error}
          />
        )}
      </main>
      <footer className="border-t border-hairline px-4 py-6 text-center text-xs text-muted">
        TraceDrop · 100% client-side · No cookies, no tracking, no server uploads.
      </footer>
      <Toast message={toast} />
    </div>
  );
}