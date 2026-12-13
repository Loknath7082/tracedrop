import type { ParseResult, WorkerRequest, WorkerResponse } from "../types/chat";
import { parseChatText } from "../core/parser/chatParser";
import { parseTelegramJson, parseTelegramHtml, MAX_CHAT_FILE_BYTES } from "../core/parser/telegramParser";
import { extractTextsFromZip, MAX_CHAT_FILES, MAX_TOTAL_BYTES } from "../core/parser/zipExtractor";
import { mergeParseResults } from "../core/parser/mergeResults";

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

const SUPPORTED_FILE = /\.(txt|json|html?)$/i;
const encoder = new TextEncoder();

/** Route one decoded chat file to the parser matching its extension. */
function parseByExtension(fileName: string, text: string, sourceName: string): ParseResult {
  if (/\.json$/i.test(fileName)) return parseTelegramJson(text, sourceName);
  if (/\.html?$/i.test(fileName)) return parseTelegramHtml(text, sourceName);
  return parseChatText(text, sourceName);
}

/** Read a chat file after enforcing the raw-size limit (before allocating a string). */
async function readChatFile(file: File, sourceName: string, errorPrefix: string): Promise<string> {
  const limit = /\.txt$/i.test(file.name) ? MAX_TOTAL_BYTES : MAX_CHAT_FILE_BYTES;
  if (file.size > limit) {
    throw new Error(`${errorPrefix}: "${sourceName}" exceeds the 50 MB limit.`);
  }
  return file.text();
}

/** Accumulate decompressed UTF-8 bytes and enforce the combined 50 MB guard. */
function addBytes(current: number, text: string): number {
  const next = current + encoder.encode(text).length;
  if (next > MAX_TOTAL_BYTES) {
    throw new Error("Combined Zip Bomb guard: decompressed size exceeds the 50 MB limit.");
  }
  return next;
}

/** Enforce the shared ≤5 chat-sources guard. */
function addChatFiles(current: number, count: number): number {
  const next = current + count;
  if (next > MAX_CHAT_FILES) {
    throw new Error(`Combined Zip Bomb guard: total chat sources ${next} exceeds the maximum of ${MAX_CHAT_FILES}.`);
  }
  return next;
}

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
          totalChatFiles = addChatFiles(totalChatFiles, texts.length);
          for (const t of texts) {
            // extractTextsFromZip already enforces its streaming guard;
            // this keeps the combined budget accurate across multiple zips.
            totalBytes = addBytes(totalBytes, t.content);
            allResults.push(parseByExtension(t.name, t.content, t.name));
          }
          continue;
        }

        if (!SUPPORTED_FILE.test(file.name)) {
          throw new Error("Unsupported file type — drop a WhatsApp (.txt/.zip) or Telegram (.json/.html) export.");
        }

        totalChatFiles = addChatFiles(totalChatFiles, 1);
        const text = await readChatFile(file, sourceName, "Combined Zip Bomb guard");
        totalBytes = addBytes(totalBytes, text);
        allResults.push(parseByExtension(file.name, text, sourceName));
      }

      return mergeParseResults(allResults);
    }
    case "PARSE_FILE": {
      const file = request.file!;

      if (/\.zip$/i.test(file.name)) {
        const buffer = await file.arrayBuffer();
        const texts = await extractTextsFromZip(buffer);
        return mergeParseResults(
          texts.map((t) => parseByExtension(t.name, t.content, t.name)),
        );
      }

      if (!SUPPORTED_FILE.test(file.name)) {
        throw new Error("Unsupported file type — drop a WhatsApp (.txt/.zip) or Telegram (.json/.html) export.");
      }

      const text = await readChatFile(file, file.name, "Zip Bomb guard");
      return parseByExtension(file.name, text, file.name);
    }
  }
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
