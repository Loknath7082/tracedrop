import { describe, expect, it } from "vitest";
import { parseTelegramJson, parseTelegramHtml } from "../src/core/parser/telegramParser";
import { parseMultipleChats } from "../src/core/parser/chatParser";
import { exportCsv } from "../src/core/exporters/exportCsv";
import type { ExtractedLink } from "../src/types/chat";

function makeLink(overrides: Partial<ExtractedLink>): ExtractedLink {
  return {
    url: "https://example.com/",
    canonicalKey: "https://example.com/",
    category: "Other",
    note: "",
    sender: "Maya",
    timestamp: "2026-12-01T10:00:00",
    trackersStripped: 0,
    removedTrackers: [],
    duplicate: false,
    sourceFile: "result.json",
    ...overrides,
  };
}

/** Helper: build a minimal Telegram result.json string. */
function makeTelegramJson(messages: unknown[]): string {
  return JSON.stringify({ name: "Test Chat", type: "personal_chat", id: 123, messages });
}

describe("Telegram JSON — parseTelegramJson", () => {
  it("parses string text with bare URL", () => {
    const json = makeTelegramJson([
      { id: 1, type: "message", date: "2026-12-01T10:00:00", from: "Alice", text: "check https://example.com/page?utm_source=tg" },
    ]);
    const result = parseTelegramJson(json, "result.json");
    expect(result.stats.uniqueLinks).toBe(1);
    expect(result.links[0]?.url).toBe("https://example.com/page");
    expect(result.links[0]?.trackersStripped).toBe(1);
    expect(result.links[0]?.sender).toBe("Alice");
    expect(result.links[0]?.timestamp).toBe("2026-12-01T10:00:00");
    expect(result.links[0]?.sourceFile).toBe("result.json");
  });

  it("parses array text with text_link entity (href)", () => {
    const json = makeTelegramJson([
      {
        id: 1,
        type: "message",
        date: "2026-12-01T10:00:00",
        from: "Bob",
        text: [
          "Look at ",
          { type: "text_link", text: "this video", href: "https://www.youtube.com/watch?v=dQw4w9WgXcQ&si=abc" },
        ],
      },
    ]);
    const result = parseTelegramJson(json, "result.json");
    expect(result.stats.uniqueLinks).toBe(1);
    expect(result.links[0]?.url).toBe("https://www.youtube.com/watch?v=dQw4w9WgXcQ");
    expect(result.links[0]?.trackersStripped).toBe(1);
    expect(result.links[0]?.category).toBe("YouTube");
  });

  it("parses array text with link entity (URL as text)", () => {
    const json = makeTelegramJson([
      {
        id: 1,
        type: "message",
        date: "2026-12-01T10:00:00",
        from: "Alice",
        text: [{ type: "link", text: "https://github.com/facebook/react" }],
      },
    ]);
    const result = parseTelegramJson(json, "result.json");
    expect(result.stats.uniqueLinks).toBe(1);
    expect(result.links[0]?.url).toBe("https://github.com/facebook/react");
    expect(result.links[0]?.category).toBe("GitHub");
  });

  it("parses text_entities array when text is a plain string", () => {
    const json = makeTelegramJson([
      {
        id: 1,
        type: "message",
        date: "2026-12-01T10:00:00",
        from: "Alice",
        text: "see this",
        text_entities: [
          { type: "text_link", text: "see this", href: "https://example.com/article?fbclid=xyz" },
        ],
      },
    ]);
    const result = parseTelegramJson(json, "result.json");
    expect(result.stats.uniqueLinks).toBe(1);
    expect(result.links[0]?.url).toBe("https://example.com/article");
    expect(result.links[0]?.trackersStripped).toBe(1);
  });

  it("ignores service messages (type !== 'message')", () => {
    const json = makeTelegramJson([
      { id: 1, type: "service", date: "2026-12-01T09:00:00", from: "Alice", text: "joined" },
      { id: 2, type: "message", date: "2026-12-01T10:00:00", from: "Alice", text: "https://example.com" },
    ]);
    const result = parseTelegramJson(json, "result.json");
    expect(result.stats.uniqueLinks).toBe(1);
  });

  it("counts private messages (no links) as privateTextsIgnored", () => {
    const json = makeTelegramJson([
      { id: 1, type: "message", date: "2026-12-01T10:00:00", from: "Alice", text: "hello there" },
      { id: 2, type: "message", date: "2026-12-01T10:01:00", from: "Bob", text: "https://example.com" },
    ]);
    const result = parseTelegramJson(json, "result.json");
    expect(result.stats.privateTextsIgnored).toBe(1);
    expect(result.stats.uniqueLinks).toBe(1);
  });

  it("dedupes YouTube links within the same Telegram JSON", () => {
    const json = makeTelegramJson([
      { id: 1, type: "message", date: "2026-12-01T10:00:00", from: "A", text: "https://youtu.be/dQw4w9WgXcQ?si=1" },
      { id: 2, type: "message", date: "2026-12-01T10:01:00", from: "B", text: "https://www.youtube.com/watch?v=dQw4w9WgXcQ&list=PL1&si=2" },
    ]);
    const result = parseTelegramJson(json, "result.json");
    expect(result.stats.uniqueLinks).toBe(1);
    expect(result.stats.duplicatesSkipped).toBe(1);
    expect(result.links[1]?.duplicate).toBe(true);
    expect(result.links[1]?.url).toContain("v=dQw4w9WgXcQ");
    expect(result.links[1]?.url).toContain("list=PL1");
  });

  it("populates timestampMs from ISO dates", () => {
    const json = makeTelegramJson([
      { id: 1, type: "message", date: "2026-12-01T10:00:00", from: "Alice", text: "https://example.com/x" },
    ]);
    const result = parseTelegramJson(json, "result.json");
    expect(result.links[0]?.timestampMs).toBe(new Date(2026, 11, 1, 10, 0, 0).getTime());
  });

  it("falls back to date_unixtime for timestampMs", () => {
    const json = makeTelegramJson([
      { id: 1, type: "message", date: "", date_unixtime: "1764580000", from: "Alice", text: "https://example.com/x" },
    ]);
    const result = parseTelegramJson(json, "result.json");
    expect(result.links[0]?.timestampMs).toBe(1_764_580_000_000);
  });

  it("throws clean error on malformed JSON", () => {
    expect(() => parseTelegramJson("{not valid json", "result.json")).toThrow(/Invalid JSON/);
    expect(() => parseTelegramJson("{truncated", "result.json")).toThrow(/Invalid JSON/);
  });

  it("throws clean error on valid JSON without messages array", () => {
    expect(() => parseTelegramJson(JSON.stringify({ hello: "world" }), "result.json")).toThrow(/messages/);
  });

  it("handles prototype pollution JSON safely", () => {
    const malicious = JSON.stringify({
      __proto__: { polluted: true },
      messages: [
        { id: 1, type: "message", date: "2026-12-01T10:00:00", from: "A", text: "https://example.com" },
      ],
    });
    const result = parseTelegramJson(malicious, "result.json");
    expect(result.stats.uniqueLinks).toBe(1);
    expect(Object.hasOwn(Object.prototype, "polluted")).toBe(false);
  });

  it("rejects malicious text_link href (javascript:)", () => {
    const json = makeTelegramJson([
      {
        id: 1,
        type: "message",
        date: "2026-12-01T10:00:00",
        from: "Evil",
        text: [{ type: "text_link", text: "click me", href: "javascript:alert(1)" }],
      },
    ]);
    const result = parseTelegramJson(json, "result.json");
    expect(result.stats.uniqueLinks).toBe(0);
    expect(result.links).toHaveLength(0);
  });

  it("rejects malicious text_link href (data:)", () => {
    const json = makeTelegramJson([
      {
        id: 1,
        type: "message",
        date: "2026-12-01T10:00:00",
        from: "Evil",
        text: [{ type: "text_link", text: "x", href: "data:text/html,<script>alert(1)</script>" }],
      },
    ]);
    const result = parseTelegramJson(json, "result.json");
    expect(result.stats.uniqueLinks).toBe(0);
  });

  it("builds note from message text without URLs", () => {
    const json = makeTelegramJson([
      { id: 1, type: "message", date: "2026-12-01T10:00:00", from: "A", text: "great article about privacy https://example.com/priv" },
    ]);
    const result = parseTelegramJson(json, "result.json");
    expect(result.links[0]?.note).toContain("great article about privacy");
    expect(result.links[0]?.note).not.toContain("https://");
  });
});

