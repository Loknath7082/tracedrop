import JSZip from "jszip";
import { stripBidiControls } from "./textUtils";

/**
 * Pure jszip helper — takes raw bytes so it is directly testable in Vitest (node).
 *
 * Zip Bomb guard (security control #3 from `context/spec.md`):
 *   - more than MAX_CHAT_FILES chat files (.txt/.json/.html)  -> reject
 *   - total uncompressed chat size > MAX_TOTAL_BYTES (metadata AND actual
 *     decompressed byte length are both checked)               -> reject
 *   - corrupted / non-zip input                                -> clear error
 *   - archive with zero chat files                             -> clear error
 *   - **Streaming guard**: cumulative decompressed bytes tracked chunk-by-chunk
 *     with immediate abort when limit exceeded (prevents lying metadata DoS).
 */

export const MAX_CHAT_FILES = 25;
export const MAX_TOTAL_BYTES = 50 * 1024 * 1024; // 50 MB

export interface ZipTextFile {
  name: string;
  content: string;
}

/** Supported chat file extensions. */
const CHAT_EXTENSIONS = /\.(txt|json|html?)$/i;

/**
 * Sanitize a filename from a zip entry:
 * - basename only (strip directory traversal like ../../../evil.txt)
 * - strip control characters \x00-\x1F and \x7F
 * - strip bidi embedding/override/isolate controls (\u202A–\u202E, \u2066–\u2069)
 * - strip angle brackets < > (XSS payload prevention)
 * - limit length to 255 chars
 */
function sanitizeZipFileName(rawName: string): string {
  // Take basename (last path segment)
  const basename = rawName.split("/").pop() ?? rawName;
  // Remove control chars, bidi spoofing controls, and angle brackets
  // eslint-disable-next-line no-control-regex
  const cleaned = stripBidiControls(basename.replace(/[\x00-\x1F\x7F<>]/g, ""));
  // Limit length
  return cleaned.slice(0, 255);
}

/** Concatenate Uint8Array chunks into a single Uint8Array. */
function concatChunks(chunks: Uint8Array[], totalLength: number): Uint8Array {
  const result = new Uint8Array(totalLength);
  let offset = 0;
  for (const chunk of chunks) {
    result.set(chunk, offset);
    offset += chunk.length;
  }
  return result;
}

export async function extractTextsFromZip(data: ArrayBuffer | Uint8Array): Promise<ZipTextFile[]> {
  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(data);
  } catch {
    throw new Error("Could not read this .zip file — it may be corrupted or not a real zip archive.");
  }

  const entries = Object.values(zip.files)
    .filter((f) => !f.dir && CHAT_EXTENSIONS.test(f.name))
    .sort((a, b) => a.name.localeCompare(b.name));

  if (entries.length === 0) {
    throw new Error('No chat file (.txt, .json, or .html) found inside the .zip — export the chat so the archive contains a supported file.');
  }
  if (entries.length > MAX_CHAT_FILES) {
    throw new Error(`Zip Bomb guard: archive contains ${entries.length} chat files (maximum ${MAX_CHAT_FILES} allowed).`);
  }

  // jszip's bundled types hide the internal _data.uncompressedSize — read it defensively.
  const metadataTotal = entries.reduce((sum, e) => {
    const internal = (e as unknown as { _data?: { uncompressedSize?: number } })._data;
    return sum + (internal?.uncompressedSize ?? 0);
  }, 0);
  if (metadataTotal > MAX_TOTAL_BYTES) {
    throw new Error(
      `Zip Bomb guard: declared uncompressed size ${(metadataTotal / (1024 * 1024)).toFixed(1)} MB exceeds the 50 MB limit.`,
    );
  }

  const decoder = new TextDecoder("utf-8");
  const out: ZipTextFile[] = [];
  let actualTotal = 0;

  for (const entry of entries) {
    // Stream decompression chunk-by-chunk with immediate abort on limit exceed
    // JSZip's types don't expose internalStream, but it exists at runtime
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const stream = (entry as any).internalStream("uint8array");
    const chunks: Uint8Array[] = [];
    let entrySize = 0;

    await new Promise<void>((resolve, reject) => {
      stream.on("data", (chunk: Uint8Array) => {
        entrySize += chunk.length;
        actualTotal += chunk.length;
        if (actualTotal > MAX_TOTAL_BYTES) {
          stream.pause();
          reject(
            new Error(
              `Zip Bomb guard: decompressed size ${(actualTotal / (1024 * 1024)).toFixed(1)} MB exceeds the 50 MB limit.`,
            ),
          );
          return;
        }
        chunks.push(chunk);
      });
      stream.on("end", () => resolve());
      stream.on("error", (err: Error) => reject(err));
      // Ensure stream starts flowing (some stream implementations need this)
      stream.resume?.();
    });

    const sanitizedName = sanitizeZipFileName(entry.name);
    const fullBytes = concatChunks(chunks, entrySize);
    out.push({ name: sanitizedName, content: decoder.decode(fullBytes) });
  }
  return out;
}