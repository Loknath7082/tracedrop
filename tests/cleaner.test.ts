import { describe, expect, it } from "vitest";
import { cleanUrl } from "../src/core/cleaner/urlCleaner";

describe("urlCleaner — trailing punctuation", () => {
  it.each([".", ",", "!", "]", ")", ";", ":", "'", '"', "}"])(
    "strips trailing %s",
    (punct) => {
      const cleaned = cleanUrl(`https://example.com/page${punct}`);
      expect(cleaned).not.toBeNull();
      expect(cleaned?.url).toBe("https://example.com/page");
    },
  );

  it("strips repeated trailing punctuation", () => {
    expect(cleanUrl("https://example.com/a...),")?.url).toBe("https://example.com/a");
  });
});

describe("urlCleaner — www. and markdown normalization", () => {
  it("normalizes bare www. links to https://", () => {
    const cleaned = cleanUrl("www.example.com/pricing?ref=chat");
    expect(cleaned?.url).toBe("https://www.example.com/pricing");
    expect(cleaned?.trackersStripped).toBe(1);
  });
});

describe("urlCleaner — protocol allowlist", () => {
  it.each(["javascript:alert(1)", "data:text/html,<script>alert(1)</script>", "file:///etc/passwd", "ftp://example.com/x", "mailto:a@b.c"])(
    "rejects %s",
    (evil) => {
      expect(cleanUrl(evil)).toBeNull();
    },
  );

  it("accepts http and https", () => {
    expect(cleanUrl("http://example.com")).not.toBeNull();
    expect(cleanUrl("https://example.com")).not.toBeNull();
  });
});

describe("urlCleaner — tracking params", () => {
  it("strips the denylist and utm_* but preserves v= and list=", () => {
    const cleaned = cleanUrl("https://www.youtube.com/watch?v=ABC123&list=PL1&si=x&utm_source=wa&fbclid=y&gclid=z&igsh=q&ref=r");
    expect(cleaned).not.toBeNull();
    expect(cleaned?.url).toContain("v=ABC123");
    expect(cleaned?.url).toContain("list=PL1");
    expect(cleaned?.url).not.toContain("si=");
    expect(cleaned?.url).not.toContain("utm_source");
    expect(cleaned?.url).not.toContain("fbclid");
    expect(cleaned?.url).not.toContain("gclid");
    expect(cleaned?.url).not.toContain("igsh");
    expect(cleaned?.url).not.toContain("ref=");
    // si, utm_source, fbclid, gclid, igsh, ref = 6 trackers stripped
    expect(cleaned?.trackersStripped).toBe(6);
  });
});

describe("urlCleaner — canonical dedupe keys", () => {
  it("dedupes youtu.be, watch?v= and /shorts/ by video ID", () => {
    const a = cleanUrl("https://youtu.be/dQw4w9WgXcQ?si=x");
    const b = cleanUrl("https://www.youtube.com/watch?v=dQw4w9WgXcQ&list=PL1&si=y");
    const c = cleanUrl("https://www.youtube.com/shorts/dQw4w9WgXcQ");
    expect(a?.canonicalKey).toBe("yt:dQw4w9WgXcQ");
    expect(b?.canonicalKey).toBe("yt:dQw4w9WgXcQ");
    expect(c?.canonicalKey).toBe("yt:dQw4w9WgXcQ");
  });

  it("dedupes Instagram /p/, /reel/, /tv/ by shortcode", () => {
    const a = cleanUrl("https://www.instagram.com/reel/CODE123/?igsh=1");
    const b = cleanUrl("https://www.instagram.com/p/CODE123/?utm_source=ig");
    const c = cleanUrl("https://www.instagram.com/tv/CODE123/");
    expect(a?.canonicalKey).toBe("ig:CODE123");
    expect(b?.canonicalKey).toBe("ig:CODE123");
    expect(c?.canonicalKey).toBe("ig:CODE123");
  });

  it("uses a normalized URL key for everything else", () => {
    const a = cleanUrl("https://Example.com:443/path?utm_source=x#section");
    const b = cleanUrl("https://example.com/path");
    expect(a?.canonicalKey).toBe(b?.canonicalKey);
  });
});
