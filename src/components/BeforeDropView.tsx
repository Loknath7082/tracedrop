import { useRef, useState, type ChangeEvent, type DragEvent } from "react";
import { AlertTriangle, ChevronDown, CloudUpload, ClipboardPaste, FileText, Link2, Loader2, Upload, X } from "lucide-react";
import { SAMPLE_CHAT_TEXT } from "../core/sampleChat";
import { CARD, FOCUS_RING, PRIMARY_BUTTON, SECONDARY_BUTTON, INPUT_BASE, SEGMENTED_TAB_ACTIVE, SEGMENTED_TAB_INACTIVE } from "./classes";

interface BeforeDropViewProps {
  onParseFiles: (files: File[]) => void;
  onParseText: (text: string, sourceName?: string) => void;
  onTrySample: () => void;
  onClearError: () => void;
  isParsing: boolean;
  error: string | null;
}

type Tab = "file" | "text";

/** Reject oversized pastes before they reach the worker (keeps the UI responsive). */
const MAX_PASTE_BYTES = 10 * 1024 * 1024;

const TABS: ReadonlyArray<{ id: Tab; label: string; icon: React.ReactNode }> = [
  { id: "file", label: "Upload File", icon: <Upload aria-hidden="true" className="h-4 w-4" /> },
  { id: "text", label: "Paste Messages", icon: <ClipboardPaste aria-hidden="true" className="h-4 w-4" /> },
];

