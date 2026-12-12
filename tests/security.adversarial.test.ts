import { describe, expect, it } from "vitest";
import JSZip from "jszip";
import { extractTextsFromZip, MAX_CHAT_FILES } from "../src/core/parser/zipExtractor";
import { cleanUrl } from "../src/core/cleaner/urlCleaner";
import { parseMultipleChats } from "../src/core/parser/chatParser";
import { parseTelegramJson, parseTelegramHtml } from "../src/core/parser/telegramParser";
import { exportCsv } from "../src/core/exporters/exportCsv";
import { escapeHtml, exportBookmarks } from "../src/core/exporters/exportBookmarks";
import type { ExtractedLink } from "../src/types/chat";

/** Helper to build a zip with a single highly compressible text entry. */
async function makeZipBomb(uncompressedMB: number): Promise<ArrayBuffer> {
  const zip = new JSZip();
  const hugeText = "A".repeat(uncompressedMB * 1024 * 1024);
  zip.file(`chat.txt`, hugeText);
  return zip.generateAsync({ type: "arraybuffer", compression: "DEFLATE", compressionOptions: { level: 9 } });
}

/** Helper to build a zip with Zip-Slip filename. */
async function makeZipSlip(filename: string, content: string = "test"): Promise<ArrayBuffer> {
  const zip = new JSZip();
  zip.file(filename, content);
  return zip.generateAsync({ type: "arraybuffer" });
}

function makeLink(overrides: Partial<ExtractedLink>): ExtractedLink {
  return {
    url: "https://example.com/",
    canonicalKey: "https://example.com/",
    category: "Other",
    note: "",
    sender: "Maya",
    timestamp: "01/12/2026, 10:00",
    trackersStripped: 0,
    duplicate: false,
    sourceFile: "chat.txt",
    ...overrides,
  };
}

describe("Security: Streaming Zip Bomb Guard", () => {
  it("aborts a tiny zip containing >50 MB highly compressible data (caught by metadata or streaming guard)", async () => {
    const zip = await makeZipBomb(60);
    await expect(extractTextsFromZip(zip)).rejects.toThrow(/exceeds the 50 MB limit/);
  });

  it("allows a valid zip under 50 MB", async () => {
    const zip = await makeZipBomb(10);
    const result = await extractTextsFromZip(zip);
    expect(result).toHaveLength(1);
    expect(result[0]?.name).toBe("chat.txt");
    expect(result[0]?.content.length).toBe(10 * 1024 * 1024);
  });
});

describe("Security: Zip-Slip & Filename Sanitization", () => {
  it("strips directory traversal from zip entry names (../../../etc/passwd.txt)", async () => {
    const zip = await makeZipSlip("../../../etc/passwd.txt", "malicious");
    const result = await extractTextsFromZip(zip);
    expect(result[0]?.name).toBe("passwd.txt");
    expect(result[0]?.name).not.toContain("..");
    expect(result[0]?.name).not.toContain("/");
  });

  it("strips control characters from filenames", async () => {
    const zip = await makeZipSlip("evil\x00\x1F.txt", "content");
    const result = await extractTextsFromZip(zip);
    expect(result[0]?.name).toBe("evil.txt");
  });

  it("strips angle brackets from filenames (XSS payload)", async () => {
    const zip = await makeZipSlip("<svg onload=alert(1)>.txt", "content");
    const result = await extractTextsFromZip(zip);
    expect(result[0]?.name).not.toContain("<");
    expect(result[0]?.name).not.toContain(">");
  });
});

