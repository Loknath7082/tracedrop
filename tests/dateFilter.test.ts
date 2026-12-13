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

describe("matchesDateRange — custom range", () => {
  const START = "2026-06-01";
  const END = "2026-06-10";
  const at = (year: number, monthIndex: number, day: number, ...time: number[]) =>
    new Date(year, monthIndex, day, ...time).getTime();

  it("includes timestamps on both local bounds (start-of-day through end-of-day)", () => {
    expect(matchesDateRange(at(2026, 5, 1, 0, 0, 0, 0), "custom", NOW, START, END)).toBe(true);
    expect(matchesDateRange(at(2026, 5, 10, 23, 59, 59, 999), "custom", NOW, START, END)).toBe(true);
    expect(matchesDateRange(at(2026, 5, 5, 12, 0, 0), "custom", NOW, START, END)).toBe(true);
  });

  it("excludes timestamps just outside both bounds", () => {
    expect(matchesDateRange(at(2026, 4, 31, 23, 59, 59, 999), "custom", NOW, START, END)).toBe(false);
    expect(matchesDateRange(at(2026, 5, 11, 0, 0, 0, 0), "custom", NOW, START, END)).toBe(false);
  });

  it("supports a start-only bound", () => {
    expect(matchesDateRange(at(2026, 5, 1, 0, 0, 0, 0), "custom", NOW, START, "")).toBe(true);
    expect(matchesDateRange(at(2030, 0, 1, 0, 0, 0), "custom", NOW, START)).toBe(true);
    expect(matchesDateRange(at(2026, 4, 31, 23, 59, 59), "custom", NOW, START, "")).toBe(false);
  });

  it("supports an end-only bound", () => {
    expect(matchesDateRange(at(2026, 5, 10, 23, 59, 59, 999), "custom", NOW, "", END)).toBe(true);
    expect(matchesDateRange(at(2020, 0, 1, 0, 0, 0), "custom", NOW, undefined, END)).toBe(true);
    expect(matchesDateRange(at(2026, 5, 11, 0, 0, 0, 0), "custom", NOW, "", END)).toBe(false);
  });

  it("matches all links when both bounds are empty", () => {
    expect(matchesDateRange(at(2026, 5, 5, 12, 0, 0), "custom", NOW, "", "")).toBe(true);
    expect(matchesDateRange(at(2026, 5, 5, 12, 0, 0), "custom", NOW)).toBe(true);
  });

  it("excludes undated links when at least one bound is set", () => {
    expect(matchesDateRange(undefined, "custom", NOW, START, END)).toBe(false);
    expect(matchesDateRange(undefined, "custom", NOW, START, "")).toBe(false);
    expect(matchesDateRange(undefined, "custom", NOW, "", END)).toBe(false);
  });
});
