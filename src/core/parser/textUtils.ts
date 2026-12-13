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
