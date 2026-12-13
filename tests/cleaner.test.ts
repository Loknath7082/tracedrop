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

describe("urlCleaner — X / Twitter canonical dedupe", () => {
  it("normalizes twitter.com, mobile.twitter.com and x.com to one key and strips s/t", () => {
    const a = cleanUrl("https://twitter.com/user/status/123?s=20&t=abc");
    const b = cleanUrl("https://x.com/user/status/123");
    const c = cleanUrl("https://mobile.twitter.com/user/status/123/");

    expect(a).not.toBeNull();
    expect(a?.url).toBe("https://twitter.com/user/status/123");
    expect(a?.trackersStripped).toBe(2);
    expect(a?.canonicalKey).toBe("x:/user/status/123");
    expect(b?.canonicalKey).toBe(a?.canonicalKey);
    expect(c?.canonicalKey).toBe(a?.canonicalKey);
  });

  it("preserves YouTube's functional t= timestamp while stripping X share t=", () => {
    const youtube = cleanUrl("https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=42");
    expect(youtube?.url).toContain("t=42");
    expect(youtube?.url).toContain("v=dQw4w9WgXcQ");
    expect(youtube?.trackersStripped).toBe(0);

    const x = cleanUrl("https://x.com/user/status/123?t=42");
    expect(x?.url).toBe("https://x.com/user/status/123");
    expect(x?.trackersStripped).toBe(1);
  });
});

describe("urlCleaner — Amazon canonical dedupe", () => {
  it("dedupes different SEO slugs and /ref= path segments by ASIN", () => {
    const slug = cleanUrl(
      "https://www.amazon.com/Some-Product-Name/dp/B09XS7JWHH/ref=sr_1_3?keywords=usb",
    );
    const compact = cleanUrl("https://amazon.com/gp/product/B09XS7JWHH?ref=abc");

    expect(slug?.url).toBe("https://www.amazon.com/Some-Product-Name/dp/B09XS7JWHH?keywords=usb");
    expect(slug?.url).not.toContain("ref=");
    expect(slug?.canonicalKey).toBe("amz:amazon.com:B09XS7JWHH");
    expect(compact?.canonicalKey).toBe(slug?.canonicalKey);
    expect(compact?.url).not.toContain("ref=");
  });

  it("keeps different ASINs on the same store distinct", () => {
    const a = cleanUrl("https://www.amazon.com/dp/B09XS7JWHH");
    const b = cleanUrl("https://www.amazon.com/dp/B0ABCDEFGH");
    expect(a?.canonicalKey).not.toBe(b?.canonicalKey);
  });
});

describe("urlCleaner — M9: removedTrackers array", () => {
  it("returns removedTrackers array with UTM params", () => {
    const cleaned = cleanUrl("https://example.com/page?utm_source=wa&utm_medium=chat&utm_campaign=spring");
    expect(cleaned?.removedTrackers).toEqual(["utm_source", "utm_medium", "utm_campaign"]);
  });

  it("returns removedTrackers with YouTube si param", () => {
    const cleaned = cleanUrl("https://www.youtube.com/watch?v=abc123&si=xyz");
    expect(cleaned?.removedTrackers).toEqual(["si"]);
  });

  it("returns removedTrackers with X/Twitter s and t params", () => {
    const cleaned = cleanUrl("https://x.com/user/status/123?s=20&t=abc");
    expect(cleaned?.removedTrackers).toEqual(["s", "t"]);
  });

  it("returns removedTrackers with Amazon /ref= path segment", () => {
    const cleaned = cleanUrl("https://www.amazon.com/dp/B09XS7JWHH/ref=sr_1_3");
    expect(cleaned?.removedTrackers).toEqual(["ref"]);
  });

  it("returns empty removedTrackers for clean URLs", () => {
    const cleaned = cleanUrl("https://example.com/clean-page");
    expect(cleaned?.removedTrackers).toEqual([]);
  });
});

