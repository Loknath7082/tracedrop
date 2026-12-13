import { useCallback, useEffect, useRef, useState } from "react";
import type { ParseResult, WorkerRequest, WorkerResponse } from "../types/chat";

export interface UseChatParser {
  parseText: (text: string, sourceName?: string) => void;
  addFiles: (files: File[]) => void;
  reset: () => void;
  clearError: () => void;
  isParsing: boolean;
  result: ParseResult | null;
  error: string | null;
}

interface PendingRequest {
  request: WorkerRequest;
  /**
   * Only set for PARSE_TEXT — the locked worker contract hardcodes
   * "Pasted text" as sourceName, so the hook re-labels the result instead.
   */
  sourceName: string | null;
}

const MAX_FILE_BYTES = 50 * 1024 * 1024;
const SUPPORTED_EXTS = new Set([".txt", ".zip", ".json", ".html"]);

function validateChatFile(file: File): { valid: boolean; error: string | null } {
  const ext = file.name.toLowerCase().slice(file.name.lastIndexOf("."));
  if (file.size > MAX_FILE_BYTES) {
    return { valid: false, error: "File is too large (max 50 MB). Export without media in WhatsApp or Telegram." };
  }
  if (!SUPPORTED_EXTS.has(ext)) {
    return { valid: false, error: "Unsupported file type. Use WhatsApp (.txt, .zip) or Telegram (.json, .html)." };
  }
  return { valid: true, error: null };
}

/**
 * Owns the `chatParser.worker.ts` Web Worker lifecycle.
 *
 * The worker message contract is locked in `context/architecture.md` and
 * carries no request id, so staleness is guarded hook-side instead: requests
 * are serialized (at most one in flight, latest wins in the queue) and
 * `reset()` marks any in-flight response to be discarded when it arrives.
 */
export function useChatParser(): UseChatParser {
  const workerRef = useRef<Worker | null>(null);
  const inFlightRef = useRef(false);
  const discardNextRef = useRef(false);
  const queuedRef = useRef<PendingRequest | null>(null);
  const inFlightSourceNameRef = useRef<string | null>(null);
  const currentSourcesRef = useRef<File[]>([]);

  const [isParsing, setIsParsing] = useState(false);
  const [result, setResult] = useState<ParseResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const dispatch = useCallback((worker: Worker, pending: PendingRequest) => {
    inFlightRef.current = true;
    inFlightSourceNameRef.current = pending.sourceName;
    setIsParsing(true);
    setError(null);
    worker.postMessage(pending.request);
  }, []);

  const send = useCallback(
    (pending: PendingRequest) => {
      const worker = workerRef.current;
      if (!worker) return;
      if (inFlightRef.current) {
        queuedRef.current = pending; // latest wins
        return;
      }
      dispatch(worker, pending);
    },
    [dispatch],
  );

  useEffect(() => {
    const worker = new Worker(new URL("../workers/chatParser.worker.ts", import.meta.url), {
      type: "module",
    });
    workerRef.current = worker;

    worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
      const response = event.data;
      const sourceName = inFlightSourceNameRef.current;
      inFlightRef.current = false;
      inFlightSourceNameRef.current = null;

      const stale = discardNextRef.current;
      discardNextRef.current = false;
      if (!stale) {
        if (response.type === "RESULT") {
          // Worker returns ParseResult with sourceFiles array; PARSE_TEXT uses "Pasted text"
          // as single sourceName. We normalize to sourceFiles array.
          const result: ParseResult = response.result;
          if (sourceName && result.sourceFiles.length === 1 && result.sourceFiles[0] === sourceName) {
            // Already normalized
            setResult(result);
          } else if (sourceName) {
            setResult({ ...result, sourceFiles: [sourceName] });
          } else {
            setResult(result);
          }
          setError(null);
        } else {
          setResult(null);
          setError(response.message);
        }
      }
      setIsParsing(false);

      const next = queuedRef.current;
      queuedRef.current = null;
      if (next) dispatch(worker, next);
    };

    worker.onerror = (event: ErrorEvent) => {
      inFlightRef.current = false;
      inFlightSourceNameRef.current = null;
      setIsParsing(false);
      setResult(null);
      setError(event.message || "The parser worker failed unexpectedly.");
    };

    return () => {
      worker.terminate();
      workerRef.current = null;
      inFlightRef.current = false;
      queuedRef.current = null;
    };
  }, [dispatch]);

  const parseText = useCallback(
    (text: string, sourceName?: string) => {
      currentSourcesRef.current = [];
      send({ request: { type: "PARSE_TEXT", text }, sourceName: sourceName ?? null });
    },
    [send],
  );

  const addFiles = useCallback(
    (files: File[]) => {
      for (const f of files) {
        const validation = validateChatFile(f);
        if (!validation.valid) {
          setError(validation.error);
          return;
        }
      }
      const newFiles = [...currentSourcesRef.current, ...files];
      currentSourcesRef.current = newFiles;
      const sourceNames = newFiles.map((f) => f.name);
      send({ request: { type: "PARSE_FILES", files: newFiles, sourceNames }, sourceName: null });
    },
    [send],
  );

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  const reset = useCallback(() => {
    currentSourcesRef.current = [];
    queuedRef.current = null;
    inFlightSourceNameRef.current = null;
    if (inFlightRef.current) discardNextRef.current = true; // drop the late response
    setResult(null);
    setError(null);
    setIsParsing(false);
  }, []);

  return { parseText, addFiles, reset, clearError, isParsing, result, error };
}
