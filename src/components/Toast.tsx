export interface ToastAction {
  label: string;
  onAction: () => void;
}

interface ToastProps {
  message: string | null;
  actionLabel?: string;
  onAction?: () => void;
}

/** Minimal matte toast — solid ink pill, no shadow, bottom-center. */
export default function Toast({ message, actionLabel, onAction }: ToastProps) {
  if (!message) return null;
  return (
    <div
      className="pointer-events-none fixed inset-x-0 bottom-6 z-50 flex justify-center px-4"
      role="status"
      aria-live="polite"
    >
      <div className="pointer-events-auto bevel flex max-w-full items-center gap-3 border border-strong bg-ink px-4 py-2 font-mono text-xs text-canvas sm:text-sm">
        <span className="min-w-0 break-words">{message}</span>
        {actionLabel && onAction && (
          <button
            type="button"
            onClick={onAction}
            className="shrink-0 font-semibold underline underline-offset-2 hover:opacity-80 focus-visible:outline-2 focus-visible:outline-accent rounded"
          >
            {actionLabel}
          </button>
        )}
      </div>
    </div>
  );
}