describe("urlCleaner — M15: Instagram randomized tracker stripping", () => {
  it("strips ALL query params for /reel/ URLs and records each param name", () => {
    const cleaned = cleanUrl("https://www.instagram.com/reel/CODE123/?avpt=xyz&fqnt=abc&lqvp=def");
    expect(cleaned).not.toBeNull();
    expect(cleaned?.url).toBe("https://www.instagram.com/reel/CODE123/");
    expect(cleaned?.removedTrackers).toEqual(expect.arrayContaining(["avpt", "fqnt", "lqvp"]));
    expect(cleaned?.trackersStripped).toBe(3);
  });

  it("strips ALL query params for /p/ URLs including igsh", () => {
    const cleaned = cleanUrl("https://www.instagram.com/p/CODE123/?igsh=abc&hvrq=def&evlk=ghi");
    expect(cleaned).not.toBeNull();
    expect(cleaned?.url).toBe("https://www.instagram.com/p/CODE123/");
    expect(cleaned?.removedTrackers).toEqual(expect.arrayContaining(["igsh", "hvrq", "evlk"]));
    expect(cleaned?.trackersStripped).toBe(3);
  });

  it("strips ALL query params for /tv/ URLs with randomized 4-letter params", () => {
    const cleaned = cleanUrl("https://www.instagram.com/tv/CODE123/?knvt=1&avpt=2&fqnt=3&lqvp=4&hvrq=5&evlk=6");
    expect(cleaned).not.toBeNull();
    expect(cleaned?.url).toBe("https://www.instagram.com/tv/CODE123/");
    expect(cleaned?.removedTrackers).toEqual(expect.arrayContaining(["knvt", "avpt", "fqnt", "lqvp", "hvrq", "evlk"]));
    expect(cleaned?.trackersStripped).toBe(6);
  });

  it("does NOT strip extra params for non-Instagram URLs (only global denylist applies)", () => {
    const cleaned = cleanUrl("https://example.com/page?avpt=xyz&fqnt=abc");
    expect(cleaned).not.toBeNull();
    // avpt and fqnt are not in global denylist, so they remain
    expect(cleaned?.url).toBe("https://example.com/page?avpt=xyz&fqnt=abc");
    expect(cleaned?.removedTrackers).toEqual([]);
  });

  it("does NOT strip extra params for Instagram profile URLs (not /p/, /reel/, /tv/)", () => {
    const cleaned = cleanUrl("https://www.instagram.com/username/?avpt=xyz");
    expect(cleaned).not.toBeNull();
    // Profile URLs don't match /p/, /reel/, /tv/ so extra params remain
    expect(cleaned?.url).toBe("https://www.instagram.com/username/?avpt=xyz");
    expect(cleaned?.removedTrackers).toEqual([]);
  });

  it("still strips global tracking params (utm_, igsh, etc.) from Instagram /reel/ URLs", () => {
    const cleaned = cleanUrl("https://www.instagram.com/reel/CODE123/?igsh=abc&utm_source=ig&avpt=xyz");
    expect(cleaned).not.toBeNull();
    expect(cleaned?.url).toBe("https://www.instagram.com/reel/CODE123/");
    expect(cleaned?.removedTrackers).toEqual(expect.arrayContaining(["igsh", "utm_source", "avpt"]));
  });
});

describe("urlCleaner — M15.2: LinkedIn rcm param stripping", () => {
  it("strips LinkedIn rcm query param and records it", () => {
    const cleaned = cleanUrl("https://www.linkedin.com/feed/update/urn:li:activity:123?rcm=abc123");
    expect(cleaned).not.toBeNull();
    expect(cleaned?.url).toBe("https://www.linkedin.com/feed/update/urn:li:activity:123");
    expect(cleaned?.removedTrackers).toContain("rcm");
    expect(cleaned?.trackersStripped).toBe(1);
  });

  it("strips LinkedIn rcm on linkedin.com (no www)", () => {
    const cleaned = cleanUrl("https://linkedin.com/in/username?rcm=xyz");
    expect(cleaned).not.toBeNull();
    expect(cleaned?.url).toBe("https://linkedin.com/in/username");
    expect(cleaned?.removedTrackers).toContain("rcm");
  });

  it("does NOT strip rcm on non-LinkedIn domains", () => {
    const cleaned = cleanUrl("https://example.com/page?rcm=abc");
    expect(cleaned).not.toBeNull();
    expect(cleaned?.url).toBe("https://example.com/page?rcm=abc");
    expect(cleaned?.removedTrackers).not.toContain("rcm");
  });

  it("preserves other params on LinkedIn while stripping rcm", () => {
    const cleaned = cleanUrl("https://www.linkedin.com/feed/update/123?rcm=abc&utm_source=share");
    expect(cleaned).not.toBeNull();
    expect(cleaned?.url).toBe("https://www.linkedin.com/feed/update/123");
    expect(cleaned?.removedTrackers).toEqual(expect.arrayContaining(["rcm", "utm_source"]));
  });
});