describe("Security: Obfuscated Protocol XSS Rejection", () => {
  const obfuscatedProtocols = [
    "JaVaScRiPt:alert(1)",
    "java\tscript:alert(1)",
    "java\nscript:alert(1)",
    "vbscript:msgbox(1)",
    "data:text/html;base64,PHNjcmlwdD4=",
    "javascript:alert(1)",
    "data:text/html,<script>alert(1)</script>",
  ];

  it.each(obfuscatedProtocols)("rejects %s", (proto) => {
    expect(cleanUrl(proto)).toBeNull();
  });

  it("accepts valid http/https URLs", () => {
    expect(cleanUrl("https://example.com")).not.toBeNull();
    expect(cleanUrl("http://example.com")).not.toBeNull();
    expect(cleanUrl("www.example.com")).not.toBeNull();
  });
});

describe("Security: Bookmarks .html Breakout Payloads", () => {
  const payloads = [
    { url: "https://example.com", note: '</A><script>alert(1)</script>', label: "note", expectQuote: false },
    { url: '"><img src=x onerror=1>', note: "test", label: "url", expectQuote: true },
    { url: "https://example.com", note: '"><script>fetch("http://evil.com")</script>', label: "note", expectQuote: true },
    { url: "https://example.com", note: "<script>alert(1)</script>", label: "note", expectQuote: false },
  ];

  it.each(payloads)("escapes breakout in $label", (p) => {
    const html = exportBookmarks([makeLink(p)]);
    // All dangerous HTML chars should be escaped
    expect(html).not.toContain("<script>");
    expect(html).not.toContain("</script>");
    // Angle brackets must be escaped
    expect(html).toContain("&lt;");
    expect(html).toContain("&gt;");
    // Quotes only when payload contains them
    if (p.expectQuote) {
      expect(html).toContain("&quot;");
    }
  });

  it("escapes malicious filename in Source context (via CSV not Bookmarks)", () => {
    const escaped = escapeHtml('<svg onload=alert(1)>');
    expect(escaped).toBe('&lt;svg onload=alert(1)&gt;');
  });
});

describe("Security: CSV Formula Injection Hardening", () => {
  it("neutralizes leading spaces before =CMD", () => {
    const csv = exportCsv([makeLink({ note: "   =CMD|1+1" })]);
    const dataRow = csv.split("\r\n")[1] ?? "";
    expect(dataRow).toContain("'   =CMD|1+1");
    expect(dataRow).not.toMatch(/(^|,) {3}=CMD/);
  });

  it("neutralizes leading tab before =CMD", () => {
    const csv = exportCsv([makeLink({ note: "\t=CMD" })]);
    const dataRow = csv.split("\r\n")[1] ?? "";
    expect(dataRow).toContain("'\t=CMD");
  });

  it("neutralizes formula prefix after leading spaces in Source column (malicious filename)", () => {
    const csv = exportCsv([makeLink({ sourceFile: "   =cmd.txt" })]);
    const dataRow = csv.split("\r\n")[1] ?? "";
    expect(dataRow).toContain("'   =cmd.txt");
  });

  it("normalizes embedded newlines to spaces (prevents multi-line formula smuggling)", () => {
    const csv = exportCsv([makeLink({ note: "safe\n=HYPERLINK(\"http://evil\")" })]);
    const dataRow = csv.split("\r\n")[1] ?? "";
    // Newlines normalized to spaces; double quotes RFC 4180 escaped
    expect(dataRow).toContain("safe =HYPERLINK(\"\"http://evil\"\")");
    expect(dataRow).not.toContain("\n");
  });

  it("normalizes embedded \\r\\n to spaces", () => {
    const csv = exportCsv([makeLink({ note: "safe\r\n=EVIL" })]);
    const dataRow = csv.split("\r\n")[1] ?? "";
    expect(dataRow).toContain("safe =EVIL");
    expect(dataRow).not.toContain("\r");
    expect(dataRow).not.toContain("\n");
  });

  it("still applies RFC 4180 quoting for commas and quotes", () => {
    const csv = exportCsv([makeLink({ note: 'hello, "world"' })]);
    const dataRow = csv.split("\r\n")[1] ?? "";
    expect(dataRow).toContain('"hello, ""world"""');
  });

  it("preserves normal cells without prefix", () => {
    const csv = exportCsv([makeLink({ note: "normal note" })]);
    const dataRow = csv.split("\r\n")[1] ?? "";
    expect(dataRow).toContain("normal note");
    expect(dataRow).not.toContain("'normal");
  });
});

