import type { ParseResult } from "../../types/chat";

/**
 * Merge multiple `ParseResult`s (WhatsApp and Telegram, any mix) with
 * cross-file canonical deduplication.
 *
 * Each link keeps its original `duplicate` flag unless it collides across
 * sources — then it is re-marked as a duplicate so the merged stats and the
 * "Include Duplicates" UI stay consistent. `sourceFile` attribution is
 * preserved per link.
 */
export function mergeParseResults(results: ParseResult[]): ParseResult {
  const links: ParseResult["links"] = [];
  const seen = new Set<string>();
  let duplicatesSkipped = 0;
  let trackingRemoved = 0;
  let privateTextsIgnored = 0;
  const sourceFilesSet = new Set<string>();

  for (const result of results) {
    for (const sf of result.sourceFiles) sourceFilesSet.add(sf);
    for (const link of result.links) {
      const duplicate = seen.has(link.canonicalKey);
      if (duplicate) {
        duplicatesSkipped += 1;
      } else {
        seen.add(link.canonicalKey);
      }
      links.push(duplicate ? { ...link, duplicate: true } : link);
      trackingRemoved += link.trackersStripped;
    }
    privateTextsIgnored += result.stats.privateTextsIgnored;
  }

  const uniqueLinks = links.reduce((n, l) => n + (l.duplicate ? 0 : 1), 0);
  return {
    links,
    stats: { uniqueLinks, duplicatesSkipped, trackingRemoved, privateTextsIgnored },
    sourceFiles: [...sourceFilesSet],
  };
}
