import type { ExtractedLink } from "../../types/chat";
import { getDomain } from "../cleaner/urlCleaner";

/**
 * Notion/Obsidian-ready Markdown export.
 * Produces clean Markdown with proper escaping for brackets and parentheses
 * in link text and notes.
 */
function escapeMarkdown(value: string): string {
  return value
    .replace(/\\/g, "\\\\") // escape backslashes first
    .replace(/\[/g, "\\[").replace(/\]/g, "\\]") // escape brackets
    .replace(/\(/g, "\\(").replace(/\)/g, "\\)"); // escape parentheses
}

export function exportMarkdown(links: ExtractedLink[], title = "TraceDrop Exported Links"): string {
  const lines: string[] = [`# ${escapeMarkdown(title)}`, ""];

  for (const link of links) {
    const domain = getDomain(link.url);
    const notePart = link.note ? ` — ${escapeMarkdown(link.note)}` : "";
    lines.push(`- [${escapeMarkdown(domain)}](${link.url})${notePart}`);
  }

  return lines.join("\n") + "\n";
}