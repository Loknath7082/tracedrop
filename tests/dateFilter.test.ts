import { describe, expect, it } from "vitest";
import { matchesDateRange, type DateRangeOption } from "../src/core/dateFilter";

const DAY_MS = 86_400_000;
const NOW = new Date(2026, 5, 15, 12, 0, 0).getTime(); // 15 Jun 2026, local noon

describe("matchesDateRange — all", () => {
  it("always includes links, even without a timestamp", () => {
    expect(matchesDateRange(NOW, "all", NOW)).toBe(true);
    expect(matchesDateRange(undefined, "all", NOW)).toBe(true);
  });
});

describe("matchesDateRange — rolling windows", () => {
  const windows: ReadonlyArray<{ range: DateRangeOption; days: number }> = [
    { range: "7d", days: 7 },
    { range: "30d", days: 30 },
    { range: "6m", days: 180 },
  ];

  it.each(windows)("$range includes the exact boundary and excludes 1 ms earlier", ({ range, days }) => {
    const boundary = NOW - days * DAY_MS;
    expect(matchesDateRange(boundary, range, NOW)).toBe(true);
    expect(matchesDateRange(boundary - 1, range, NOW)).toBe(false);
  });

  it.each(windows)("$range excludes undefined timestamps", ({ range }) => {
    expect(matchesDateRange(undefined, range, NOW)).toBe(false);
  });

  it("keeps future timestamps (they are newer than the cutoff)", () => {
    expect(matchesDateRange(NOW + DAY_MS, "7d", NOW)).toBe(true);
  });
});

describe("matchesDateRange — calendar year", () => {
  it("includes any timestamp in the same calendar year", () => {
    expect(matchesDateRange(new Date(2026, 0, 1, 0, 0, 0).getTime(), "year", NOW)).toBe(true);
    expect(matchesDateRange(new Date(2026, 11, 31, 23, 59, 59).getTime(), "year", NOW)).toBe(true);
  });

  it("excludes the previous year even when within 6 months", () => {
    // 31 Dec 2025 is less than 180 days before 15 Jun 2026, but not this year.
    const lastYear = new Date(2025, 11, 31, 23, 59, 59).getTime();
    expect(matchesDateRange(lastYear, "year", NOW)).toBe(false);
    expect(matchesDateRange(lastYear, "6m", NOW)).toBe(true);
  });

  it("excludes undefined timestamps", () => {
    expect(matchesDateRange(undefined, "year", NOW)).toBe(false);
  });
});