describe("Telegram HTML — parseTelegramHtml", () => {
  const SAMPLE_HTML = `<!DOCTYPE html>
<html>
<head><title>Telegram Desktop Export</title></head>
<body>
<div class="messages">
  <div class="message default" id="message1">
    <div class="from_name">Alice</div>
    <div class="date" title="2026-12-01T10:00:00">01 Dec 2026, 10:00</div>
    <div class="text">Check this <a href="https://www.youtube.com/watch?v=dQw4w9WgXcQ&amp;si=abc123">video</a> please</div>
  </div>
  <div class="message default" id="message2">
    <div class="from_name">Bob</div>
    <div class="date" title="2026-12-01T10:01:00">01 Dec 2026, 10:01</div>
    <div class="text">Also https://example.com/docs?utm_source=tg and <a href="https://instagram.com/reel/CODE123/?igsh=1">reel</a></div>
  </div>
  <div class="message default" id="message3">
    <div class="from_name">Alice</div>
    <div class="date" title="2026-12-01T10:02:00">01 Dec 2026, 10:02</div>
    <div class="text">just chatting, no links</div>
  </div>
</div>
</body>
</html>`;

  it("extracts <a href> links and decodes &amp; while stripping trackers", () => {
    const result = parseTelegramHtml(SAMPLE_HTML, "messages.html");
    const yt = result.links.find((l) => l.url.includes("youtube.com"));
    expect(yt).toBeDefined();
    expect(yt?.url).toBe("https://www.youtube.com/watch?v=dQw4w9WgXcQ");
    expect(yt?.trackersStripped).toBe(1);
    expect(yt?.category).toBe("YouTube");
  });

  it("preserves v= param while stripping si= (YouTube)", () => {
    const result = parseTelegramHtml(SAMPLE_HTML, "messages.html");
    const yt = result.links.find((l) => l.url.includes("youtube.com"));
    expect(yt?.url).toContain("v=dQw4w9WgXcQ");
    expect(yt?.url).not.toContain("si=");
  });

  it("extracts bare URLs and decodes igsh strip (Instagram)", () => {
    const result = parseTelegramHtml(SAMPLE_HTML, "messages.html");
    const ig = result.links.find((l) => l.url.includes("instagram.com"));
    expect(ig).toBeDefined();
    expect(ig?.url).toBe("https://instagram.com/reel/CODE123/");
    expect(ig?.trackersStripped).toBe(1);
    expect(ig?.category).toBe("Instagram");
  });

  it("extracts sender from from_name and date from title attribute", () => {
    const result = parseTelegramHtml(SAMPLE_HTML, "messages.html");
    const yt = result.links.find((l) => l.url.includes("youtube.com"));
    expect(yt?.sender).toBe("Alice");
    expect(yt?.timestamp).toBe("2026-12-01T10:00:00");
    const bare = result.links.find((l) => l.url.includes("example.com"));
    expect(bare?.sender).toBe("Bob");
  });

  it("counts messages without links as privateTextsIgnored", () => {
    const result = parseTelegramHtml(SAMPLE_HTML, "messages.html");
    expect(result.stats.privateTextsIgnored).toBe(1);
  });

  it("populates timestampMs from DD.MM.YYYY HH:MM:SS title dates", () => {
    const html = `<div class="messages">
      <div class="message default">
        <div class="from_name">Alice</div>
        <div class="date" title="01.12.2026 10:00:00 UTC+03:00">01 Dec 2026, 10:00</div>
        <div class="text"><a href="https://example.com/x">link</a></div>
      </div>
    </div>`;
    const result = parseTelegramHtml(html, "messages.html");
    expect(result.links[0]?.timestamp).toBe("01.12.2026 10:00:00 UTC+03:00");
    expect(result.links[0]?.timestampMs).toBe(new Date(2026, 11, 1, 10, 0, 0).getTime());
  });

  it("rejects javascript: href in <a> tags", () => {
    const evil = `<div class="messages">
      <div class="message default">
        <div class="from_name">Evil</div>
        <div class="date" title="2026-12-01T10:00:00">x</div>
        <div class="text"><a href="javascript:alert(1)">click</a></div>
      </div>
    </div>`;
    const result = parseTelegramHtml(evil, "messages.html");
    expect(result.stats.uniqueLinks).toBe(0);
  });

  it("handles XSS payload in <a> href safely", () => {
    const evil = `<div class="messages">
      <div class="message default">
        <div class="from_name">Evil</div>
        <div class="date" title="2026-12-01T10:00:00">x</div>
        <div class="text"><a href="https://example.com&quot;><script>alert(1)</script>">x</a></div>
      </div>
    </div>`;
    const result = parseTelegramHtml(evil, "messages.html");
    // Should either reject or clean; must not produce script tags in URLs
    for (const link of result.links) {
      expect(link.url).not.toContain("<script>");
    }
  });

  it("throws clean error on empty HTML", () => {
    expect(() => parseTelegramHtml("", "messages.html")).toThrow(/Empty/);
    expect(() => parseTelegramHtml("   ", "messages.html")).toThrow(/Empty/);
  });

  it("throws clean error on HTML without message containers", () => {
    expect(() => parseTelegramHtml("<html><body>hello</body></html>", "x.html")).toThrow(/Not a valid Telegram/);
  });

  it("500 KB malformed HTML parses in < 500 ms (ReDoS-safe)", () => {
    // Build a large malformed HTML string (no closing tags, lots of <a without href)
    const chunk = `<div class="message"><div class="text"><a href="https://example.com">x</a> ${"A".repeat(200)}`;
    const bigHtml = `<div class="messages">${chunk.repeat(2500)}</div>`; // ~500KB+
    expect(bigHtml.length).toBeGreaterThan(500 * 1024);

    const start = performance.now();
    const result = parseTelegramHtml(bigHtml, "big.html");
    const elapsed = performance.now() - start;
    expect(elapsed).toBeLessThan(500);
    expect(result.links.length).toBeGreaterThan(0);
  });

  it("decodes standard HTML entities in hrefs", () => {
    const html = `<div class="messages">
      <div class="message default">
        <div class="from_name">A</div>
        <div class="date" title="2026-12-01T10:00:00">x</div>
        <div class="text"><a href="https://example.com/page?a=1&amp;b=2&amp;si=track">link</a></div>
      </div>
    </div>`;
    const result = parseTelegramHtml(html, "messages.html");
    expect(result.links[0]?.url).toBe("https://example.com/page?a=1&b=2");
    expect(result.links[0]?.trackersStripped).toBe(1);
  });
});

