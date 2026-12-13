import type { ExtractedLink } from "../../types/chat";
import { escapeHtml, CATEGORY_ORDER } from "./exportBookmarks";

/**
 * Self-contained offline HTML export (tracedrop-links.html).
 * Zero external scripts/fonts/requests. Clean responsive CSS with Light/Dark via prefers-color-scheme.
 * Security: strict HTML escaping + http/https protocol allowlist on href (same standard as exportBookmarks).
 * Links grouped by CATEGORY_ORDER, rendered as clickable cards with domain, URL, sender, timestamp, note.
 */
function isValidHttpUrl(url: string): boolean {
  try {
    const u = new URL(url);
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
}

export function exportHtmlPage(links: ExtractedLink[], title = "TraceDrop Exported Links"): string {
  const byCategory = new Map<string, ExtractedLink[]>();
  for (const link of links) {
    const arr = byCategory.get(link.category);
    if (arr) arr.push(link);
    else byCategory.set(link.category, [link]);
  }

  const sections: string[] = [];
  for (const category of CATEGORY_ORDER) {
    const categoryLinks = byCategory.get(category);
    if (!categoryLinks || categoryLinks.length === 0) continue;

    const cards: string[] = [];
    for (const link of categoryLinks) {
      // Security: only render clickable cards for http/https URLs
      const safeUrl = isValidHttpUrl(link.url) ? link.url : "#";
      const domain = safeUrl !== "#" ? new URL(safeUrl).hostname.replace(/^www\./, "") : "invalid-url";
      const noteHtml = link.note ? `<p class="note">${escapeHtml(link.note)}</p>` : "";
      const senderHtml = link.sender ? `<span class="sender">${escapeHtml(link.sender)}</span>` : "";
      const timestampHtml = link.timestamp ? `<span class="timestamp">${escapeHtml(link.timestamp)}</span>` : "";
      const metaParts = [senderHtml, timestampHtml].filter(Boolean).join(" · ");
      const metaHtml = metaParts ? `<p class="meta">${metaParts}</p>` : "";

      cards.push(`
        <a class="card" href="${escapeHtml(safeUrl)}" target="_blank" rel="noopener noreferrer">
          <span class="domain">${escapeHtml(domain)}</span>
          <p class="url">${escapeHtml(link.url)}</p>
          ${noteHtml}
          ${metaHtml}
        </a>
      `);
    }

    sections.push(`
      <section class="category-section">
        <h2 class="category-title">${escapeHtml(category)} <span class="count">${categoryLinks.length}</span></h2>
        <div class="card-grid">${cards.join("")}</div>
      </section>
    `);
  }

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(title)}</title>
  <style>
    :root {
      --canvas: #F6F5F1;
      --card: #FFFFFF;
      --subtle: #F0EFE9;
      --border: #DDD9D0;
      --strong-border: #C5C0B5;
      --ink: #18181B;
      --url: #1F2623;
      --secondary: #52525B;
      --muted: #64646E;
      --accent: #B45309;
    }
    @media (prefers-color-scheme: dark) {
      :root {
        --canvas: #121316;
        --card: #1B1D22;
        --subtle: #23262E;
        --border: #2A2D35;
        --strong-border: #3A3E4A;
        --ink: #F4F4F5;
        --url: #E4E4E7;
        --secondary: #A1A1AA;
        --muted: #71717A;
        --accent: #F59E0B;
      }
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background: var(--canvas); color: var(--ink); line-height: 1.5; padding: 1.5rem; }
    h1 { font-size: 1.5rem; font-weight: 600; margin-bottom: 1.5rem; }
    .category-section { margin-bottom: 2rem; }
    .category-title { display: flex; align-items: center; gap: 0.75rem; font-size: 1.125rem; font-weight: 600; margin-bottom: 1rem; color: var(--ink); }
    .count { font-family: 'JetBrains Mono', monospace; font-size: 0.875rem; color: var(--muted); background: var(--subtle); padding: 0.125rem 0.5rem; border-radius: 9999px; }
    .card-grid { display: grid; grid-template-columns: 1fr; gap: 0.75rem; }
    @media (min-width: 640px) { .card-grid { grid-template-columns: repeat(2, 1fr); } }
    @media (min-width: 1024px) { .card-grid { grid-template-columns: repeat(3, 1fr); } }
    .card { display: block; background: var(--card); border: 1px solid var(--border); border-radius: 12px; padding: 1rem; text-decoration: none; color: inherit; transition: border-color 0.15s, box-shadow 0.15s; box-shadow: 0 2px 0 0 var(--border); }
    .card:hover { border-color: var(--strong-border); box-shadow: 0 4px 0 0 var(--strong-border); }
    .domain { font-weight: 600; font-size: 1rem; color: var(--ink); }
    .url { font-family: 'JetBrains Mono', monospace; font-size: 0.8125rem; color: var(--url); margin-top: 0.375rem; word-break: break-all; overflow-wrap: anywhere; }
    .note { font-size: 0.875rem; color: var(--secondary); margin-top: 0.5rem; }
    .meta { font-size: 0.75rem; color: var(--muted); margin-top: 0.5rem; }
    .sender { font-weight: 500; }
    .timestamp { font-family: 'JetBrains Mono', monospace; }
    .empty { text-align: center; color: var(--muted); padding: 3rem; }
  </style>
</head>
<body>
  <h1>${escapeHtml(title)}</h1>
  ${sections.length > 0 ? sections.join("") : '<p class="empty">No links exported.</p>'}
</body>
</html>`;

  return html;
}