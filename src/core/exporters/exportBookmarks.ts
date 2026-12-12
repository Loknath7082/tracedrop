import type { ExtractedLink } from "../../types/chat";

/**
 * Netscape / Chrome Bookmarks .html export with strict HTML entity escaping
 * (security control #2): & < > " ' are escaped in every URL and title/note.
 */

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function exportBookmarks(links: ExtractedLink[], title = "TraceDrop — Exported Links"): string {
  const lines: string[] = [
    "<!DOCTYPE NETSCAPE-Bookmark-file-1>",
    "<!-- This is an automatically generated file. -->",
    '<META HTTP-EQUIV="Content-Type" CONTENT="text/html; charset=UTF-8">',
    `<TITLE>${escapeHtml(title)}</TITLE>`,
    `<H1>${escapeHtml(title)}</H1>`,
    "<DL><p>",
  ];
  for (const link of links) {
    lines.push(`    <DT><A HREF="${escapeHtml(link.url)}">${escapeHtml(link.note || link.url)}</A>`);
  }
  lines.push("</DL><p>");
  return `${lines.join("\n")}\n`;
}
