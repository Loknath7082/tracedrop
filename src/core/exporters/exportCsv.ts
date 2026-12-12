import type { ExtractedLink } from "../../types/chat";

/**
 * RFC 4180 CSV export + CSV formula-injection escaping (security control #4):
 * any cell starting with = + - @ TAB CR is prefixed with a single quote (').
 */

function csvCell(value: string): string {
  let v = value;
  if (/^[=+\-@\t\r]/.test(v)) v = `'${v}`;
  if (/[",\n\r]/.test(v)) v = `"${v.replace(/"/g, '""')}"`;
  return v;
}

export function exportCsv(links: ExtractedLink[]): string {
  const header = ["URL", "Category", "Source", "Sender", "Timestamp", "Note", "Trackers Stripped", "Duplicate"];
  const rows = links.map((l) =>
    [l.url, l.category, l.sourceFile, l.sender, l.timestamp, l.note, String(l.trackersStripped), l.duplicate ? "yes" : "no"]
      .map(csvCell)
      .join(","),
  );
  return [header.map(csvCell).join(","), ...rows].join("\r\n") + "\r\n";
}