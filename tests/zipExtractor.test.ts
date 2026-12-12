import { describe, expect, it } from "vitest";
import JSZip from "jszip";
import { extractTextsFromZip, MAX_TOTAL_BYTES } from "../src/core/parser/zipExtractor";

async function makeZip(files: Record<string, string>): Promise<ArrayBuffer> {
  const zip = new JSZip();
  for (const [name, content] of Object.entries(files)) zip.file(name, content);
  return zip.generateAsync({ type: "arraybuffer" });
}

describe("zipExtractor — happy path", () => {
  it("extracts and sorts .txt entries", async () => {
    const buf = await makeZip({ "b_chat.txt": "second", "a_chat.txt": "first", "photo.jpg": "binary" });
    const texts = await extractTextsFromZip(buf);
    expect(texts.map((t) => t.name)).toEqual(["a_chat.txt", "b_chat.txt"]);
    expect(texts[0]?.content).toBe("first");
    expect(texts[1]?.content).toBe("second");
  });
});

describe("zipExtractor — Zip Bomb guard (security control #3)", () => {
  it("rejects archives with more than 5 .txt files", async () => {
    const files: Record<string, string> = {};
    for (let i = 1; i <= 6; i++) files[`chat${i}.txt`] = `content ${i}`;
    await expect(extractTextsFromZip(await makeZip(files))).rejects.toThrow(/6 \.txt files/);
  });

  it("rejects archives whose uncompressed .txt size exceeds 50 MB", async () => {
    const big = "a".repeat(MAX_TOTAL_BYTES + 1);
    const buf = await makeZip({ "huge_chat.txt": big });
    await expect(extractTextsFromZip(buf)).rejects.toThrow(/50 MB/);
  }, 60000);

  it("rejects archives with zero .txt files", async () => {
    const buf = await makeZip({ "photo.jpg": "jpeg", "readme.md": "hi" });
    await expect(extractTextsFromZip(buf)).rejects.toThrow(/No \.txt chat file/);
  });

  it("rejects corrupted / non-zip input with a clear error", async () => {
    const garbage = new TextEncoder().encode("this is definitely not a zip archive");
    await expect(extractTextsFromZip(garbage)).rejects.toThrow(/corrupted/);
  });
});