describe("Cross-app merge — WhatsApp + Telegram", () => {
  it("dedupes same YouTube video across WhatsApp .txt and Telegram .json", () => {
    const wa = parseMultipleChats([
      { name: "chat.txt", text: "01/12/2026, 10:00 - Maya: https://youtu.be/dQw4w9WgXcQ?si=wa" },
    ]);
    const tgJson = makeTelegramJson([
      { id: 1, type: "message", date: "2026-12-01T10:01:00", from: "Leo", text: [{ type: "text_link", text: "same video", href: "https://www.youtube.com/watch?v=dQw4w9WgXcQ&list=PL1&si=tg" }] },
    ]);
    const tg = parseTelegramJson(tgJson, "result.json");

    // Merge manually (simulating worker mergeParseResults)
    const seen = new Set<string>();
    const allLinks = [...wa.links, ...tg.links];
    let dups = 0;
    for (const l of allLinks) {
      if (seen.has(l.canonicalKey)) dups++;
      else seen.add(l.canonicalKey);
    }

    expect(allLinks).toHaveLength(2);
    expect(dups).toBe(1);
    expect(wa.links[0]?.sourceFile).toBe("chat.txt");
    expect(tg.links[0]?.sourceFile).toBe("result.json");
    expect(tg.links[0]?.url).toContain("v=dQw4w9WgXcQ");
    expect(tg.links[0]?.url).toContain("list=PL1");
  });

  it("dedupes same Instagram shortcode across WhatsApp .txt and Telegram .html", () => {
    const wa = parseMultipleChats([
      { name: "chat.txt", text: "01/12/2026, 10:00 - A: https://www.instagram.com/reel/CODE123/?igsh=wa" },
    ]);
    const tgHtml = `<div class="messages">
      <div class="message default">
        <div class="from_name">B</div>
        <div class="date" title="2026-12-01T10:01:00">x</div>
        <div class="text"><a href="https://www.instagram.com/p/CODE123/?utm_source=tg">post</a></div>
      </div>
    </div>`;
    const tg = parseTelegramHtml(tgHtml, "messages.html");

    expect(wa.links[0]?.canonicalKey).toBe(tg.links[0]?.canonicalKey);
    expect(wa.links[0]?.canonicalKey).toBe("ig:CODE123");
  });

  it("CSV Source column reflects correct sourceFile for merged cross-app links", () => {
    const tgJson = makeTelegramJson([
      { id: 1, type: "message", date: "2026-12-01T10:00:00", from: "Leo", text: "https://github.com/vercel/next.js" },
    ]);
    const tg = parseTelegramJson(tgJson, "result.json");
    const csv = exportCsv(tg.links);
    expect(csv).toContain("result.json");
    const link = makeLink({ sourceFile: "result.json", url: "https://github.com/vercel/next.js" });
    const csv2 = exportCsv([link]);
    expect(csv2.split("\r\n")[1]).toContain("result.json");
  });
});
