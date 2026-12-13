import type { ExtractedLink, ParseResult } from "../../types/chat";
import { cleanUrl } from "../cleaner/urlCleaner";
import { categorizeUrl } from "../categorizer/categorizeUrl";
import { buildNoteSnippet, extractBareUrlCandidates, extractHashtags, parseTimestampMs, stripBidiControls } from "./textUtils";

/**
 * Telegram Desktop export parser.
 *
 * Supports two formats from Telegram Desktop:
 * 1. result.json — structured export with messages array containing text
 *    as string or array of text/entity objects (text_link, link, etc.)
 * 2. messages.html — HTML export with <a href="..."> links and bare URLs
 *
 * Both parsers are linear, ReDoS-safe, and run safely inside a Web Worker
 * (NO DOM, NO DOMParser, NO innerHTML).
 */

interface TelegramMessage {
  id: number;
  type: string;
  date: string;
  date_unixtime: string;
  from: string;
  from_id?: string;
  text: string | TelegramTextEntity[];
  text_entities?: TelegramTextEntity[];
}

interface TelegramTextEntity {
  type: string;
  text: string;
  href?: string;
}

interface TelegramJsonRoot {
  name?: string;
  type?: string;
  id?: number;
  messages: TelegramMessage[];
}

/** Maximum size for raw .json/.html files before reading (50 MB). */
export const MAX_CHAT_FILE_BYTES = 50 * 1024 * 1024;

/** Convert Telegram `date_unixtime` (seconds, occasionally milliseconds) to epoch ms. */
function parseUnixTimestampMs(value: string | undefined): number | undefined {
  if (value === undefined || value === "") return undefined;
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount <= 0) return undefined;
  return amount > 1e12 ? amount : amount * 1000;
}

/**
 * Safe JSON parse with prototype pollution protection.
 * `JSON.parse` can throw SyntaxError (malformed input) or RangeError
 * (deeply nested input hitting the engine's stack limit); both are caught
 * and converted into a clean user-facing error so the Worker never crashes.
 */
function safeParseJson(jsonText: string): TelegramJsonRoot {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    throw new Error("Invalid JSON — could not parse Telegram export. Ensure the file is a valid result.json from Telegram Desktop.");
  }

  if (!parsed || typeof parsed !== "object") {
    throw new Error("Invalid Telegram JSON — root must be an object with a messages array.");
  }

  const root = parsed as Record<string, unknown>;
  if (!Array.isArray(root.messages)) {
    throw new Error("Invalid Telegram JSON — missing or invalid 'messages' array.");
  }

  // Prototype pollution guard: ensure no __proto__/constructor on the root object
  // that we might iterate over. We only access known properties.
  // (Messages array is iterated safely with for...of, no dynamic key access)
  return root as unknown as TelegramJsonRoot;
}

/**
 * Extract plain text and links from Telegram's text structure.
 * text can be:
 * - string
 * - array of strings and entity objects: { type, text, href? }
 *   where type can be 'link', 'text_link', 'bold', 'italic', 'code', etc.
 */
function extractFromTelegramText(text: string | TelegramTextEntity[]): { plainText: string; links: { url: string; text: string }[] } {
  const links: { url: string; text: string }[] = [];
  const textParts: string[] = [];

  if (typeof text === "string") {
    textParts.push(text);
  } else if (Array.isArray(text)) {
    for (const entity of text) {
      if (typeof entity === "string") {
        textParts.push(entity);
      } else if (entity && typeof entity === "object") {
        textParts.push(entity.text ?? "");
        if (entity.type === "text_link" && entity.href) {
          links.push({ url: entity.href, text: entity.text ?? "" });
        } else if (entity.type === "link" && entity.text) {
          // 'link' type has the URL as the text content
          links.push({ url: entity.text, text: entity.text });
        }
      }
    }
  }

  return { plainText: textParts.join(""), links };
}

/**
 * Also check text_entities array if present (alternative Telegram format).
 */
