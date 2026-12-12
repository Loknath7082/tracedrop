import type { LinkCategory } from "../../types/chat";

/**
 * Deterministic domain classifier mapping a cleaned URL to one of the
 * 10 locked category pills from `context/spec.md`.
 */

const endsWith = (host: string, suffix: string): boolean =>
  host === suffix || host.endsWith(`.${suffix}`);

const SHOPPING_RE =
  /(^|\.)(amazon|ebay|etsy|aliexpress|walmart|target|bestbuy|temu|shein|rakuten|shopify|wish|aliexpress)\.[a-z]{2,}(\.[a-z]{2})?$/i;

const DOCS_WORK_SUFFIXES = [
  "docs.google.com",
  "sheets.google.com",
  "slides.google.com",
  "drive.google.com",
  "notion.so",
  "notion.site",
  "trello.com",
  "asana.com",
  "miro.com",
  "figma.com",
  "slack.com",
  "atlassian.net",
  "linear.app",
  "dropbox.com",
  "box.com",
  "evernote.com",
];

const LEARNING_SUFFIXES = [
  "medium.com",
  "dev.to",
  "wikipedia.org",
  "arxiv.org",
  "stackoverflow.com",
  "stackexchange.com",
  "superuser.com",
  "developer.mozilla.org",
  "coursera.org",
  "udemy.com",
  "substack.com",
  "news.ycombinator.com",
  "quora.com",
];

export function categorizeUrl(url: string): LinkCategory {
  let host: string;
  try {
    host = new URL(url).hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return "Other";
  }

  if (host === "youtu.be" || endsWith(host, "youtube.com") || endsWith(host, "youtube-nocookie.com")) {
    return "YouTube";
  }
  if (endsWith(host, "instagram.com")) return "Instagram";
  if (endsWith(host, "github.com") || endsWith(host, "github.io")) return "GitHub";
  if (host === "x.com" || endsWith(host, "twitter.com")) return "X";
  if (endsWith(host, "linkedin.com")) return "LinkedIn";
  if (endsWith(host, "facebook.com") || host === "fb.com" || endsWith(host, "fb.watch") || endsWith(host, "fb.me")) {
    return "Facebook";
  }
  if (SHOPPING_RE.test(host)) return "Shopping";
  if (DOCS_WORK_SUFFIXES.some((s) => endsWith(host, s))) return "Docs & Work";
  if (LEARNING_SUFFIXES.some((s) => endsWith(host, s))) return "Learning & Reading";
  return "Other";
}
