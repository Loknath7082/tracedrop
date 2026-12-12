import type { ParseResult, WorkerRequest, WorkerResponse } from "../types/chat";
import { parseChatText, parseMultipleChats } from "../core/parser/chatParser";
import { extractTextsFromZip } from "../core/parser/zipExtractor";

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

const MAX_TXT_FILES = 5;
const MAX_TOTAL_BYTES = 50 * 1024 * 1024; // 50 MB

async function handleRequest(request: WorkerRequest): Promise<ParseResult> {
  switch (request.type) {
    case "PARSE_TEXT": {
      return parseChatText(request.text, "Pasted text");
    }
    case "PARSE_FILES": {
      const { files, sourceNames } = request;
      const sources: Array<{ name: string; text: string }> = [];
      let totalTxtFiles = 0;
      let totalBytes = 0;

      for (let i = 0; i < files.length; i++) {
        const file = files[i]!;
        const sourceName = sourceNames[i] ?? file.name;

        if (/\.zip$/i.test(file.name)) {
          const buffer = await file.arrayBuffer();
          const texts = await extractTextsFromZip(buffer);
          totalTxtFiles += texts.length;
          for (const t of texts) {
            // extractTextsFromZip already enforces the streaming guard
            totalBytes += new TextEncoder().encode(t.content).length;
            if (totalBytes > MAX_TOTAL_BYTES) {
              throw new Error(`Combined Zip Bomb guard: decompressed size exceeds the 50 MB limit.`);
            }
            sources.push({ name: t.name, text: t.content }); // Use sanitized name from extractor
          }
        } else if (/\.txt$/i.test(file.name)) {
          totalTxtFiles += 1;
          // Check raw .txt file size BEFORE reading (prevents allocating huge strings)
          if (file.size > MAX_TOTAL_BYTES) {
            throw new Error(`Combined Zip Bomb guard: .txt file "${sourceName}" exceeds the 50 MB limit.`);
          }
          const text = await file.text();
          totalBytes += new TextEncoder().encode(text).length;
          if (totalBytes > MAX_TOTAL_BYTES) {
            throw new Error(`Combined Zip Bomb guard: decompressed size exceeds the 50 MB limit.`);
          }
          sources.push({ name: sourceName, text });
        } else {
          throw new Error("Unsupported file type — drop a WhatsApp .txt or .zip export (Without Media).");
        }
      }

      if (totalTxtFiles > MAX_TXT_FILES) {
        throw new Error(`Combined Zip Bomb guard: total .txt sources ${totalTxtFiles} exceeds the maximum of ${MAX_TXT_FILES}.`);
      }

      return parseMultipleChats(sources);
    }
    case "PARSE_FILE": {
      const file = request.file!;
      const fileName = file.name;
      if (/\.zip$/i.test(fileName)) {
        const buffer = await file.arrayBuffer();
        const texts = await extractTextsFromZip(buffer);
        const combined = texts.map((t) => t.content).join("\n");
        return parseChatText(combined, fileName);
      }
      if (/\.txt$/i.test(fileName)) {
        // Check raw .txt file size BEFORE reading
        if (file.size > MAX_TOTAL_BYTES) {
          throw new Error(`Zip Bomb guard: .txt file "${fileName}" exceeds the 50 MB limit.`);
        }
        const text = await file.text();
        return parseChatText(text, fileName);
      }
      throw new Error("Unsupported file type — drop a WhatsApp .txt or .zip export (Without Media).");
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

export {};