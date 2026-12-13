import type { ExtractedLink, LinkCategory } from "../../types/chat";

/**
 * Netscape / Chrome Bookmarks .html export with strict HTML entity escaping
 * (security control #2): & < > " ' are escaped in every URL, title, folder name.
 */
export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Deterministic category order for bookmarks subfolders. */
export const CATEGORY_ORDER: readonly LinkCategory[] = [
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

export function exportBookmarks(links: ExtractedLink[], title = "TraceDrop — Exported Links"): string {
  const lines: string[] = [
    "<!DOCTYPE NETSCAPE-Bookmark-file-1>",
    "<!-- This is an automatically generated file. -->",
    '<META HTTP-EQUIV="Content-Type" CONTENT="text/html; charset=UTF-8">',
    `<TITLE>${escapeHtml(title)}</TITLE>`,
    `<H1>${escapeHtml(title)}</H1>`,
    "<DL><p>",
  ];

  // Root folder: TraceDrop Links
  lines.push(`    <DT><H3>${escapeHtml("TraceDrop Links")}</H3>`);
  lines.push("    <DL><p>");

  // Group links by category
  const byCategory = new Map<LinkCategory, ExtractedLink[]>();
  for (const link of links) {
    const arr = byCategory.get(link.category);
    if (arr) arr.push(link);
    else byCategory.set(link.category, [link]);
  }

  // Output categories in deterministic order, omitting empty ones
  for (const cat of CATEGORY_ORDER) {
    const catLinks = byCategory.get(cat);
    if (!catLinks || catLinks.length === 0) continue;

    lines.push(`      <DT><H3>${escapeHtml(cat)}</H3>`);
    lines.push("      <DL><p>");
    for (const link of catLinks) {
      lines.push(`        <DT><A HREF="${escapeHtml(link.url)}">${escapeHtml(link.note || link.url)}</A>`);
    }
    lines.push("      </DL><p>");
  }

  lines.push("    </DL><p>");
  lines.push("</DL><p>");

  return `${lines.join("\n")}\n`;
}