export default function BeforeDropView({
  onParseFiles,
  onParseText,
  onTrySample,
  onClearError,
  isParsing,
  error,
}: BeforeDropViewProps) {
  const [tab, setTab] = useState<Tab>("file");
  const [isDragging, setIsDragging] = useState(false);
  const [text, setText] = useState("");
  const [pasteError, setPasteError] = useState<string | null>(null);
  const [guideOpen, setGuideOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const openPicker = () => fileInputRef.current?.click();

  const handleExtractText = () => {
    if (new Blob([text]).size > MAX_PASTE_BYTES) {
      setPasteError("Pasted text is over 10 MB. Save it as a .txt file and upload it instead.");
      return;
    }
    setPasteError(null);
    onClearError();
    onParseText(text, "Pasted text");
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    if (files.length > 0) {
      onClearError();
      onParseFiles(files);
    }
    event.target.value = "";
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    const files = Array.from(event.dataTransfer.files ?? []);
    if (files.length > 0) {
      onClearError();
      onParseFiles(files);
    }
  };

  const tabButton = (id: Tab, label: string, icon: React.ReactNode) => {
    const isActive = tab === id;
    return (
      <button
        key={id}
        type="button"
        role="tab"
        aria-selected={isActive}
        onClick={() => setTab(id)}
        className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium focus-visible:outline-2 focus-visible:outline-accent sm:px-4 sm:text-sm ${
          isActive ? SEGMENTED_TAB_ACTIVE : SEGMENTED_TAB_INACTIVE
        }`}
      >
        {icon}
        {label}
      </button>
    );
  };

  return (
    <div>
      <h1 className="text-center text-2xl font-semibold tracking-tight text-ink sm:text-3xl max-w-[32ch] mx-auto">
        Extract clean links from WhatsApp &amp; Telegram chats.
      </h1>
      <p className="mx-auto mt-2 max-w-[32ch] text-center text-sm text-secondary sm:text-base">
        No login needed. Removes duplicates &amp; trackers — 100% offline on your device.
      </p>

      <div className="mt-6 flex justify-center">
        <div
          className="inline-flex max-w-full flex-wrap justify-center gap-1 border border-strong bg-subtle p-1 rounded-lg"
          role="tablist"
          aria-label="Input method"
        >
          {TABS.map((t) => tabButton(t.id, t.label, t.icon))}
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2 border border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-300 px-3 py-2 text-sm rounded-lg"
        >
          <AlertTriangle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
          <span className="break-words flex-1">{error}</span>
          <button
            type="button"
            onClick={onClearError}
            aria-label="Dismiss error"
            className="shrink-0 p-0.5 hover:bg-red-500/20 rounded transition-colors"
          >
            <X aria-hidden="true" className="h-4 w-4" />
          </button>
        </div>
      )}

      {tab === "file" ? (
        <div className={`${CARD} mt-4 p-4 sm:p-6`}>
          <div
            onDragOver={(event) => {
              event.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            className={`flex flex-col items-center justify-center gap-3 border-2 border-dashed px-6 py-10 text-center transition-colors rounded-lg relative ${
              isDragging
                ? "border-accent bg-amber-50 dark:bg-amber-900/20"
                : "border-strong hover:border-accent hover:bg-subtle"
            }`}
          >
            <div className="relative flex items-center justify-center">
              <div className="absolute inset-0 rounded-full bg-accent/10 dark:bg-accent/20" aria-hidden="true" />
              <CloudUpload aria-hidden="true" className="h-8 w-8 text-secondary relative" />
            </div>
            <p className="text-sm font-medium text-ink">Drop your chat export file here</p>
            <p className="font-mono text-[11px] uppercase tracking-wider text-secondary">
              WhatsApp (.txt, .zip) or Telegram (.json, .html) · Never leaves your device
            </p>
            <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={openPicker}
                disabled={isParsing}
                className={PRIMARY_BUTTON}
              >
                <FileText aria-hidden="true" className="h-4 w-4" />
                Choose File(s)
              </button>
            </div>
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept=".txt,.zip,.json,.html"
            multiple
            className="hidden"
            aria-label="Choose one or more WhatsApp (.txt, .zip) or Telegram (.json, .html) chat exports"
            onChange={handleFileChange}
          />
          <p className="mt-4 text-center font-mono text-[11px] uppercase tracking-wider text-secondary">
            Up to 25 files (50 MB max) · Free &amp; Private
          </p>
        </div>
      ) : (
        <div className={`${CARD} mt-4 p-4 sm:p-6`}>
          <label htmlFor="chat-text" className="text-sm font-medium text-ink">
            Paste your WhatsApp chat text
          </label>
          <textarea
            id="chat-text"
            value={text}
            onChange={(event) => {
              setText(event.target.value);
              if (pasteError) setPasteError(null);
            }}
            rows={10}
            spellCheck={false}
            placeholder="01/12/2026, 09:03 - Maya: check this https://youtu.be/dQw4w9WgXcQ"
            className={`mt-2 w-full resize-y ${INPUT_BASE} py-3 px-3 font-mono text-xs text-url`}
          />
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button
              type="button"
              className={PRIMARY_BUTTON}
              disabled={isParsing || text.trim() === ""}
              onClick={handleExtractText}
            >
              <Link2 aria-hidden="true" className="h-4 w-4" />
              Extract Links
            </button>
            <button
              type="button"
              className={SECONDARY_BUTTON}
              disabled={isParsing}
              onClick={() => setText(SAMPLE_CHAT_TEXT)}
            >
              Load example chat
            </button>
          </div>
          {pasteError && (
            <div
              role="alert"
              className="mt-3 flex items-start gap-2 border border-strong bg-subtle px-3 py-2 text-sm text-secondary rounded-lg"
            >
              <AlertTriangle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
              <span className="break-words">{pasteError}</span>
            </div>
          )}
        </div>
      )}

      {isParsing && (
        <div className="mt-4 flex items-center justify-center gap-2 text-sm text-secondary" role="status">
          <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
          Parsing locally — zero uploads…
        </div>
      )}

      {tab !== "text" && (
        <div className="mt-4 text-center">
          <button
            type="button"
            onClick={onTrySample}
            disabled={isParsing}
            className={`${SECONDARY_BUTTON} px-4 py-2 text-sm`}
          >
            Try an example chat →
          </button>
        </div>
      )}

      <div className={`${CARD} mt-4`}>
        <button
          type="button"
          onClick={() => setGuideOpen((open) => !open)}
          aria-expanded={guideOpen}
          className={`flex w-full items-center justify-between px-4 py-3 text-left text-sm font-medium text-secondary hover:bg-subtle ${FOCUS_RING} rounded-xl`}
        >
          <span>How to export a chat</span>
          <ChevronDown
            aria-hidden="true"
            className={`h-4 w-4 shrink-0 transition-transform ${guideOpen ? "rotate-180" : ""}`}
          />
        </button>
        {guideOpen && (
          <div className="space-y-4 border-t border-hairline px-4 py-4 text-sm text-secondary">
            <div>
              <p className="font-medium text-ink">WhatsApp — Android</p>
              <ol className="mt-1 list-decimal space-y-1 pl-5">
                <li>Open the chat → ⋮ menu → More → Export chat.</li>
                <li>Choose <strong>Without Media</strong> — WhatsApp saves a <span className="font-mono text-xs">.txt</span> file (a <span className="font-mono text-xs">.zip</span> is also accepted).</li>
                <li>
                  <strong>Installed App (Fastest):</strong> Tap <strong>TraceDrop</strong> directly in the Android Share menu.
                </li>
                <li>
                  <strong>Website only:</strong> Tap <strong>Save to Drive</strong> (or <strong>Files</strong>) → return here →
                  <strong>Choose File(s)</strong> → pick the <span className="font-mono text-xs">.zip</span> from Drive / Recent.
                </li>
              </ol>
            </div>
            <div>
              <p className="font-medium text-ink">WhatsApp — iPhone</p>
              <ol className="mt-1 list-decimal space-y-1 pl-5">
                <li>Open the chat → tap the contact name at the top → scroll down → Export Chat.</li>
                <li>
                  Choose Without Media and save the <span className="font-mono text-xs">.txt</span> file.
                </li>
                <li>Drop that file above — nothing is uploaded anywhere.</li>
              </ol>
            </div>
            <div>
              <p className="font-medium text-ink">Telegram Desktop</p>
              <ol className="mt-1 list-decimal space-y-1 pl-5">
                <li>Open the chat → ⋮ menu → Export chat history.</li>
                <li>Uncheck Photos, Videos, and all media types.</li>
                <li>
                  Choose <span className="font-mono text-xs">JSON</span> or{" "}
                  <span className="font-mono text-xs">HTML</span> as the format → Export.
                </li>
                <li>
                  Drop the <span className="font-mono text-xs">result.json</span> or{" "}
                  <span className="font-mono text-xs">messages.html</span> above.
                </li>
              </ol>
              <p className="mt-2 text-xs text-secondary">
                Mac users: download Telegram Desktop from desktop.telegram.org (the Mac App Store
                version hides Export).
              </p>
              <p className="mt-3 text-xs text-muted">
                Exporting a chat is private — WhatsApp and Telegram never notify anyone.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}