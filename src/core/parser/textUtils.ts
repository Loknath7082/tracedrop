/**
 * Shared linear-time text helpers for the WhatsApp and Telegram parsers.
 *
 * The URL patterns are the single source of truth for both parsers:
 * two alternatives with no nested quantifiers (ReDoS-safe):
 *   1. Markdown links: [label](url)
 *   2. Plain URLs starting with http://, https:// or www.
 * The URL char class excludes whitespace and closing punctuation so
 * `(url)`, `url.`, `url]` never capture the trailing punctuation.
 */

/** Matcher for Markdown links and plain http(s)/www URLs. */
export function createLinkPattern(): RegExp {
  return /\[[^\]\n]*\]\(\s*([^)\s]+)\s*\)|((?:https?:\/\/|www\.)[^\s<>"'`)\]]+)/gi;
}

/** Matcher for plain http(s)/www URLs only. */
export function createBareUrlPattern(): RegExp {
  return /(?:https?:\/\/|www\.)[^\s<>"'`)\]]+/gi;
}

/**
 * Strip dangerous Unicode bidi controls used for filename/note spoofing:
 * embeddings/overrides `\u202A`–`\u202E` and isolates `\u2066`–`\u2069`.
 */
export function stripBidiControls(text: string): string {
  return text.replace(/[\u202A-\u202E\u2066-\u2069]/g, "");
}

/** Short plain-text context snippet for a link (URLs removed, whitespace collapsed). */
export function buildNoteSnippet(text: string): string {
  const withoutUrls = text.replace(createLinkPattern(), " ");
  const collapsed = withoutUrls.replace(/\s+/g, " ").trim();
  return stripBidiControls(collapsed).slice(0, 120);
}

/** Hex colors (`#fff`, `#1a2b3c`) must never become tags. */
const HEX_COLOR = /^(?:[0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/;

/**
 * Extract lowercase `#hashtags` from cleaned note text.
 *
 * Tags start with a letter, are 2–30 characters long (letters, digits, `_`,
 * `-`), and are deduplicated in first-seen order. URL fragments are ignored
 * both by stripping URLs first and by requiring a non-URL boundary before `#`.
 * Pure numeric and common hexadecimal color codes (`#123456`, `#fff`) are skipped.
 */
export function extractHashtags(text: string): string[] {
  const withoutUrls = text.replace(createLinkPattern(), " ");
  const pattern = /(^|[^\w#/])#([A-Za-z][A-Za-z0-9_-]{1,29})(?![A-Za-z0-9_-])/g;
  const tags: string[] = [];
  const seen = new Set<string>();
  let m: RegExpExecArray | null;
  while ((m = pattern.exec(withoutUrls)) !== null) {
    const tag = (m[2] ?? "").toLowerCase();
    if (tag === "" || HEX_COLOR.test(tag) || seen.has(tag)) continue;
    seen.add(tag);
    tags.push(tag);
  }
  return tags;
}

function toEpochMs(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  second: number,
  meridiem: string | undefined,
  zone: string | undefined,
): number | undefined {
  if (
    !Number.isInteger(year) ||
    year < 1900 ||
    year > 9999 ||
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > 31 ||
    minute < 0 ||
    minute > 59 ||
    second < 0 ||
    second > 59
  ) {
    return undefined;
  }

  let hour24 = hour;
  if (meridiem) {
    if (hour < 1 || hour > 12) return undefined;
    hour24 = (hour % 12) + (meridiem.toLowerCase() === "p" ? 12 : 0);
  } else if (hour < 0 || hour > 23) {
    return undefined;
  }

  if (zone) {
    // Zoned ISO date: interpret the wall time in the supplied offset.
    let ms = Date.UTC(year, month - 1, day, hour24, minute, second);
    const utcCheck = new Date(ms);
    if (
      utcCheck.getUTCFullYear() !== year ||
      utcCheck.getUTCMonth() !== month - 1 ||
      utcCheck.getUTCDate() !== day
    ) {
      return undefined;
    }
    if (zone.toUpperCase() !== "Z") {
      const sign = zone.startsWith("-") ? -1 : 1;
      const digits = zone.slice(1).replace(":", "");
      const offsetHours = Number(digits.slice(0, 2));
      const offsetMinutes = Number(digits.slice(2));
      if (!Number.isFinite(offsetHours) || !Number.isFinite(offsetMinutes)) return undefined;
      ms -= sign * (offsetHours * 60 + offsetMinutes) * 60_000;
    }
    return ms;
  }

  // Naive timestamps are interpreted in the user's local timezone so WhatsApp
  // and Telegram dates stay consistent with each other.
  const local = new Date(year, month - 1, day, hour24, minute, second);
  if (
    local.getFullYear() !== year ||
    local.getMonth() !== month - 1 ||
    local.getDate() !== day
  ) {
    return undefined;
  }
  return local.getTime();
}

/**
 * Parse a chat/export timestamp into epoch milliseconds.
 *
 * Handles ISO (`2026-12-01T10:00:00`, optional `Z`/`±HH:MM` offset),
 * `DD.MM.YY`, `DD.MM.YYYY`, `DD/MM/YYYY`, `DD-MM-YYYY`, and dotted or plain
 * `a.m.` / `p.m.` meridiem. Returns `undefined` when the date is missing or
 * unparseable. Linear regexes only — no ReDoS risk.
 */
export function parseTimestampMs(raw: string): number | undefined {
  const value = stripBidiControls(raw)
    .replace(/[\u200E\u200F\u202F\u00A0]/g, " ")
    .trim();
  if (value === "") return undefined;

  // ISO dates: Telegram JSON, and WhatsApp exports using YYYY-MM-DD.
  const iso =
    /^(\d{4})-(\d{2})-(\d{2})[T, ]+(\d{1,2}):(\d{2})(?::(\d{2}))?(?:\.\d{1,6})?(?:\s*([ap])\.?m\.?)?\s*(Z|[+-]\d{2}:?\d{2})?/i.exec(
      value,
    );
  if (iso) {
    return toEpochMs(
      Number(iso[1]),
      Number(iso[2]),
      Number(iso[3]),
      Number(iso[4]),
      Number(iso[5]),
      Number(iso[6] ?? "0"),
      iso[7],
      iso[8],
    );
  }

  // DMY dates: `01.12.26, 10:15 p.m.` (WhatsApp) and
  // `01.12.2026 10:00:00 UTC+03:00` (Telegram HTML title).
  const dmy =
    /^(\d{1,2})[./-](\d{1,2})[./-](\d{2,4})[, ]+(\d{1,2}):(\d{2})(?::(\d{2}))?(?:\s*([ap])\.?m\.?)?/i.exec(
      value,
    );
  if (!dmy) return undefined;

  const yearRaw = dmy[3] ?? "";
  let year = Number(yearRaw);
  if (yearRaw.length <= 2) year += year < 70 ? 2000 : 1900;

  return toEpochMs(
    year,
    Number(dmy[2]),
    Number(dmy[1]),
    Number(dmy[4]),
    Number(dmy[5]),
    Number(dmy[6] ?? "0"),
    dmy[7],
    undefined,
  );
}

/** Extract bare URL candidates from text (order preserved). */
export function extractBareUrlCandidates(text: string): string[] {
  const pattern = createBareUrlPattern();
  const out: string[] = [];
  let m: RegExpExecArray | null;
  while ((m = pattern.exec(text)) !== null) {
    out.push(m[0]);
    if (pattern.lastIndex === m.index) pattern.lastIndex += 1; // zero-length safety
  }
  return out;
}
