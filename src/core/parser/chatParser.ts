import type { ExtractedLink, ParseResult } from "../../types/chat";
import { cleanUrl } from "../cleaner/urlCleaner";
import { categorizeUrl } from "../categorizer/categorizeUrl";
import { buildNoteSnippet, createLinkPattern, extractHashtags, parseTimestampMs, stripBidiControls } from "./textUtils";

/**
 * WhatsApp chat parser.
 *
 * Pipeline (mirrors `context/architecture.md`):
 *   Unicode normalize -> message split (Android & iPhone, multi-line join)
 *   -> ReDoS-safe URL extract -> protocol allowlist + param strip (cleanUrl)
 *   -> cross-file canonical dedupe -> categorize -> stats.
 */

interface ChatMessage {
  timestamp: string;
  sender: string;
  text: string;
}

interface ChatSource {
  name: string;
  text: string;
}

/** Extract raw URL candidates from arbitrary text (order preserved). */
export function extractRawUrls(text: string): string[] {
  const pattern = createLinkPattern();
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
  return stripBidiControls(
    text
      .replace(/\u200E/g, "") // LRM
      .replace(/\u200F/g, "") // RLM
      .replace(/\uFEFF/g, "") // BOM / ZWNBSP
      .replace(/\u202F/g, " ") // narrow no-break space (Android 12h clock: "2:32 PM")
      .replace(/\u00A0/g, " "), // no-break space
  );
}

// Dates: `DD/MM/YY`, `DD.MM.YYYY`, `DD-MM-YYYY`, and `YYYY-MM-DD`.
const CHAT_DATE = String.raw`(?:\d{4}-\d{2}-\d{2}|\d{1,2}[./-]\d{1,2}[./-]\d{2,4})`;
// Times: `14:32`, `2:32 PM`, `10:15 p.m.`, `09:05:22`.
const CHAT_TIME = String.raw`\d{1,2}:\d{2}(?::\d{2})?(?:\s?[APap]\.?[Mm]\.?)?`;

// Android:  "12/05/2024, 14:32 - Alice: message"   (also 12h: "2:32 PM")
const ANDROID_MSG = new RegExp(String.raw`^(${CHAT_DATE}), (${CHAT_TIME}) - (.*?): (.*)$`);
// Android system line: "12/05/2024, 09:00 - Messages and calls are end-to-end encrypted..."
const ANDROID_SYS = new RegExp(String.raw`^(${CHAT_DATE}), (${CHAT_TIME}) - (.*)$`);
// iPhone:   "[12/05/2024, 14:32:05] Alice: message"   (the \u200E inside [] is normalized away)
const IPHONE_MSG = new RegExp(String.raw`^\[(${CHAT_DATE}), (${CHAT_TIME})\] (.*?): (.*)$`);
const IPHONE_SYS = new RegExp(String.raw`^\[(${CHAT_DATE}), (${CHAT_TIME})\] (.*)$`);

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

/**
 * Parse a single WhatsApp chat text into links + stats.
 * Used by the worker for PARSE_TEXT and PARSE_FILE (single file).
 * `sourceName` is the file name or "Pasted text".
 */
export function parseChatText(text: string, sourceName: string): ParseResult {
  const result = parseMultipleChats([{ name: sourceName, text }]);
  // Plain-text fallback: if no timestamped WhatsApp messages were found,
  // extract bare URLs directly from the raw text (e.g. tracedrop-links.txt).
  if (result.links.length === 0 && result.stats.privateTextsIgnored === 0) {
    return parsePlainTextFallback(text, sourceName);
  }
  return result;
}

/**
 * Fallback parser for plain-text files that contain only URLs (one per line or space-separated)
 * without WhatsApp timestamp formatting. Extracts bare URLs directly from raw text.
 */
function parsePlainTextFallback(text: string, sourceName: string): ParseResult {
  const raws = extractRawUrls(text);
  const links = [];
  const seen = new Set<string>();
  let duplicatesSkipped = 0;
  let trackingRemoved = 0;

  for (const raw of raws) {
    const cleaned = cleanUrl(raw);
    if (!cleaned) continue;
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
      note: "",
      sender: "",
      timestamp: "",
      timestampMs: undefined,
      trackersStripped: cleaned.trackersStripped,
      removedTrackers: cleaned.removedTrackers,
      duplicate,
      sourceFile: sourceName,
    });
  }

  const uniqueLinks = links.reduce((n, l) => n + (l.duplicate ? 0 : 1), 0);
  return {
    links,
    stats: { uniqueLinks, duplicatesSkipped, trackingRemoved, privateTextsIgnored: 0 },
    sourceFiles: [sourceName],
  };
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
  // Sanitize source names once so links and sourceFiles always agree and
  // bidi-override filename spoofing never reaches the UI or exports.
  const safeSources = sources.map((source) => ({
    name: stripBidiControls(source.name),
    text: source.text,
  }));

  for (const source of safeSources) {
    const messages = splitMessages(source.text);
    for (const msg of messages) {
      const raws = extractRawUrls(msg.text);
      if (raws.length === 0) {
        privateTextsIgnored += 1;
        continue;
      }
      const timestampMs = parseTimestampMs(msg.timestamp);
      const note = buildNoteSnippet(msg.text);
      const tags = extractHashtags(note);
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
          note,
          sender: msg.sender,
          timestamp: msg.timestamp,
          timestampMs,
          trackersStripped: cleaned.trackersStripped,
          removedTrackers: cleaned.removedTrackers,
          ...(tags.length > 0 ? { tags } : {}),
          duplicate,
          sourceFile: source.name,
        });
      }
    }
  }

  const uniqueLinks = links.reduce((n, l) => n + (l.duplicate ? 0 : 1), 0);
  const sourceFiles = [...new Set(safeSources.map((s) => s.name))];
  return {
    links,
    stats: { uniqueLinks, duplicatesSkipped, trackingRemoved, privateTextsIgnored },
    sourceFiles,
  };
}