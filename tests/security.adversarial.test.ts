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
    removedTrackers: [],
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
  it("rejects >25 total .txt sources across multiple zips", async () => {
    const zipMany = new JSZip();
    for (let i = 1; i <= 26; i++) {
      zipMany.file(`chat${i}.txt`, "content");
    }
    const manyBuffer = await zipMany.generateAsync({ type: "arraybuffer" });
    await expect(extractTextsFromZip(manyBuffer)).rejects.toThrow(/maximum 25 allowed|26 chat files/);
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
    for (let i = 1; i <= 26; i++) {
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

  it("MAX_CHAT_FILES constant is 25", () => {
    expect(MAX_CHAT_FILES).toBe(25);
  });
});

// ─── M6: Black-hat red-team audit ───────────────────────────────────────────

const BIDI_CONTROLS = /[\u202A-\u202E\u2066-\u2069]/;

function telegramHtmlMessage(inner: string, from = "E"): string {
  return `<div class="messages"><div class="message default"><div class="from_name">${from}</div><div class="date" title="2026-12-01T10:00:00">x</div><div class="text">${inner}</div></div></div>`;
}

describe("Security M6: Numeric/hex HTML entity XSS bypass", () => {
  const entityPayloads = [
    "&#106;avascript:alert(1)",
    "&#x6A;avascript:alert(1)",
    "&#X6A;avascript:alert(1)",
    "&#0000106;avascript:alert(1)",
    "java&#x73;cript:alert(1)",
    "&#x6A;avascript&colon;alert(1)",
    "&#106;avascript&#58;alert(1)",
  ];

  it.each(entityPayloads)("Telegram HTML rejects href=%s", (href) => {
    const result = parseTelegramHtml(
      telegramHtmlMessage(`<a href="${href}">click</a>`),
      "messages.html",
    );
    expect(result.stats.uniqueLinks).toBe(0);
    expect(result.links).toHaveLength(0);
  });

  it.each(entityPayloads)("Telegram JSON rejects text_link href=%s", (href) => {
    const result = parseTelegramJson(
      JSON.stringify({
        messages: [{ id: 1, type: "message", date: "2026-12-01T10:00:00", from: "E", text: [{ type: "text_link", text: "x", href }] }],
      }),
      "result.json",
    );
    expect(result.stats.uniqueLinks).toBe(0);
    expect(result.links).toHaveLength(0);
  });

  it("cleanUrl rejects already-decoded javascript/data schemes", () => {
    expect(cleanUrl("javascript:alert(1)")).toBeNull();
    expect(cleanUrl("&#106;avascript:alert(1)")).toBeNull();
    expect(cleanUrl("data:text/html,<script>alert(1)</script>")).toBeNull();
  });

  it("still decodes &amp; in a legitimate href and keeps v=/list= while stripping si=", () => {
    const href = "https://www.youtube.com/watch?v=dQw4w9WgXcQ&amp;list=PL1&amp;si=track";
    const result = parseTelegramHtml(
      telegramHtmlMessage(`<a href="${href}">video</a>`),
      "messages.html",
    );
    expect(result.stats.uniqueLinks).toBe(1);
    const url = result.links[0]?.url ?? "";
    expect(url).toContain("v=dQw4w9WgXcQ");
    expect(url).toContain("list=PL1");
    expect(url).not.toContain("si=");
    expect(url).not.toContain("&amp;");
    expect(result.stats.trackingRemoved).toBe(1);
  });
});

describe("Security M6: Deeply nested JSON stack-overflow DoS", () => {
  it("6000-level nested JSON throws a clean Error, never a raw RangeError/SyntaxError", () => {
    const depth = 6000;
    const deepJson = `${'{"a":'.repeat(depth)}1${"}".repeat(depth)}`;
    let caught: unknown;
    try {
      parseTelegramJson(deepJson, "result.json");
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(Error);
    const message = (caught as Error).message;
    expect(message).toMatch(/Invalid JSON|Invalid Telegram JSON/);
    expect(message).not.toMatch(/call stack|RangeError|SyntaxError|out of memory/i);
  });

  it("deeply nested JSON with a messages key still fails cleanly or ignores safely", () => {
    const depth = 6000;
    const deepJson = `{"messages":${'{"a":'.repeat(depth)}1${"}".repeat(depth)}}`;
    expect(() => parseTelegramJson(deepJson, "result.json")).toThrow(/Invalid Telegram JSON|Invalid JSON/);
  });
});

describe("Security M6: Bidi override spoofing (RLO/LRO/isolates)", () => {
  it("strips bidi controls from zip entry filenames", async () => {
    const zip = new JSZip();
    zip.file("invoice\u202Etxt.exe.txt", "01/12/2026, 10:00 - A: https://example.com");
    const buf = await zip.generateAsync({ type: "arraybuffer" });
    const texts = await extractTextsFromZip(buf);
    expect(texts[0]?.name).not.toMatch(BIDI_CONTROLS);
    expect(texts[0]?.name).toBe("invoicetxt.exe.txt");
  });

  it("strips bidi controls from WhatsApp senders and notes", () => {
    const text = "01/12/2026, 10:00 - Ali\u202Ece: check \u2066https://example.com\u2069 sec\u202Dret\u2069 note";
    const result = parseMultipleChats([{ name: "chat\u202Etxt.exe.txt", text }]);
    const link = result.links[0];
    expect(link).toBeDefined();
    expect(link?.sender).not.toMatch(BIDI_CONTROLS);
    expect(link?.note).not.toMatch(BIDI_CONTROLS);
    expect(link?.sourceFile).not.toMatch(BIDI_CONTROLS);
    expect(link?.sender).toBe("Alice");
    expect(link?.sourceFile).toBe("chattxt.exe.txt");
  });

  it("strips bidi controls from Telegram JSON senders and notes", () => {
    const json = JSON.stringify({
      messages: [
        {
          id: 1,
          type: "message",
          date: "2026-12-01T10:00:00",
          from: "\u202EEvil\u2066Sender",
          text: "\u202ECheck this out\u202C https://example.com \u2066now\u2069",
        },
      ],
    });
    const result = parseTelegramJson(json, "result\u202Ejson.exe");
    const link = result.links[0];
    expect(link?.sender).not.toMatch(BIDI_CONTROLS);
    expect(link?.note).not.toMatch(BIDI_CONTROLS);
    expect(link?.sourceFile).not.toMatch(BIDI_CONTROLS);
    expect(link?.sender).toBe("EvilSender");
  });

  it("strips bidi controls from Telegram HTML from_name and notes", () => {
    const html = telegramHtmlMessage(
      "\u202ECheck this out\u202C <a href=\"https://example.com\">link</a> \u2066now\u2069",
      "\u2067Maya\u202E",
    );
    const result = parseTelegramHtml(html, "messages\u202Ehtml.exe");
    const link = result.links[0];
    expect(link?.sender).not.toMatch(BIDI_CONTROLS);
    expect(link?.note).not.toMatch(BIDI_CONTROLS);
    expect(link?.sourceFile).not.toMatch(BIDI_CONTROLS);
    expect(link?.sender).toBe("Maya");
  });
});

describe("Security M6: Extension spoofing / binary masquerade", () => {
  // PNG magic bytes + NUL/invalid UTF-8 bytes — definitely not a chat export.
  const garbage = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x01, 0xff, 0xfe, 0x7f, 0x80, 0x00]);
  const garbageText = new TextDecoder().decode(garbage);

  it(".zip renamed binary fails with a clean Error", async () => {
    let caught: unknown;
    try {
      await extractTextsFromZip(garbage);
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(Error);
    expect((caught as Error).message).toMatch(/Could not read this \.zip/);
  });

  it(".json renamed binary fails with a clean Error", () => {
    let caught: unknown;
    try {
      parseTelegramJson(garbageText, "evil.json");
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(Error);
    expect((caught as Error).message).toMatch(/Invalid JSON/);
    expect((caught as Error).message).not.toMatch(/RangeError|SyntaxError|Unexpected token/);
  });

  it(".html renamed binary fails with a clean Error", () => {
    let caught: unknown;
    try {
      parseTelegramHtml(garbageText, "evil.html");
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(Error);
    expect((caught as Error).message).toMatch(/Empty HTML|Not a valid Telegram/);
  });

  it(".txt renamed binary is ignored safely with zero unhandled exceptions", () => {
    const result = parseMultipleChats([{ name: "evil.txt", text: garbageText }]);
    expect(result.links).toHaveLength(0);
    expect(result.stats.uniqueLinks).toBe(0);
    expect(result.stats.duplicatesSkipped).toBe(0);
    expect(result.stats.trackingRemoved).toBe(0);
  });

  it("valid JSON with null/garbage messages entries is skipped safely", () => {
    const json = JSON.stringify({
      messages: [null, 42, "x", [], { type: "message", text: 7 }, { type: "message", from: null, text: null }],
    });
    const result = parseTelegramJson(json, "odd.json");
    expect(result.links).toHaveLength(0);
    expect(result.stats.uniqueLinks).toBe(0);
  });

  it("HTML that merely contains class=\"message\" but is not a real export does not crash", () => {
    const result = parseTelegramHtml('<div class="message"><div class="text">just text, no links</div></div>', "fake.html");
    expect(result.links).toHaveLength(0);
  });
});