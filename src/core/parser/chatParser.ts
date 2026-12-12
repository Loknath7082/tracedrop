import type { ExtractedLink, ParseResult } from "../../types/chat";
import { cleanUrl } from "../cleaner/urlCleaner";
import { categorizeUrl } from "../categorizer/categorizeUrl";

/**
 * WhatsApp chat parser.
 *
 * Pipeline (mirrors `context/architecture.md`):
 *   Unicode normalize -> message split (Android & iPhone, multi-line join)
 *   -> ReDoS-safe URL extract -> protocol allowlist + param strip (cleanUrl)
 *   -> cross-file canonical dedupe -> categorize -> stats.
 */

export interface ChatMessage {
  timestamp: string;
  sender: string;
  text: string;
}

export interface ChatSource {
  name: string;
  text: string;
}

/**
 * Linear-time link matcher. Two alternatives, no nested quantifiers:
 *   1. Markdown links: [label](url)
 *   2. Plain URLs starting with http://, https:// or www.
 * The URL char class excludes whitespace and closing punctuation so
 * `(url)`, `url.`, `url]` never capture the trailing punctuation.
 */
function linkPattern(): RegExp {
  return /\[[^\]\n]*\]\(\s*([^)\s]+)\s*\)|((?:https?:\/\/|www\.)[^\s<>"'`)\]]+)/gi;
}

/** Extract raw URL candidates from arbitrary text (order preserved). */
export function extractRawUrls(text: string): string[] {
  const pattern = linkPattern();
  const out: string[] = [];
  let m: RegExpExecArray | null;
  while ((m = pattern.exec(text)) !== null) {
    const raw = m[1] ?? m[2];
    if (raw) out.push(raw);
    if (pattern.lastIndex === m.index) pattern.lastIndex += 1; // zero-length safety
  }
  return out;
}

/** Remove invisible Unicode marks WhatsApp sprinkles into exports. */
export function normalizeInvisibleUnicode(text: string): string {
  return text
    .replace(/\u200E/g, "") // LRM
    .replace(/\u200F/g, "") // RLM
    .replace(/\uFEFF/g, "") // BOM / ZWNBSP
    .replace(/\u202F/g, " ") // narrow no-break space (Android 12h clock: "2:32 PM")
    .replace(/\u00A0/g, " "); // no-break space
}

// Android:  "12/05/2024, 14:32 - Alice: message"   (also 12h: "2:32 PM")
const ANDROID_MSG = /^(\d{1,2}\/\d{1,2}\/\d{2,4}), (\d{1,2}:\d{2}(?::\d{2})?(?:\s?[AP]M)?) - (.*?): (.*)$/;
// Android system line: "12/05/2024, 09:00 - Messages and calls are end-to-end encrypted..."
const ANDROID_SYS = /^(\d{1,2}\/\d{1,2}\/\d{2,4}), (\d{1,2}:\d{2}(?::\d{2})?(?:\s?[AP]M)?) - (.*)$/;
// iPhone:   "[12/05/2024, 14:32:05] Alice: message"   (the \u200E inside [] is normalized away)
const IPHONE_MSG = /^\[(\d{1,2}\/\d{1,2}\/\d{2,4}), (\d{1,2}:\d{2}:\d{2}(?:\s?[AP]M)?)\] (.*?): (.*)$/;
const IPHONE_SYS = /^\[(\d{1,2}\/\d{1,2}\/\d{2,4}), (\d{1,2}:\d{2}:\d{2}(?:\s?[AP]M)?)\] (.*)$/;

function parseMessageLine(line: string): ChatMessage | null {
  let m = ANDROID_MSG.exec(line);
  if (m) return { timestamp: `${m[1] ?? ""}, ${m[2] ?? ""}`, sender: m[3] ?? "", text: m[4] ?? "" };
  m = IPHONE_MSG.exec(line);
  if (m) return { timestamp: `${m[1] ?? ""}, ${m[2] ?? ""}`, sender: m[3] ?? "", text: m[4] ?? "" };
  m = ANDROID_SYS.exec(line);
  if (m) return { timestamp: `${m[1] ?? ""}, ${m[2] ?? ""}`, sender: "WhatsApp", text: m[3] ?? "" };
  m = IPHONE_SYS.exec(line);
  if (m) return { timestamp: `${m[1] ?? ""}, ${m[2] ?? ""}`, sender: "WhatsApp", text: m[3] ?? "" };
  return null;
}

/**
 * Split normalized chat text into messages. Lines that do not start a new
 * message are continuation lines and are appended to the active message,
 * so a URL on line 2+ keeps the correct sender/date/note.
 */
export function splitMessages(text: string): ChatMessage[] {
  const normalized = normalizeInvisibleUnicode(text);
  const lines = normalized.split(/\r\n|\r|\n/);
  const messages: ChatMessage[] = [];
  for (const line of lines) {
    const msg = parseMessageLine(line);
    if (msg) {
      messages.push(msg);
    } else {
      const last = messages.at(-1);
      if (last) last.text += `\n${line}`;
    }
  }
  return messages;
}

/** Short plain-text context snippet for a link (URLs removed, whitespace collapsed). */
function buildNote(messageText: string): string {
  const withoutUrls = messageText.replace(linkPattern(), " ");
  const collapsed = withoutUrls.replace(/\s+/g, " ").trim();
  return collapsed.slice(0, 120);
}

/**
 * Parse a single WhatsApp chat text into links + stats.
 * Used by the worker for PARSE_TEXT and PARSE_FILE (single file).
 * `sourceName` is the file name or "Pasted text".
 */
export function parseChatText(text: string, sourceName: string): ParseResult {
  return parseMultipleChats([{ name: sourceName, text }]);
}

/**
 * Parse multiple WhatsApp chat texts with cross-file canonical deduplication.
 * Returns combined stats and links with `sourceFile` attribution.
 */
export function parseMultipleChats(sources: ChatSource[]): ParseResult {
  const links: ExtractedLink[] = [];
  const seen = new Set<string>();
  let duplicatesSkipped = 0;
  let trackingRemoved = 0;
  let privateTextsIgnored = 0;

  for (const source of sources) {
    const messages = splitMessages(source.text);
    for (const msg of messages) {
      const raws = extractRawUrls(msg.text);
      if (raws.length === 0) {
        privateTextsIgnored += 1;
        continue;
      }
      for (const raw of raws) {
        const cleaned = cleanUrl(raw);
        if (!cleaned) continue; // dangerous scheme / not a URL -> dropped
        trackingRemoved += cleaned.trackersStripped;
        const duplicate = seen.has(cleaned.canonicalKey);
        if (duplicate) {
          duplicatesSkipped += 1;
        } else {
          seen.add(cleaned.canonicalKey);
        }
        links.push({
          url: cleaned.url,
          canonicalKey: cleaned.canonicalKey,
          category: categorizeUrl(cleaned.url),
          note: buildNote(msg.text),
          sender: msg.sender,
          timestamp: msg.timestamp,
          trackersStripped: cleaned.trackersStripped,
          duplicate,
          sourceFile: source.name,
        });
      }
    }
  }

  const uniqueLinks = links.reduce((n, l) => n + (l.duplicate ? 0 : 1), 0);
  const sourceFiles = [...new Set(sources.map((s) => s.name))];
  return {
    links,
    stats: { uniqueLinks, duplicatesSkipped, trackingRemoved, privateTextsIgnored },
    sourceFiles,
  };
}