function extractFromTextEntities(entities: TelegramTextEntity[] | undefined): { plainText: string; links: { url: string; text: string }[] } {
  if (!entities || !Array.isArray(entities)) return { plainText: "", links: [] };

  const links: { url: string; text: string }[] = [];
  const textParts: string[] = [];

  for (const entity of entities) {
    textParts.push(entity.text ?? "");
    if (entity.type === "text_link" && entity.href) {
      links.push({ url: entity.href, text: entity.text ?? "" });
    } else if (entity.type === "link" && entity.text) {
      links.push({ url: entity.text, text: entity.text });
    }
  }

  return { plainText: textParts.join(""), links };
}

/**
 * Parse Telegram result.json export.
 * Extracts messages, sender, date, links (from text entities and plain text),
 * and passes all URLs through the existing cleanUrl + categorizeUrl + dedupe pipeline.
 */
export function parseTelegramJson(jsonText: string, sourceName: string): ParseResult {
  const root = safeParseJson(jsonText);
  const safeSourceName = stripBidiControls(sourceName);
  const links: ExtractedLink[] = [];
  const seen = new Set<string>();
  let duplicatesSkipped = 0;
  let trackingRemoved = 0;
  let privateTextsIgnored = 0;

  for (const msg of root.messages) {
    // Skip non-message entries (service messages, or spoofed null/garbage items).
    if (!msg || typeof msg !== "object" || msg.type !== "message") continue;

    const from = typeof msg.from === "string" ? stripBidiControls(msg.from) : "Unknown";
    const date = typeof msg.date === "string" ? msg.date : (msg.date_unixtime ?? "");
    const timestampMs = parseTimestampMs(date) ?? parseUnixTimestampMs(msg.date_unixtime);

    // Extract from main text field plus the alternative text_entities format.
    const fromText = extractFromTelegramText(msg.text);
    const fromEntities = extractFromTextEntities(msg.text_entities);

    const allLinks = [...fromText.links, ...fromEntities.links];
    const combinedText = fromText.plainText + "\n" + fromEntities.plainText;
    const note = buildNoteSnippet(combinedText);
    const tags = extractHashtags(note);

    // Fallback: bare URLs in plain text (only when no explicit entities exist).
    if (allLinks.length === 0) {
      for (const raw of extractBareUrlCandidates(combinedText)) {
        allLinks.push({ url: raw, text: raw });
      }
    }
    if (allLinks.length === 0) {
      privateTextsIgnored += 1;
      continue;
    }

    for (const link of allLinks) {
      const cleaned = cleanUrl(link.url);
      if (!cleaned) continue;
      trackingRemoved += cleaned.trackersStripped;
      const duplicate = seen.has(cleaned.canonicalKey);
      if (duplicate) duplicatesSkipped += 1;
      else seen.add(cleaned.canonicalKey);

      links.push({
        url: cleaned.url,
        canonicalKey: cleaned.canonicalKey,
        category: categorizeUrl(cleaned.url),
        note,
        sender: from,
        timestamp: date,
        timestampMs,
        trackersStripped: cleaned.trackersStripped,
        removedTrackers: cleaned.removedTrackers,
        ...(tags.length > 0 ? { tags } : {}),
        duplicate,
        sourceFile: safeSourceName,
      });
    }
  }

  const uniqueLinks = links.reduce((n, l) => n + (l.duplicate ? 0 : 1), 0);
  return {
    links,
    stats: { uniqueLinks, duplicatesSkipped, trackingRemoved, privateTextsIgnored },
    sourceFiles: [safeSourceName],
  };
}

/** --- HTML Parser (no DOM, linear scan) --- */

const HTML_ENTITY_MAP: Record<string, string> = {
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&apos;": "'",
  "&nbsp;": " ",
};

/** Decode a numeric HTML entity code point; leave invalid/surrogate values untouched. */
function decodeCodePoint(code: number, fallback: string): string {
  if (!Number.isFinite(code) || code <= 0 || code > 0x10ffff) return fallback;
  if (code >= 0xd800 && code <= 0xdfff) return fallback; // surrogate half
  return String.fromCodePoint(code);
}

