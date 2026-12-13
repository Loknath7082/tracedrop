/**
 * Pure date-range filtering for parsed links.
 *
 * `nowMs` is injectable so the boundaries are deterministic in tests; the UI
 * omits it and uses the current clock. Non-`all` ranges require a valid
 * timestamp — undated links are excluded rather than assumed recent.
 */

export type DateRangeOption = "all" | "7d" | "30d" | "6m" | "year";

const DAY_MS = 86_400_000;

export function matchesDateRange(
  timestampMs: number | undefined,
  range: DateRangeOption,
  nowMs: number = Date.now(),
): boolean {
  if (range === "all") return true;
  if (timestampMs === undefined || !Number.isFinite(timestampMs)) return false;

  switch (range) {
    case "7d":
      return timestampMs >= nowMs - 7 * DAY_MS;
    case "30d":
      return timestampMs >= nowMs - 30 * DAY_MS;
    case "6m":
      return timestampMs >= nowMs - 180 * DAY_MS;
    case "year":
      return new Date(timestampMs).getFullYear() === new Date(nowMs).getFullYear();
  }
}
