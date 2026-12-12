import JSZip from "jszip";

/**
 * Pure jszip helper — takes raw bytes so it is directly testable in Vitest (node).
 *
 * Zip Bomb guard (security control #3 from `context/spec.md`):
 *   - more than MAX_TXT_FILES .txt entries        -> reject
 *   - total uncompressed .txt size > MAX_TOTAL_BYTES (metadata AND actual
 *     decompressed byte length are both checked)  -> reject
 *   - corrupted / non-zip input                    -> clear error
 *   - archive with zero .txt files                 -> clear error
 */

export const MAX_TXT_FILES = 5;
export const MAX_TOTAL_BYTES = 50 * 1024 * 1024; // 50 MB

export interface ZipTextFile {
  name: string;
  content: string;
}

export async function extractTextsFromZip(data: ArrayBuffer | Uint8Array): Promise<ZipTextFile[]> {
  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(data);
  } catch {
    throw new Error("Could not read this .zip file — it may be corrupted or not a real zip archive.");
  }

  const entries = Object.values(zip.files)
    .filter((f) => !f.dir && /\.txt$/i.test(f.name))
    .sort((a, b) => a.name.localeCompare(b.name));

  if (entries.length === 0) {
    throw new Error('No .txt chat file found inside the .zip — export the WhatsApp chat "Without Media" so the archive contains a .txt file.');
  }
  if (entries.length > MAX_TXT_FILES) {
    throw new Error(`Zip Bomb guard: archive contains ${entries.length} .txt files (maximum ${MAX_TXT_FILES} allowed).`);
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
    const bytes = await entry.async("uint8array");
    actualTotal += bytes.length;
    if (actualTotal > MAX_TOTAL_BYTES) {
      throw new Error(
        `Zip Bomb guard: decompressed size ${(actualTotal / (1024 * 1024)).toFixed(1)} MB exceeds the 50 MB limit.`,
      );
    }
    out.push({ name: entry.name, content: decoder.decode(bytes) });
  }
  return out;
}
