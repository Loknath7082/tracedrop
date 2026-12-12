import { describe, expect, it } from "vitest";
import { parseChatText } from "../src/core/parser/chatParser";
import { SAMPLE_CHAT_NAME, SAMPLE_CHAT_TEXT } from "../src/core/sampleChat";
import { LINK_CATEGORIES } from "../src/types/chat";

describe("sample chat fixture (Try Sample Chat)", () => {
  const result = parseChatText(SAMPLE_CHAT_TEXT, SAMPLE_CHAT_NAME);

  it("produces 50+ unique links", () => {
    expect(result.stats.uniqueLinks).toBeGreaterThanOrEqual(50);
  });

  it("covers every locked category pill", () => {
    const present = new Set(result.links.filter((l) => !l.duplicate).map((l) => l.category));
    for (const category of LINK_CATEGORIES) expect(present.has(category)).toBe(true);
  });

  it("counts duplicate shares (YouTube video + Instagram shortcode)", () => {
    expect(result.stats.duplicatesSkipped).toBe(3);
  });

  it("strips tracking params and ignores private texts", () => {
    expect(result.stats.trackingRemoved).toBeGreaterThanOrEqual(10);
    expect(result.stats.privateTextsIgnored).toBeGreaterThanOrEqual(5);
  });

  it("keeps sender attribution for a multi-line message", () => {
    const multiLine = result.links.find((l) => l.url.includes("offline-first-bookmarks"));
    expect(multiLine?.sender).toBe("Maya");
    expect(multiLine?.url).not.toContain("utm_");
  });
});
