import { describe, expect, it } from "vitest";
import { extractRawUrls, parseChatText, splitMessages } from "../src/core/parser/chatParser";

describe("chatParser — Android & iPhone formats with invisible Unicode", () => {
  it("parses Android 12h clock with \\u202F (narrow no-break space)", () => {
    const result = parseChatText(
      "03/12/2026, 2:32\u202FPM - Leo: check https://youtu.be/9bZkp7q19f0",
      "test",
    );
    expect(result.links).toHaveLength(1);
    expect(result.links[0]?.sender).toBe("Leo");
    expect(result.links[0]?.timestamp).toContain("2:32 PM");
    expect(result.links[0]?.url).toBe("https://youtu.be/9bZkp7q19f0");
  });

  it("parses iPhone lines with \\u200E inside the timestamp brackets", () => {
    const result = parseChatText(
      "[03/12/2026, 10:15:22\u200E] Maya: look https://example.com/x?utm_source=wa",
      "test",
    );
    expect(result.links).toHaveLength(1);
    expect(result.links[0]?.sender).toBe("Maya");
    expect(result.links[0]?.url).toBe("https://example.com/x");
  });

  it("treats system lines (no sender) as WhatsApp messages", () => {
    const messages = splitMessages(
      "01/12/2026, 09:00 - Messages and calls are end-to-end encrypted. Only people in this chat can read them.",
    );
    expect(messages).toHaveLength(1);
    expect(messages[0]?.sender).toBe("WhatsApp");
  });
});

describe("chatParser — multi-line messages", () => {
  it("attaches a URL on a continuation line to the active message", () => {
    const result = parseChatText(
      "01/12/2026, 09:30 - Maya: found this while cleaning\nhttps://example.com/article?utm_source=wa\nvery worth reading",
      "test",
    );
    expect(result.links).toHaveLength(1);
    expect(result.links[0]?.url).toBe("https://example.com/article");
    expect(result.links[0]?.sender).toBe("Maya");
    expect(result.links[0]?.note).toContain("found this while cleaning");
    expect(result.links[0]?.note).toContain("very worth reading");
  });
});

describe("chatParser — messy URL extraction", () => {
  it("handles trailing punctuation, (url), www. and Markdown links in one message", () => {
    const result = parseChatText(
      "01/12/2026, 10:00 - A: check https://example.com/a. and (https://example.com/b), plus https://example.com/c! and https://example.com/d] plus www.example.org/e and [Title](https://example.com/f)",
      "test",
    );
    const urls = result.links.map((l) => l.url);
    expect(urls).toEqual([
      "https://example.com/a",
      "https://example.com/b",
      "https://example.com/c",
      "https://example.com/d",
      "https://www.example.org/e",
      "https://example.com/f",
    ]);
  });

  it("extractRawUrls is linear and safe on adversarial input", () => {
    const evil = `https://${"a.".repeat(30000)}! www.${"b,".repeat(30000)} [${"x".repeat(100000)}](https://${"c".repeat(100000)})`;
    const start = performance.now();
    const raws = extractRawUrls(evil);
    const ms = performance.now() - start;
    expect(raws.length).toBeGreaterThan(0);
    expect(ms).toBeLessThan(2000);
  });
});

describe("chatParser — malicious schemes are dropped", () => {
  it("drops javascript:, data: and file: links (raw and markdown-wrapped)", () => {
    const result = parseChatText(
      [
        "01/12/2026, 10:00 - A: click [here](javascript:alert(1))",
        "01/12/2026, 10:01 - A: [x](data:text/html;base64,PHNjcmlwdD4=)",
        "01/12/2026, 10:02 - A: [y](file:///etc/passwd)",
        "01/12/2026, 10:03 - A: javascript:alert(1) and file:///etc/passwd raw",
        "01/12/2026, 10:04 - A: safe https://example.com/ok",
      ].join("\n"),
      "test",
    );
    expect(result.links.map((l) => l.url)).toEqual(["https://example.com/ok"]);
  });
});

describe("chatParser — canonical dedupe + stats", () => {
  it("dedupes YouTube video ID to 1 while keeping v= and list=", () => {
    const result = parseChatText(
      [
        "01/12/2026, 10:00 - A: https://youtu.be/dQw4w9WgXcQ?si=x",
        "01/12/2026, 10:01 - B: https://www.youtube.com/watch?v=dQw4w9WgXcQ&list=PL1&si=y",
      ].join("\n"),
      "test",
    );
    expect(result.stats.uniqueLinks).toBe(1);
    expect(result.stats.duplicatesSkipped).toBe(1);
    expect(result.stats.trackingRemoved).toBe(2);
    const unique = result.links.find((l) => !l.duplicate);
    expect(unique?.url).toContain("youtu.be/dQw4w9WgXcQ");
    const dup = result.links.find((l) => l.duplicate);
    expect(dup?.url).toContain("v=dQw4w9WgXcQ");
    expect(dup?.url).toContain("list=PL1");
    expect(dup?.url).not.toContain("si=");
  });

  it("dedupes Instagram shortcode to 1", () => {
    const result = parseChatText(
      [
        "01/12/2026, 10:00 - A: https://www.instagram.com/reel/CODE123/?igsh=1",
        "01/12/2026, 10:01 - B: https://www.instagram.com/p/CODE123/?utm_source=ig",
      ].join("\n"),
      "test",
    );
    expect(result.stats.uniqueLinks).toBe(1);
    expect(result.stats.duplicatesSkipped).toBe(1);
    expect(result.stats.trackingRemoved).toBe(2);
  });

  it("counts private texts (messages without links)", () => {
    const result = parseChatText(
      [
        "01/12/2026, 10:00 - A: hello",
        "01/12/2026, 10:01 - B: https://example.com/x",
        "01/12/2026, 10:02 - A: bye",
      ].join("\n"),
      "test",
    );
    expect(result.stats.privateTextsIgnored).toBe(2);
    expect(result.stats.uniqueLinks).toBe(1);
  });
});
