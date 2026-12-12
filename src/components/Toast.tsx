interface ToastProps {
  message: string | null;
}

/** Minimal matte toast — solid ink pill, no shadow, bottom-center. */
export default function Toast({ message }: ToastProps) {
  if (!message) return null;
  return (
    <div
      className="pointer-events-none fixed inset-x-0 bottom-6 z-50 flex justify-center px-4"
      role="status"
      aria-live="polite"
    >
      <div className="bevel border border-strong bg-ink px-4 py-2 font-mono text-xs text-canvas sm:text-sm">
        {message}
      </div>
    </div>
  );
}
