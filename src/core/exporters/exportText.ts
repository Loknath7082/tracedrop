import type { ExtractedLink } from "../../types/chat";
import { LINK_CATEGORIES } from "../../types/chat";

/**
 * Plain-text (.txt) export that opens cleanly on any phone or PC.
 * Links are grouped by category in deterministic LINK_CATEGORIES order
 * (empty categories omitted), each URL on its own line followed by
 * optional note / sender / timestamp lines. No Markdown or HTML syntax.
 */
function clean(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

export function exportText(links: ExtractedLink[]): string {
  if (links.length === 0) {
    return "TraceDrop Exported Links\n\nNo links exported.\n";
  }

  const byCategory = new Map<string, ExtractedLink[]>();
  for (const link of links) {
    const arr = byCategory.get(link.category);
    if (arr) arr.push(link);
    else byCategory.set(link.category, [link]);
  }

  const sections: string[] = [];
  for (const category of LINK_CATEGORIES) {
    const categoryLinks = byCategory.get(category);
    if (!categoryLinks || categoryLinks.length === 0) continue;

    const lines: string[] = [category, ""];
    categoryLinks.forEach((link, index) => {
      if (index > 0) lines.push("");
      lines.push(link.url);
      const note = clean(link.note);
      if (note) lines.push(`  Note: ${note}`);
      const sender = clean(link.sender);
      const timestamp = clean(link.timestamp);
      const meta = [sender, timestamp].filter(Boolean).join(" · ");
      if (meta) lines.push(`  From: ${meta}`);
    });
    sections.push(lines.join("\n"));
  }

  return `TraceDrop Exported Links\n\n${sections.join("\n\n")}\n`;
}
