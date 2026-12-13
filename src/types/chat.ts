/**
 * Shared domain types for TraceDrop.
 * Mirrors the contracts locked in `context/architecture.md`.
 */

export type LinkCategory =
  | "YouTube"
  | "Instagram"
  | "GitHub"
  | "X"
  | "LinkedIn"
  | "Facebook"
  | "Shopping"
  | "Docs & Work"
  | "Learning & Reading"
  | "Other";

export const LINK_CATEGORIES: readonly LinkCategory[] = [
  "YouTube",
  "Instagram",
  "GitHub",
  "X",
  "LinkedIn",
  "Facebook",
  "Shopping",
  "Docs & Work",
  "Learning & Reading",
  "Other",
];

export interface ExtractedLink {
  /** Cleaned URL: protocol allowlisted, tracking params stripped. */
  url: string;
  /** Canonical dedupe key (YouTube video ID, Instagram shortcode, or normalized URL). */
  canonicalKey: string;
  category: LinkCategory;
  /** Short context snippet from the message that contained the link. */
  note: string;
  sender: string;
  /** Raw export timestamp (WhatsApp or Telegram, any supported international format), or "" when unknown. */
  timestamp: string;
  /**
   * Parsed timestamp in epoch milliseconds (local time for naive dates, UTC
   * for zoned ISO), or `undefined` when the date is missing/unparseable.
   */
  timestampMs?: number;
  /** Number of tracking parameters stripped from this URL. */
  trackersStripped: number;
  /** Exact tracker param names stripped from this URL (deduplicated). */
  removedTrackers: string[];
  /** Lowercase `#hashtags` extracted from the cleaned message note (deduplicated). */
  tags?: string[];
  /** True when the same canonical key was already seen earlier in the chat. */
  duplicate: boolean;
  /** Filename of the originating chat source (e.g., "chat1.txt"). */
  sourceFile: string;
}

export interface ParseStats {
  uniqueLinks: number;
  duplicatesSkipped: number;
  trackingRemoved: number;
  privateTextsIgnored: number;
}

export interface ParseResult {
  links: ExtractedLink[];
  stats: ParseStats;
  /** All merged source filenames (e.g., ["chat1.txt", "chat2.zip"]). */
  sourceFiles: string[];
}

export type WorkerRequest =
  | { type: "PARSE_FILE"; file: File }
  | { type: "PARSE_TEXT"; text: string }
  | { type: "PARSE_FILES"; files: File[]; sourceNames: string[] };

export type WorkerResponse =
  | { type: "RESULT"; result: ParseResult }
  | { type: "ERROR"; message: string };