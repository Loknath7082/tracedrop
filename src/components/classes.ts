/**
 * Shared class strings for the 60-30-10 luxury craft UI (see `context/design.md`):
 * crisp 1px borders + physical bottom bevel, zero blurry shadows, zero colored
 * buttons — primary controls are solid matte ink, Burnt Amber only appears on
 * focus rings / hovers via `accent` utilities at the call site.
 */

export const CARD = "bevel border border-hairline bg-card";

export const PRIMARY_BUTTON =
  "inline-flex items-center justify-center gap-2 border border-ink bg-ink px-4 py-2 text-sm font-medium text-canvas transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-50";

export const SECONDARY_BUTTON =
  "inline-flex items-center justify-center gap-2 border border-strong bg-card px-4 py-2 text-sm font-medium text-ink transition-colors hover:bg-subtle focus-visible:outline-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-50";

export const ICON_BUTTON =
  "inline-flex items-center justify-center border border-hairline bg-card p-2 text-secondary transition-colors hover:bg-subtle hover:text-ink focus-visible:outline-2 focus-visible:outline-accent";

export const FOCUS_RING =
  "focus:outline-none focus-visible:outline-2 focus-visible:outline-accent";
