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

describe("chatParser — international dates + timestampMs", () => {
  it("parses DD.MM.YY with dotted 'p.m.' meridiem and yields epoch ms", () => {
    const result = parseChatText(
      "01.12.26, 10:15 p.m. - Maya: https://example.com/x",
      "test",
    );
    expect(result.links).toHaveLength(1);
    expect(result.links[0]?.timestamp).toBe("01.12.26, 10:15 p.m.");
    expect(result.links[0]?.timestampMs).toBe(new Date(2026, 11, 1, 22, 15, 0).getTime());
  });

  it("parses YYYY-MM-DD dates and yields epoch ms", () => {
    const result = parseChatText(
      "2026-12-01, 09:05 - Leo: https://example.com/y",
      "test",
    );
    expect(result.links).toHaveLength(1);
    expect(result.links[0]?.timestamp).toBe("2026-12-01, 09:05");
    expect(result.links[0]?.timestampMs).toBe(new Date(2026, 11, 1, 9, 5, 0).getTime());
  });

  it("parses DD.MM.YYYY with 'a.m.' and keeps the 12 AM boundary", () => {
    const result = parseChatText(
      "01.12.2026, 12:05 a.m. - Maya: https://example.com/z",
      "test",
    );
    expect(result.links[0]?.timestampMs).toBe(new Date(2026, 11, 1, 0, 5, 0).getTime());
  });

  it("parses iPhone dotted dates with seconds and sets timestampMs", () => {
    const result = parseChatText(
      "[01.12.2026, 10:15:22] Maya: https://example.com/iphone",
      "test",
    );
    expect(result.links[0]?.timestamp).toBe("01.12.2026, 10:15:22");
    expect(result.links[0]?.timestampMs).toBe(new Date(2026, 11, 1, 10, 15, 22).getTime());
  });

  it("leaves timestampMs undefined for an invalid calendar date", () => {
    const result = parseChatText("31.02.2026, 10:00 - Maya: https://example.com/x", "test");
    expect(result.links).toHaveLength(1);
    expect(result.links[0]?.timestampMs).toBeUndefined();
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

describe("chatParser — M9: hashtag extraction", () => {
  it("extracts #hashtags from message text", () => {
    const result = parseChatText(
      "01/12/2026, 10:00 - Maya: check this https://example.com/x #cool #awesome",
      "test",
    );
    expect(result.links[0]?.tags).toEqual(["cool", "awesome"]);
  });

  it("ignores URL fragments (#fragment in URLs)", () => {
    const result = parseChatText(
      "01/12/2026, 10:00 - Maya: https://example.com/page#section1 and #real-tag",
      "test",
    );
    expect(result.links[0]?.tags).toEqual(["real-tag"]);
  });

  it("ignores hex color codes like #123456, #fff, #a1b2c3", () => {
    const result = parseChatText(
      "01/12/2026, 10:00 - Maya: colors #123456 #fff #a1b2c3 but #real-tag works https://example.com/x",
      "test",
    );
    expect(result.links[0]?.tags).toEqual(["real-tag"]);
  });

  it("normalizes tags to lowercase", () => {
    const result = parseChatText(
      "01/12/2026, 10:00 - Maya: #Cool #AWESOME #MixedCase https://example.com/x",
      "test",
    );
    expect(result.links[0]?.tags).toEqual(["cool", "awesome", "mixedcase"]);
  });

  it("deduplicates tags in first-seen order", () => {
    const result = parseChatText(
      "01/12/2026, 10:00 - Maya: #one #two #one #three #two https://example.com/x",
      "test",
    );
    expect(result.links[0]?.tags).toEqual(["one", "two", "three"]);
  });

  it("returns undefined tags when no hashtags present", () => {
    const result = parseChatText(
      "01/12/2026, 10:00 - Maya: no tags here https://example.com/x",
      "test",
    );
    expect(result.links[0]?.tags).toBeUndefined();
  });
});

describe("chatParser — M15.2: plain-text .txt fallback", () => {
  it("extracts bare URLs from plain text file (no WhatsApp timestamps)", () => {
    const result = parseChatText(
      "https://youtu.be/dQw4w9WgXcQ\nhttps://example.com/page?utm_source=test\nwww.github.com/user/repo",
      "tracedrop-links.txt",
    );
    expect(result.links).toHaveLength(3);
    expect(result.links.map((l) => l.url)).toEqual([
      "https://youtu.be/dQw4w9WgXcQ",
      "https://example.com/page",
      "https://www.github.com/user/repo",
    ]);
    expect(result.stats.uniqueLinks).toBe(3);
    expect(result.stats.privateTextsIgnored).toBe(0);
    expect(result.sourceFiles).toEqual(["tracedrop-links.txt"]);
    // Links have empty sender/timestamp since it's plain text (type requires string)
    expect(result.links[0]?.sender).toBe("");
    expect(result.links[0]?.timestamp).toBe("");
    expect(result.links[0]?.timestampMs).toBeUndefined();
  });

  it("deduplicates URLs in plain-text fallback", () => {
    const result = parseChatText(
      "https://youtu.be/dQw4w9WgXcQ\nhttps://www.youtube.com/watch?v=dQw4w9WgXcQ&si=x",
      "links.txt",
    );
    expect(result.links).toHaveLength(2);
    expect(result.stats.uniqueLinks).toBe(1);
    expect(result.stats.duplicatesSkipped).toBe(1);
  });

  it("strips trackers in plain-text fallback", () => {
    const result = parseChatText(
      "https://example.com/page?utm_source=wa&fbclid=123",
      "links.txt",
    );
    expect(result.links).toHaveLength(1);
    expect(result.links[0]?.url).toBe("https://example.com/page");
    expect(result.links[0]?.removedTrackers).toEqual(expect.arrayContaining(["utm_source", "fbclid"]));
    expect(result.stats.trackingRemoved).toBe(2);
  });

  it("applies Instagram /reel/ param stripping in plain-text fallback", () => {
    const result = parseChatText(
      "https://www.instagram.com/reel/CODE123/?igsh=abc&avpt=xyz",
      "links.txt",
    );
    expect(result.links[0]?.url).toBe("https://www.instagram.com/reel/CODE123/");
    expect(result.links[0]?.removedTrackers).toEqual(expect.arrayContaining(["igsh", "avpt"]));
  });

  it("applies LinkedIn rcm stripping in plain-text fallback", () => {
    const result = parseChatText(
      "https://www.linkedin.com/feed/update/123?rcm=abc",
      "links.txt",
    );
    expect(result.links[0]?.url).toBe("https://www.linkedin.com/feed/update/123");
    expect(result.links[0]?.removedTrackers).toContain("rcm");
  });

  it("applies YouTube feature=shared stripping in plain-text fallback", () => {
    const result = parseChatText(
      "https://www.youtube.com/watch?v=abc123&feature=shared",
      "links.txt",
    );
    expect(result.links[0]?.url).toBe("https://www.youtube.com/watch?v=abc123");
    expect(result.links[0]?.removedTrackers).toContain("feature");
  });

  it("strips trailing WhatsApp formatting in plain-text fallback", () => {
    const result = parseChatText(
      "https://forms.gle/MwaQj2oCoN1gTUfP6*\nhttps://example.com/link_\nhttps://example.com/path~",
      "links.txt",
    );
    expect(result.links[0]?.url).toBe("https://forms.gle/MwaQj2oCoN1gTUfP6");
    expect(result.links[1]?.url).toBe("https://example.com/link");
    expect(result.links[2]?.url).toBe("https://example.com/path");
  });

  it("does NOT trigger fallback when WhatsApp messages are detected", () => {
    const result = parseChatText(
      "01/12/2026, 10:00 - Maya: https://example.com/x",
      "chat.txt",
    );
    expect(result.links).toHaveLength(1);
    expect(result.links[0]?.sender).toBe("Maya");
    expect(result.links[0]?.timestamp).toBe("01/12/2026, 10:00");
  });

  it("handles empty plain text gracefully", () => {
    const result = parseChatText("", "empty.txt");
    expect(result.links).toHaveLength(0);
    expect(result.stats.uniqueLinks).toBe(0);
  });
});
