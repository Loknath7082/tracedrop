/**
 * Pure date-range filtering for parsed links.
 *
 * `nowMs` is injectable so the boundaries are deterministic in tests; the UI
 * omits it and uses the current clock. Non-`all` ranges require a valid
 * timestamp — undated links are excluded rather than assumed recent.
 */

export type DateRangeOption = "all" | "7d" | "30d" | "6m" | "year" | "custom";

const DAY_MS = 86_400_000;

/** Parse a `YYYY-MM-DD` bound to local start/end of day; `null` when unset/invalid. */
function parseCustomBound(value: string | undefined, isEnd: boolean): number | null {
  const trimmed = value?.trim() ?? "";
  if (trimmed === "") return null;
  const parts = trimmed.split("-");
  if (parts.length !== 3) return null;
  const [yearText, monthText, dayText] = parts;
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return null;
  const date = isEnd
    ? new Date(year, month - 1, day, 23, 59, 59, 999)
    : new Date(year, month - 1, day, 0, 0, 0, 0);
  // Reject overflow dates such as 2026-02-31 that roll into the next month.
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }
  return date.getTime();
}

export function matchesDateRange(
  timestampMs: number | undefined,
  range: DateRangeOption,
  nowMs: number = Date.now(),
  customStart?: string,
  customEnd?: string,
): boolean {
  if (range === "all") return true;

  if (range === "custom") {
    const startMs = parseCustomBound(customStart, false);
    const endMs = parseCustomBound(customEnd, true);
    if (startMs === null && endMs === null) return true;
    if (timestampMs === undefined || !Number.isFinite(timestampMs)) return false;
    if (startMs !== null && timestampMs < startMs) return false;
    if (endMs !== null && timestampMs > endMs) return false;
    return true;
  }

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