describe("urlCleaner — M15.2: YouTube feature=shared/share param stripping", () => {
  it("strips YouTube feature=shared on youtube.com", () => {
    const cleaned = cleanUrl("https://www.youtube.com/watch?v=abc123&feature=shared");
    expect(cleaned).not.toBeNull();
    expect(cleaned?.url).toBe("https://www.youtube.com/watch?v=abc123");
    expect(cleaned?.removedTrackers).toContain("feature");
  });

  it("strips YouTube feature=share on youtube.com", () => {
    const cleaned = cleanUrl("https://youtube.com/watch?v=abc123&feature=share");
    expect(cleaned).not.toBeNull();
    expect(cleaned?.url).toBe("https://youtube.com/watch?v=abc123");
    expect(cleaned?.removedTrackers).toContain("feature");
  });

  it("strips YouTube feature=shared on youtu.be", () => {
    const cleaned = cleanUrl("https://youtu.be/abc123?feature=shared");
    expect(cleaned).not.toBeNull();
    expect(cleaned?.url).toBe("https://youtu.be/abc123");
    expect(cleaned?.removedTrackers).toContain("feature");
  });

  it("does NOT strip YouTube feature=other values", () => {
    const cleaned = cleanUrl("https://www.youtube.com/watch?v=abc123&feature=emb_title");
    expect(cleaned).not.toBeNull();
    expect(cleaned?.url).toBe("https://www.youtube.com/watch?v=abc123&feature=emb_title");
    expect(cleaned?.removedTrackers).not.toContain("feature");
  });

  it("does NOT strip feature param on non-YouTube domains", () => {
    const cleaned = cleanUrl("https://example.com/page?feature=shared");
    expect(cleaned).not.toBeNull();
    expect(cleaned?.url).toBe("https://example.com/page?feature=shared");
    expect(cleaned?.removedTrackers).not.toContain("feature");
  });

  it("preserves YouTube v= and t= while stripping feature=shared", () => {
    const cleaned = cleanUrl("https://www.youtube.com/watch?v=abc123&t=42&feature=shared");
    expect(cleaned).not.toBeNull();
    expect(cleaned?.url).toBe("https://www.youtube.com/watch?v=abc123&t=42");
    expect(cleaned?.removedTrackers).toContain("feature");
    expect(cleaned?.trackersStripped).toBe(1);
  });
});

describe("urlCleaner — M15.2: trailing WhatsApp formatting characters (*, _, ~)", () => {
  it("strips trailing * from extracted URL", () => {
    const cleaned = cleanUrl("https://forms.gle/MwaQj2oCoN1gTUfP6*");
    expect(cleaned).not.toBeNull();
    expect(cleaned?.url).toBe("https://forms.gle/MwaQj2oCoN1gTUfP6");
  });

  it("strips trailing _ from extracted URL", () => {
    const cleaned = cleanUrl("https://example.com/link_");
    expect(cleaned).not.toBeNull();
    expect(cleaned?.url).toBe("https://example.com/link");
  });

  it("strips trailing ~ from extracted URL", () => {
    const cleaned = cleanUrl("https://example.com/path~");
    expect(cleaned).not.toBeNull();
    expect(cleaned?.url).toBe("https://example.com/path");
  });

  it("strips multiple trailing formatting characters", () => {
    const cleaned = cleanUrl("https://example.com/link*_~");
    expect(cleaned).not.toBeNull();
    expect(cleaned?.url).toBe("https://example.com/link");
  });

  it("strips trailing formatting after punctuation stripping", () => {
    const cleaned = cleanUrl("https://example.com/link.*");
    expect(cleaned).not.toBeNull();
    expect(cleaned?.url).toBe("https://example.com/link");
  });

  it("does NOT strip formatting characters in the middle of URL", () => {
    const cleaned = cleanUrl("https://example.com/link_with_underscore");
    expect(cleaned).not.toBeNull();
    expect(cleaned?.url).toBe("https://example.com/link_with_underscore");
  });
});