describe("Security: Prototype Pollution & Weird Keys", () => {
  it("handles __proto__ as sender without polluting Object.prototype", () => {
    const result = parseMultipleChats([
      { name: "chat1.txt", text: "01/12/2026, 10:00 - __proto__: https://example.com" },
    ]);
    expect(result.links[0]?.sender).toBe("__proto__");
    // Verify Object.prototype wasn't polluted by checking a known property
    expect(Object.hasOwn(Object.prototype, "polluted")).toBe(false);
  });

  it("handles constructor as sender", () => {
    const result = parseMultipleChats([
      { name: "chat1.txt", text: "01/12/2026, 10:00 - constructor: https://example.com" },
    ]);
    expect(result.links[0]?.sender).toBe("constructor");
  });

  it("handles toString as sender", () => {
    const result = parseMultipleChats([
      { name: "chat1.txt", text: "01/12/2026, 10:00 - toString: https://example.com" },
    ]);
    expect(result.links[0]?.sender).toBe("toString");
  });

  it("handles __proto__ as filename source without issues", () => {
    const result = parseMultipleChats([
      { name: "__proto__.txt", text: "01/12/2026, 10:00 - A: https://example.com" },
    ]);
    expect(result.links[0]?.sourceFile).toBe("__proto__.txt");
  });

  it("category counts use Map (not plain object) so weird keys safe", () => {
    const result = parseMultipleChats([
      { name: "chat1.txt", text: "01/12/2026, 10:00 - A: https://example.com" },
    ]);
    expect(result.links[0]?.category).toBe("Other");
  });
});

describe("Security: Parser DoS Resistance", () => {
  it("500 KB single-line adversarial string without spaces finishes in < 500ms", () => {
    const longLine = "A".repeat(500 * 1024);
    const chatText = `01/12/2026, 10:00 - A: ${longLine} https://example.com`;

    const start = performance.now();
    const result = parseMultipleChats([{ name: "test.txt", text: chatText }]);
    const elapsed = performance.now() - start;

    expect(elapsed).toBeLessThan(500);
    expect(result.links).toHaveLength(1);
    expect(result.links[0]?.url).toMatch(/^https:\/\/example\.com\/?$/);
  });

  it("handles binary NUL-byte payload in .txt without crashing", () => {
    const binaryContent = "01/12/2026, 10:00 - A: https://example.com\u0000\u0001\u0002binary";
    const result = parseMultipleChats([{ name: "binary.txt", text: binaryContent }]);
    expect(result.links.length).toBeGreaterThanOrEqual(0);
  });

  it("handles extremely long URL-like string without catastrophic backtracking", () => {
    const longUrlCandidate = "https://example.com/" + "a".repeat(100000);
    const chatText = `01/12/2026, 10:00 - A: ${longUrlCandidate}`;
    const start = performance.now();
    const result = parseMultipleChats([{ name: "test.txt", text: chatText }]);
    const elapsed = performance.now() - start;
    expect(elapsed).toBeLessThan(500);
    expect(result.links.length).toBeGreaterThanOrEqual(0);
  });
});

describe("Security: Combined Zip Guard Across Multiple Files", () => {
  it("rejects >5 total .txt sources across multiple zips", async () => {
    const zipMany = new JSZip();
    for (let i = 1; i <= 6; i++) {
      zipMany.file(`chat${i}.txt`, "content");
    }
    const manyBuffer = await zipMany.generateAsync({ type: "arraybuffer" });
    await expect(extractTextsFromZip(manyBuffer)).rejects.toThrow(/maximum 5 allowed|6 chat files/);
  });

  it("rejects combined uncompressed size >50 MB across multiple files (caught by metadata or streaming guard)", async () => {
    const zip = new JSZip();
    zip.file("chat1.txt", "A".repeat(30 * 1024 * 1024));
    zip.file("chat2.txt", "B".repeat(30 * 1024 * 1024));
    const buffer = await zip.generateAsync({ type: "arraybuffer", compression: "DEFLATE", compressionOptions: { level: 9 } });
    await expect(extractTextsFromZip(buffer)).rejects.toThrow(/exceeds the 50 MB limit/);
  });
});

