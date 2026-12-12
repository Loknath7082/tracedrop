/**
 * Shared class strings for the 60-30-10 luxury craft UI (see `context/design.md`):
 * crisp 1px borders + physical bottom bevel, zero blurry shadows, zero colored
 * buttons — primary controls are solid matte ink, Burnt Amber only appears on
 * focus rings / hovers via `accent` utilities at the call site.
 */

export const CARD = "bevel border border-hairline bg-card rounded-xl";

export const CARD_LG = "bevel border border-hairline bg-card rounded-lg";

export const PRIMARY_BUTTON =
  "inline-flex items-center justify-center gap-2 border border-ink bg-ink px-4 py-2 text-sm font-medium text-canvas transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-50 rounded-lg";

export const SECONDARY_BUTTON =
  "inline-flex items-center justify-center gap-2 border border-strong bg-card px-4 py-2 text-sm font-medium text-ink transition-colors hover:bg-subtle focus-visible:outline-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-50 rounded-lg";

export const ICON_BUTTON =
  "inline-flex items-center justify-center border border-hairline bg-card p-2 text-secondary transition-colors hover:bg-subtle hover:text-ink focus-visible:outline-2 focus-visible:outline-accent rounded-lg";

export const FOCUS_RING =
  "focus:outline-none focus-visible:outline-2 focus-visible:outline-accent";

export const INPUT_BASE =
  "border border-hairline bg-card text-ink placeholder:text-muted transition-colors focus:bg-card rounded-lg";

/** High-contrast segmented tabs (M4.7): active = elevated surface + strong border + primary ink; inactive = readable secondary ink */
export const SEGMENTED_TAB_ACTIVE =
  "bevel border border-strong bg-card text-ink font-medium rounded-lg shadow-sm";

export const SEGMENTED_TAB_INACTIVE =
  "text-secondary hover:text-ink hover:bg-subtle rounded-lg transition-colors";

/** Tappable category pills with affordance (M4.7): card surface + 1px border + subtle bevel + hover border darkening */
export const PILL_BASE =
  "inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium border border-hairline bg-card rounded-full bevel-sm transition-colors";

export const PILL_ACTIVE =
  "bg-ink text-canvas border-ink";

export const PILL_INACTIVE =
  "text-secondary hover:border-strong hover:bg-subtle";