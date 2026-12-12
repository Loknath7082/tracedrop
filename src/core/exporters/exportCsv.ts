import type { ExtractedLink } from "../../types/chat";

/**
 * RFC 4180 CSV export + CSV formula-injection escaping (security control #4):
 * - any cell starting with = + - @ TAB CR (after optional leading whitespace) is prefixed with a single quote (')
 * - embedded newlines (\r\n / \n) inside cell values are normalized to single spaces
 *   so multi-line notes cannot smuggle a formula on line 2.
 */

function csvCell(value: string): string {
  let v = value;
  // Normalize embedded newlines to spaces to prevent multi-line formula smuggling
  v = v.replace(/\r\n|\r|\n/g, " ");
  // Guard against formula prefix after optional leading whitespace
  if (/^\s*[=+\-@\t\r]/.test(v)) v = `'${v}`;
  // RFC 4180 quoting for commas, quotes, newlines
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