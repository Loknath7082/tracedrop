import type { ExtractedLink } from "../../types/chat";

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

function getDomain(url: string): string {
  try {
    const hostname = new URL(url).hostname;
    return hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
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