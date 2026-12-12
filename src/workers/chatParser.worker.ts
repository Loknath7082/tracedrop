import type { ParseResult, WorkerRequest, WorkerResponse } from "../types/chat";
import { parseChatText, parseMultipleChats } from "../core/parser/chatParser";
import { parseTelegramJson, parseTelegramHtml, MAX_CHAT_FILE_BYTES } from "../core/parser/telegramParser";
import { extractTextsFromZip, MAX_CHAT_FILES, MAX_TOTAL_BYTES } from "../core/parser/zipExtractor";

/**
 * Web Worker entry — all heavy unzipping/parsing runs off the main thread.
 * Typed contract (see `context/architecture.md`):
 *   in : WorkerRequest  (PARSE_FILE | PARSE_TEXT | PARSE_FILES)
 *   out: WorkerResponse (RESULT | ERROR)
 */

// Structural worker scope (lib.webworker is not mixed into the DOM lib on purpose).
interface WorkerScope {
  onmessage: ((event: MessageEvent<WorkerRequest>) => void) | null;
  postMessage(message: WorkerResponse): void;
}
const workerSelf = self as unknown as WorkerScope;

async function handleRequest(request: WorkerRequest): Promise<ParseResult> {
  switch (request.type) {
    case "PARSE_TEXT": {
      return parseChatText(request.text, "Pasted text");
    }
    case "PARSE_FILES": {
      const { files, sourceNames } = request;
      const allResults: ParseResult[] = [];
      let totalChatFiles = 0;
      let totalBytes = 0;

      for (let i = 0; i < files.length; i++) {
        const file = files[i]!;
        const sourceName = sourceNames[i] ?? file.name;

        if (/\.zip$/i.test(file.name)) {
          const buffer = await file.arrayBuffer();
          const texts = await extractTextsFromZip(buffer);
          totalChatFiles += texts.length;
          for (const t of texts) {
            // extractTextsFromZip already enforces the streaming guard
            totalBytes += new TextEncoder().encode(t.content).length;
            if (totalBytes > MAX_TOTAL_BYTES) {
              throw new Error(`Combined Zip Bomb guard: decompressed size exceeds the 50 MB limit.`);
            }
            // Parse each extracted text as WhatsApp
            const result = parseChatText(t.content, t.name);
            allResults.push(result);
          }
        } else if (/\.txt$/i.test(file.name)) {
          totalChatFiles += 1;
          // Check raw .txt file size BEFORE reading (prevents allocating huge strings)
          if (file.size > MAX_TOTAL_BYTES) {
            throw new Error(`Combined Zip Bomb guard: .txt file "${sourceName}" exceeds the 50 MB limit.`);
          }
          const text = await file.text();
          totalBytes += new TextEncoder().encode(text).length;
          if (totalBytes > MAX_TOTAL_BYTES) {
            throw new Error(`Combined Zip Bomb guard: decompressed size exceeds the 50 MB limit.`);
          }
          const result = parseChatText(text, sourceName);
          allResults.push(result);
        } else if (/\.json$/i.test(file.name)) {
          totalChatFiles += 1;
          if (file.size > MAX_CHAT_FILE_BYTES) {
            throw new Error(`Combined Zip Bomb guard: .json file "${sourceName}" exceeds the 50 MB limit.`);
          }
          const text = await file.text();
          totalBytes += new TextEncoder().encode(text).length;
          if (totalBytes > MAX_TOTAL_BYTES) {
            throw new Error(`Combined Zip Bomb guard: decompressed size exceeds the 50 MB limit.`);
          }
          const result = parseTelegramJson(text, sourceName);
          allResults.push(result);
        } else if (/\.html?$/i.test(file.name)) {
          totalChatFiles += 1;
          if (file.size > MAX_CHAT_FILE_BYTES) {
            throw new Error(`Combined Zip Bomb guard: .html file "${sourceName}" exceeds the 50 MB limit.`);
          }
          const text = await file.text();
          totalBytes += new TextEncoder().encode(text).length;
          if (totalBytes > MAX_TOTAL_BYTES) {
            throw new Error(`Combined Zip Bomb guard: decompressed size exceeds the 50 MB limit.`);
          }
          const result = parseTelegramHtml(text, sourceName);
          allResults.push(result);
        } else {
          throw new Error("Unsupported file type — drop a WhatsApp (.txt/.zip) or Telegram (.json/.html) export.");
        }
      }

      if (totalChatFiles > MAX_CHAT_FILES) {
        throw new Error(`Combined Zip Bomb guard: total chat sources ${totalChatFiles} exceeds the maximum of ${MAX_CHAT_FILES}.`);
      }

      // Merge all results with cross-file deduplication
      return mergeParseResults(allResults);
    }
    case "PARSE_FILE": {
      const file = request.file!;
      const fileName = file.name;

      if (/\.zip$/i.test(fileName)) {
        const buffer = await file.arrayBuffer();
        const texts = await extractTextsFromZip(buffer);
        // For single zip, merge all texts and parse
        const sources = texts.map((t) => ({ name: t.name, text: t.content }));
        return parseMultipleChats(sources);
      }
      if (/\.txt$/i.test(fileName)) {
        // Check raw .txt file size BEFORE reading
        if (file.size > MAX_TOTAL_BYTES) {
          throw new Error(`Zip Bomb guard: .txt file "${fileName}" exceeds the 50 MB limit.`);
        }
        const text = await file.text();
        return parseChatText(text, fileName);
      }
      if (/\.json$/i.test(fileName)) {
        if (file.size > MAX_CHAT_FILE_BYTES) {
          throw new Error(`Zip Bomb guard: .json file "${fileName}" exceeds the 50 MB limit.`);
        }
        const text = await file.text();
        return parseTelegramJson(text, fileName);
      }
      if (/\.html?$/i.test(fileName)) {
        if (file.size > MAX_CHAT_FILE_BYTES) {
          throw new Error(`Zip Bomb guard: .html file "${fileName}" exceeds the 50 MB limit.`);
        }
        const text = await file.text();
        return parseTelegramHtml(text, fileName);
      }
      throw new Error("Unsupported file type — drop a WhatsApp (.txt/.zip) or Telegram (.json/.html) export.");
    }
  }
}

/** Merge multiple ParseResult with cross-file canonical deduplication. */
function mergeParseResults(results: ParseResult[]): ParseResult {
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
      links.push(link);
      trackingRemoved += link.trackersStripped;
    }
    // Note: privateTextsIgnored is not tracked per-link in the current structure
    // We'll sum the stats from each result
    privateTextsIgnored += result.stats.privateTextsIgnored;
  }

  const uniqueLinks = links.reduce((n, l) => n + (l.duplicate ? 0 : 1), 0);
  return {
    links,
    stats: { uniqueLinks, duplicatesSkipped, trackingRemoved, privateTextsIgnored },
    sourceFiles: [...sourceFilesSet],
  };
}

workerSelf.onmessage = (event: MessageEvent<WorkerRequest>) => {
  const request = event.data;
  void (async () => {
    try {
      const result = await handleRequest(request);
      const response: WorkerResponse = { type: "RESULT", result };
      workerSelf.postMessage(response);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown error while parsing the chat.";
      const response: WorkerResponse = { type: "ERROR", message };
      workerSelf.postMessage(response);
    }
  })();
};

export {};