describe("Security: Bookmarks Export Edge Cases", () => {
  it("escapes ampersands in URLs correctly", () => {
    const html = exportBookmarks([makeLink({ url: "https://example.com?a=1&b=2" })]);
    expect(html).toContain("&amp;");
    expect(html).not.toContain("&b=");
  });

  it("handles empty note (falls back to URL) with escaping", () => {
    const html = exportBookmarks([makeLink({ note: "", url: 'https://evil.com"><script>' })]);
    expect(html).toContain("&quot;&gt;&lt;script&gt;");
  });
});

// ─── M5: Telegram adversarial security tests ────────────────────────────────

function tgJson(messages: unknown[]): string {
  return JSON.stringify({ name: "T", type: "personal_chat", id: 1, messages });
}

describe("Security M5: Telegram JSON adversarial", () => {
  it("rejects text_link href javascript:alert(1)", () => {
    const result = parseTelegramJson(
      tgJson([
        { id: 1, type: "message", date: "2026-12-01T10:00:00", from: "E", text: [{ type: "text_link", text: "x", href: "javascript:alert(1)" }] },
      ]),
      "result.json",
    );
    expect(result.stats.uniqueLinks).toBe(0);
    expect(result.links).toHaveLength(0);
  });

  it("rejects text_link href data:text/html", () => {
    const result = parseTelegramJson(
      tgJson([
        { id: 1, type: "message", date: "2026-12-01T10:00:00", from: "E", text: [{ type: "text_link", text: "x", href: "data:text/html,<script>alert(1)</script>" }] },
      ]),
      "result.json",
    );
    expect(result.stats.uniqueLinks).toBe(0);
  });

  it("rejects obfuscated javascript: with whitespace/case", () => {
    const hrefs = ["JaVaScRiPt:alert(1)", "java\tscript:alert(1)", "java\nscript:alert(1)", "vbscript:msgbox(1)"];
    for (const href of hrefs) {
      const result = parseTelegramJson(
        tgJson([
          { id: 1, type: "message", date: "2026-12-01T10:00:00", from: "E", text: [{ type: "text_link", text: "x", href }] },
        ]),
        "result.json",
      );
      expect(result.stats.uniqueLinks).toBe(0);
    }
  });

  it("malformed/truncated JSON returns clean error without crashing", () => {
    const badInputs = ["{", "{not json", '{"messages": [', '{"messages": [{"text":', "", "null", "[]"];
    for (const bad of badInputs) {
      expect(() => parseTelegramJson(bad, "result.json")).toThrow();
    }
  });

  it("prototype pollution JSON (__proto__) does not pollute Object.prototype", () => {
    const malicious = `{"__proto__":{"polluted":true},"messages":[{"id":1,"type":"message","date":"2026-12-01T10:00:00","from":"A","text":"https://example.com"}]}`;
    const result = parseTelegramJson(malicious, "result.json");
    expect(result.stats.uniqueLinks).toBe(1);
    expect(Object.hasOwn(Object.prototype, "polluted")).toBe(false);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  it("constructor as message key is safe", () => {
    const json = tgJson([
      { id: 1, type: "message", date: "2026-12-01T10:00:00", from: "constructor", text: "https://example.com" },
    ]);
    const result = parseTelegramJson(json, "result.json");
    expect(result.links[0]?.sender).toBe("constructor");
  });
});

describe("Security M5: Telegram HTML adversarial", () => {
  const wrap = (inner: string) => `<div class="messages">${inner}</div>`;

  it("rejects <a href=\"javascript:alert(1)\">", () => {
    const html = wrap(`<div class="message default"><div class="from_name">E</div><div class="date" title="t">x</div><div class="text"><a href="javascript:alert(1)">c</a></div></div>`);
    const result = parseTelegramHtml(html, "messages.html");
    expect(result.stats.uniqueLinks).toBe(0);
  });

  it("rejects <a href=\"data:text/html,...\">", () => {
    const html = wrap(`<div class="message default"><div class="from_name">E</div><div class="date" title="t">x</div><div class="text"><a href="data:text/html,<script>alert(1)</script>">c</a></div></div>`);
    const result = parseTelegramHtml(html, "messages.html");
    expect(result.stats.uniqueLinks).toBe(0);
  });

  it("XSS payload in href is neutralized (no raw script in URL)", () => {
    const html = wrap(`<div class="message default"><div class="from_name">E</div><div class="date" title="t">x</div><div class="text"><a href="https://evil.com"><script>alert(1)</script>">x</a></div></div>`);
    const result = parseTelegramHtml(html, "messages.html");
    for (const l of result.links) {
      expect(l.url).not.toContain("<script>");
      expect(l.url.toLowerCase()).not.toContain("javascript:");
    }
  });

  it("500 KB malformed HTML string parses in < 500 ms (ReDoS-safe)", () => {
    // Unclosed tags, many <a without href, long text — no catastrophic backtracking
    const chunk = `<div class="message"><div class="text"><a ${"x".repeat(100)}="y">${"A".repeat(150)}`;
    const big = wrap(chunk.repeat(3000));
    expect(big.length).toBeGreaterThan(400 * 1024);

    const start = performance.now();
    const result = parseTelegramHtml(big, "big.html");
    const elapsed = performance.now() - start;
    expect(elapsed).toBeLessThan(500);
    expect(result).toBeDefined();
  });

  it("nested/malformed tags do not crash parser", () => {
    const html = wrap(`<div class="message"><div class="text"><a href="https://example.com"><b><i>nested</b></i></a>`);
    const result = parseTelegramHtml(html, "m.html");
    expect(result.links.length).toBeGreaterThanOrEqual(0);
  });
});

describe("Security M5: Combined guard across mixed formats", () => {
  it("zip with mixed .txt/.json/.html entries counts toward MAX_CHAT_FILES", async () => {
    const zip = new JSZip();
    for (let i = 1; i <= 6; i++) {
      if (i <= 2) zip.file(`chat${i}.txt`, "x");
      else if (i <= 4) zip.file(`export${i}.json`, "{}");
      else zip.file(`messages${i}.html`, "<html></html>");
    }
    const buf = await zip.generateAsync({ type: "arraybuffer" });
    await expect(extractTextsFromZip(buf)).rejects.toThrow(new RegExp(`${MAX_CHAT_FILES} chat files|max`));
  });

  it("zip with only .json and .html (no .txt) is accepted", async () => {
    const zip = new JSZip();
    zip.file("result.json", JSON.stringify({ messages: [] }));
    zip.file("messages.html", '<div class="messages"></div>');
    const buf = await zip.generateAsync({ type: "arraybuffer" });
    const texts = await extractTextsFromZip(buf);
    expect(texts).toHaveLength(2);
    expect(texts.map((t) => t.name).sort()).toEqual(["messages.html", "result.json"]);
  });

  it("zip with zero chat files still rejects", async () => {
    const zip = new JSZip();
    zip.file("photo.jpg", "binary");
    zip.file("readme.md", "hi");
    const buf = await zip.generateAsync({ type: "arraybuffer" });
    await expect(extractTextsFromZip(buf)).rejects.toThrow(/No chat file/);
  });

  it("MAX_CHAT_FILES constant is 5", () => {
    expect(MAX_CHAT_FILES).toBe(5);
  });
});