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
  /** Raw WhatsApp timestamp string ("dd/mm/yyyy, hh:mm[:ss] [AM|PM]"), or "" when unknown. */
  timestamp: string;
  /** Number of tracking parameters stripped from this URL. */
  trackersStripped: number;
  /** True when the same canonical key was already seen earlier in the chat. */
  duplicate: boolean;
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
  /** File name or "Pasted text" — shown as source meta in the UI. */
  sourceName: string;
}

export type WorkerRequest =
  | { type: "PARSE_FILE"; file: File }
  | { type: "PARSE_TEXT"; text: string };

export type WorkerResponse =
  | { type: "RESULT"; result: ParseResult }
  | { type: "ERROR"; message: string };
