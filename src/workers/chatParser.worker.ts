import type { ParseResult, WorkerRequest, WorkerResponse } from "../types/chat";
import { parseChatText } from "../core/parser/chatParser";
import { extractTextsFromZip } from "../core/parser/zipExtractor";

/**
 * Web Worker entry — all heavy unzipping/parsing runs off the main thread.
 * Typed contract (see `context/architecture.md`):
 *   in : WorkerRequest  (PARSE_FILE | PARSE_TEXT)
 *   out: WorkerResponse (RESULT | ERROR)
 */

// Structural worker scope (lib.webworker is not mixed into the DOM lib on purpose).
interface WorkerScope {
  onmessage: ((event: MessageEvent<WorkerRequest>) => void) | null;
  postMessage(message: WorkerResponse): void;
}
const workerSelf = self as unknown as WorkerScope;

async function handleRequest(request: WorkerRequest): Promise<ParseResult> {
  if (request.type === "PARSE_TEXT") {
    return parseChatText(request.text, "Pasted text");
  }

  const file = request.file;
  if (/\.zip$/i.test(file.name)) {
    const buffer = await file.arrayBuffer();
    const texts = await extractTextsFromZip(buffer);
    const combined = texts.map((t) => t.content).join("\n");
    return parseChatText(combined, file.name);
  }
  if (/\.txt$/i.test(file.name)) {
    const text = await file.text();
    return parseChatText(text, file.name);
  }
  throw new Error("Unsupported file type — drop a WhatsApp .txt or .zip export (Without Media).");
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
