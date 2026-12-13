/**
 * URL cleaner: trailing-punctuation strip, www. normalization, strict
 * http/https protocol allowlist, tracking-param stripping (preserving v= / list=),
 * and canonical dedupe keys (YouTube video ID, Instagram shortcode,
 * X/Twitter status path, Amazon ASIN, normalized URL).
 *
 * All operations are linear-time string/URL operations — no catastrophic regex.
 */

export interface CleanedUrl {
  url: string;
  canonicalKey: string;
  trackersStripped: number;
  removedTrackers: string[];
}

/** Display domain for a URL (drops a leading `www.`), or the raw input when unparseable. */
export function getDomain(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

/** Exact tracking param names that are always stripped. */
const TRACKING_EXACT = new Set([
  "si",
  "fbclid",
  "igsh",
  "ref",
  "gclid",
  "gbraid",
  "wbraid",
  "yclid",
  "msclkid",
  "mc_cid",
  "mc_eid",
]);

/** Tracking param prefixes that are always stripped (utm_source, utm_medium, ...). */
const TRACKING_PREFIXES = ["utm_"];

/** Functional params that must NEVER be stripped. */
const PRESERVED_PARAMS = new Set(["v", "list"]);

/** Trailing characters stripped from a raw URL match: url. (url), url! url] ... */
const TRAILING_PUNCTUATION = new Set([".", ",", "!", "?", ";", ":", "'", '"', ")", "]", "}", ">"]);

/** WhatsApp formatting characters that can stick to the end of extracted URLs. */
const TRAILING_WHATSAPP_FORMATTING = new Set(["*", "_", "~"]);

function stripTrailingPunctuation(raw: string): string {
  let s = raw;
  for (;;) {
    const last = s.at(-1);
    if (last !== undefined && TRAILING_PUNCTUATION.has(last)) {
      s = s.slice(0, -1);
    } else if (last !== undefined && TRAILING_WHATSAPP_FORMATTING.has(last)) {
      s = s.slice(0, -1);
    } else {
      return s;
    }
  }
}

function youtubeCanonicalKey(u: URL): string | null {
  const host = u.hostname.toLowerCase().replace(/^www\./, "");
  if (host === "youtu.be") {
    const id = u.pathname.split("/").filter(Boolean)[0];
    return id ? `yt:${id}` : null;
  }
  if (host === "youtube.com" || host.endsWith(".youtube.com") || host === "youtube-nocookie.com" || host.endsWith(".youtube-nocookie.com")) {
    if (u.pathname === "/watch") {
      const v = u.searchParams.get("v");
      return v ? `yt:${v}` : null;
    }
    const m = /^\/(shorts|embed|live|v)\/([A-Za-z0-9_-]+)/.exec(u.pathname);
    if (m) return `yt:${m[2] ?? ""}`;
    return null;
  }
  return null;
}

function instagramCanonicalKey(u: URL): string | null {
  const host = u.hostname.toLowerCase().replace(/^www\./, "");
  if (host === "instagram.com" || host.endsWith(".instagram.com")) {
    const m = /^\/(p|reel|tv)\/([A-Za-z0-9_-]+)/.exec(u.pathname);
    if (m) return `ig:${m[2] ?? ""}`;
  }
  return null;
}

/** True for `x.com` / `twitter.com` and their subdomains (`mobile.`, `www.`). */
function isXHost(host: string): boolean {
  return (
    host === "x.com" ||
    host.endsWith(".x.com") ||
    host === "twitter.com" ||
    host.endsWith(".twitter.com")
  );
}

/** True for `amazon.com`, `amazon.co.uk`, `smile.amazon.com`, ... */
function isAmazonHost(host: string): boolean {
  return /(^|\.)amazon\./i.test(host);
}

/**
 * X / Twitter canonical key: all hosts share one path-only key, so share
 * params (`s`, `t`) and other query noise cannot split the same status.
 */
function xCanonicalKey(u: URL): string | null {
  if (!isXHost(u.hostname.toLowerCase())) return null;
  const path = u.pathname.length > 1 ? u.pathname.replace(/\/+$/, "") : u.pathname;
  return `x:${path}`;
}

/**
 * Amazon canonical key: `/dp/<ASIN>` and `/gp/product/<ASIN>` on the same
 * regional store collapse to one key regardless of the SEO slug.
 */
function amazonCanonicalKey(u: URL): string | null {
  const host = u.hostname.toLowerCase().replace(/^www\./, "");
  if (!isAmazonHost(host)) return null;
  const match = /\/(?:dp|gp\/product)\/([A-Za-z0-9]{10})(?:\/|$)/.exec(u.pathname);
  return match?.[1] ? `amz:${host}:${match[1].toUpperCase()}` : null;
}

function defaultCanonicalKey(u: URL): string {
  const host = u.hostname.toLowerCase().replace(/^www\./, "");
  const port = u.port ? `:${u.port}` : "";
  const path = u.pathname === "/" ? "" : u.pathname;
  // Hash fragments are ignored for dedupe (anchors rarely change the resource).
  return `${u.protocol}//${host}${port}${path}${u.search}`;
}

function canonicalKeyFor(u: URL): string {
  return (
    youtubeCanonicalKey(u) ??
    instagramCanonicalKey(u) ??
    xCanonicalKey(u) ??
    amazonCanonicalKey(u) ??
    defaultCanonicalKey(u)
  );
}

function stripTrackingParams(u: URL, removedTrackers: Set<string>): number {
  let removed = 0;
  const keys = [...u.searchParams.keys()];
  for (const key of keys) {
    const lower = key.toLowerCase();
    if (PRESERVED_PARAMS.has(lower)) continue;
    const isTracker = TRACKING_EXACT.has(lower) || TRACKING_PREFIXES.some((p) => lower.startsWith(p));
    if (isTracker) {
      u.searchParams.delete(key);
      removedTrackers.add(lower);
      removed += 1;
    }
  }
  if (u.searchParams.toString() === "") u.search = "";
  return removed;
}

/**
 * Strip ALL query parameters for Instagram /reel/, /p/, /tv/ URLs.
 * Covers igsh and randomized 4-letter params (avpt, fqnt, lqvp, hvrq, evlk, knvt, etc.).
 */
function stripInstagramParams(u: URL, removedTrackers: Set<string>): number {
  const host = u.hostname.toLowerCase().replace(/^www\./, "");
  if (host !== "instagram.com" && !host.endsWith(".instagram.com")) return 0;
  const path = u.pathname;
  if (!/^\/(p|reel|tv)\//.test(path)) return 0;

  let removed = 0;
  for (const key of [...u.searchParams.keys()]) {
    u.searchParams.delete(key);
    removedTrackers.add(key.toLowerCase());
    removed += 1;
  }
  if (u.searchParams.toString() === "") u.search = "";
  return removed;
}

/**
 * Strip X / Twitter share params `s` and `t`.
 * Scoped to X hosts so YouTube's functional `t=` timestamp is never touched.
 */
function stripXShareParams(u: URL, removedTrackers: Set<string>): number {
  let removed = 0;
  for (const key of [...u.searchParams.keys()]) {
    const lower = key.toLowerCase();
    if (lower === "s" || lower === "t") {
      u.searchParams.delete(key);
      removedTrackers.add(lower);
      removed += 1;
    }
  }
  if (u.searchParams.toString() === "") u.search = "";
  return removed;
}

/**
 * Strip Amazon `/ref=...` path segments (e.g. `/dp/ASIN/ref=sr_1_3`).
 * Query `ref=` is already handled by the global tracking denylist.
 */
function stripAmazonRefSegments(u: URL, removedTrackers: Set<string>): number {
  const segments = u.pathname.split("/");
  const kept: string[] = [];
  let removed = 0;
  for (const segment of segments) {
    if (/^ref(?:=|%3D)/i.test(segment)) {
      removedTrackers.add("ref");
      removed += 1;
    } else {
      kept.push(segment);
    }
  }
  if (removed > 0) {
    const path = kept.join("/");
    u.pathname = path === "" ? "/" : path;
  }
  return removed;
}

/**
 * Strip LinkedIn `rcm` query param on linkedin.com / www.linkedin.com.
 */
function stripLinkedInParams(u: URL, removedTrackers: Set<string>): number {
  const host = u.hostname.toLowerCase().replace(/^www\./, "");
  if (host !== "linkedin.com") return 0;

  let removed = 0;
  for (const key of [...u.searchParams.keys()]) {
    if (key.toLowerCase() === "rcm") {
      u.searchParams.delete(key);
      removedTrackers.add("rcm");
      removed += 1;
    }
  }
  if (u.searchParams.toString() === "") u.search = "";
  return removed;
}

/**
 * Strip YouTube `feature` query param when value is `shared` or `share`
 * on youtube.com / youtu.be.
 */
function stripYouTubeFeatureParam(u: URL, removedTrackers: Set<string>): number {
  const host = u.hostname.toLowerCase().replace(/^www\./, "");
  if (host !== "youtube.com" && host !== "youtu.be" && !host.endsWith(".youtube.com")) return 0;

  const feature = u.searchParams.get("feature");
  if (feature === "shared" || feature === "share") {
    u.searchParams.delete("feature");
    removedTrackers.add("feature");
    if (u.searchParams.toString() === "") u.search = "";
    return 1;
  }
  return 0;
}

/**
 * Clean one raw URL candidate. Returns null when the URL is rejected
 * (non-http(s) protocol, unparseable, or not a URL at all).
 */
export function cleanUrl(raw: string): CleanedUrl | null {
  let candidate = stripTrailingPunctuation(raw.trim());
  if (candidate.length === 0) return null;
  if (/^www\./i.test(candidate)) candidate = `https://${candidate}`;

  let u: URL;
  try {
    u = new URL(candidate);
  } catch {
    return null;
  }
  if (u.protocol !== "http:" && u.protocol !== "https:") return null;

  const host = u.hostname.toLowerCase();
  const removedTrackers = new Set<string>();
  const trackersStripped =
    stripTrackingParams(u, removedTrackers) +
    (isXHost(host) ? stripXShareParams(u, removedTrackers) : 0) +
    (isAmazonHost(host) ? stripAmazonRefSegments(u, removedTrackers) : 0) +
    stripInstagramParams(u, removedTrackers) +
    stripLinkedInParams(u, removedTrackers) +
    stripYouTubeFeatureParam(u, removedTrackers);
  return {
    url: u.toString(),
    canonicalKey: canonicalKeyFor(u),
    trackersStripped,
    removedTrackers: [...removedTrackers],
  };
}