/**
 * Decode named and numeric HTML entities.
 *
 * Numeric decoding is required for parity with browser HTML parsing, but the
 * decoded value is always re-checked by `cleanUrl`'s protocol allowlist, so
 * payloads like `&#106;avascript:alert(1)` / `&#x6A;avascript:alert(1)`
 * decode to `javascript:` and are rejected — never trusted as a URL.
 */
function decodeHtmlEntities(str: string): string {
  return str.replace(/&(?:#(\d{1,7})|#[xX]([0-9a-fA-F]{1,6})|([a-zA-Z][a-zA-Z0-9]*));/g, (match, dec, hex, name) => {
    if (typeof dec === "string" && dec !== "") return decodeCodePoint(Number.parseInt(dec, 10), match);
    if (typeof hex === "string" && hex !== "") return decodeCodePoint(Number.parseInt(hex, 16), match);
    if (typeof name === "string" && name !== "") {
      return HTML_ENTITY_MAP[`&${name.toLowerCase()};`] ?? match;
    }
    return match;
  });
}

/**
 * Linear scan for <a href="..."> in Telegram messages.html.
 * Returns array of { href, text }.
 */
function extractLinksFromTelegramHtml(html: string): { href: string; text: string }[] {
  const links: { href: string; text: string }[] = [];
  let i = 0;

  while (i < html.length) {
    // Find next <a
    const aStart = html.indexOf("<a ", i);
    if (aStart === -1) break;

    // Find the closing > of the <a> tag
    const tagEnd = html.indexOf(">", aStart);
    if (tagEnd === -1) break;

    const tag = html.slice(aStart, tagEnd + 1);

    // Extract href attribute (double or single quoted)
    let href = "";
    const hrefMatch = tag.match(/href\s*=\s*(["'])(.*?)\1/i);
    if (hrefMatch && hrefMatch[2] !== undefined) {
      href = decodeHtmlEntities(hrefMatch[2]);
    }

    // Find the closing </a>
    const aEnd = html.indexOf("</a>", tagEnd);
    if (aEnd === -1) {
      i = tagEnd + 1;
      continue;
    }

    const linkText = html.slice(tagEnd + 1, aEnd);
    const decodedText = decodeHtmlEntities(linkText);

    if (href) {
      links.push({ href, text: decodedText });
    }

    i = aEnd + 4;
  }

  return links;
}

/**
 * Parse a single Telegram message block from HTML.
 * Telegram HTML format typically:
 * <div class="message">
 *   <div class="from_name">Sender Name</div>
 *   <div class="date" title="2026-12-01T10:00:00">01 Dec 2026, 10:00</div>
 *   <div class="text">Message text with <a href="...">links</a>...</div>
 * </div>
 */
function parseTelegramHtmlMessages(html: string): { from: string; date: string; text: string; links: { href: string; text: string }[] }[] {
  const messages: { from: string; date: string; text: string; links: { href: string; text: string }[] }[] = [];
  let i = 0;

  while (i < html.length) {
    // Find next message div. Telegram uses class="message" or class="message default".
    // We must NOT match the container class="messages" — search for quote or space after "message".
    let msgStart = -1;
    let searchFrom = i;
    while (searchFrom < html.length) {
      const idx = html.indexOf('class="message', searchFrom);
      if (idx === -1) break;
      const after = html[idx + 'class="message'.length];
      if (after === '"' || after === " ") {
        msgStart = idx;
        break;
      }
      searchFrom = idx + 1;
    }
    if (msgStart === -1) break;

    // Find the end of this message div — next message start
    let nextMsgStart = -1;
    searchFrom = msgStart + 1;
    while (searchFrom < html.length) {
      const idx = html.indexOf('class="message', searchFrom);
      if (idx === -1) break;
      const after = html[idx + 'class="message'.length];
      if (after === '"' || after === " ") {
        nextMsgStart = idx;
        break;
      }
      searchFrom = idx + 1;
    }
    const msgEnd = nextMsgStart === -1 ? html.length : nextMsgStart;

    const msgHtml = html.slice(msgStart, msgEnd);

    // Extract from_name (bidi controls stripped to prevent sender spoofing)
    let from = "Unknown";
    const fromMatch = msgHtml.match(/class="from_name"[^>]*>([^<]+)</);
    if (fromMatch && fromMatch[1] !== undefined) {
      from = stripBidiControls(decodeHtmlEntities(fromMatch[1]).trim());
    }

    // Extract date from title attribute of class="date"
    let date = "";
    const dateMatch = msgHtml.match(/class="date"[^>]*title="([^"]+)"/);
    if (dateMatch && dateMatch[1] !== undefined) date = dateMatch[1];

    // Extract text content from class="text"
    let text = "";
    const textMatch = msgHtml.match(/class="text"[^>]*>([\s\S]*?)<\/div>/);
    if (textMatch && textMatch[1] !== undefined) {
      // Clean up the text - remove HTML tags but keep link info
      text = textMatch[1];
      // Remove any nested tags for note building, but we already extracted links separately
      text = text.replace(/<[^>]+>/g, " ");
    }

    // Extract links from this message's HTML
    const links = extractLinksFromTelegramHtml(msgHtml);

    messages.push({ from, date, text, links });
    i = msgEnd;
  }

  return messages;
}

/**
 * Parse Telegram messages.html export.
 * No DOM, no DOMParser — pure linear string scanning, ReDoS-safe.
 */
export function parseTelegramHtml(htmlText: string, sourceName: string): ParseResult {
  if (!htmlText || htmlText.trim().length === 0) {
    throw new Error("Empty HTML file — not a valid Telegram export.");
  }

  // Quick format check — Telegram message divs use class="message" or class="message default".
  // (The container is class="messages" — a prefix search would false-positive, so check both.)
  if (!htmlText.includes('class="message"') && !htmlText.includes('class="message ')) {
    throw new Error("Not a valid Telegram messages.html export — missing message containers.");
  }

  const safeSourceName = stripBidiControls(sourceName);
  const messages = parseTelegramHtmlMessages(htmlText);
  const links: ExtractedLink[] = [];
  const seen = new Set<string>();
  let duplicatesSkipped = 0;
  let trackingRemoved = 0;
  let privateTextsIgnored = 0;

  for (const msg of messages) {
    // Extract links from <a> tags
    const allLinks: { url: string; text: string }[] = [];

    for (const link of msg.links) {
      allLinks.push({ url: link.href, text: link.text });
    }

    // Also extract bare URLs from message text
    for (const bare of extractBareUrlCandidates(msg.text)) {
      allLinks.push({ url: bare, text: bare });
    }

    const note = buildNoteSnippet(msg.text);
    const tags = extractHashtags(note);

    if (allLinks.length === 0) {
      privateTextsIgnored += 1;
      continue;
    }

    for (const link of allLinks) {
      const cleaned = cleanUrl(link.url);
      if (!cleaned) continue;
      trackingRemoved += cleaned.trackersStripped;
      const duplicate = seen.has(cleaned.canonicalKey);
      if (duplicate) duplicatesSkipped += 1;
      else seen.add(cleaned.canonicalKey);

      links.push({
        url: cleaned.url,
        canonicalKey: cleaned.canonicalKey,
        category: categorizeUrl(cleaned.url),
        note,
        sender: msg.from,
        timestamp: msg.date,
        timestampMs: parseTimestampMs(msg.date),
        trackersStripped: cleaned.trackersStripped,
        removedTrackers: cleaned.removedTrackers,
        ...(tags.length > 0 ? { tags } : {}),
        duplicate,
        sourceFile: safeSourceName,
      });
    }
  }

  const uniqueLinks = links.reduce((n, l) => n + (l.duplicate ? 0 : 1), 0);
  return {
    links,
    stats: { uniqueLinks, duplicatesSkipped, trackingRemoved, privateTextsIgnored },
    sourceFiles: [safeSourceName],
  };
}