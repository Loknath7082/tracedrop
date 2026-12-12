import { describe, expect, it } from "vitest";
import { categorizeUrl } from "../src/core/categorizer/categorizeUrl";
import { LINK_CATEGORIES } from "../src/types/chat";

describe("categorizeUrl — all 10 locked categories", () => {
  it.each([
    ["https://www.youtube.com/watch?v=abc", "YouTube"],
    ["https://youtu.be/abc", "YouTube"],
    ["https://www.instagram.com/reel/ABC/", "Instagram"],
    ["https://github.com/user/repo", "GitHub"],
    ["https://gist.github.com/user/abc", "GitHub"],
    ["https://x.com/user/status/1", "X"],
    ["https://twitter.com/user/status/1", "X"],
    ["https://www.linkedin.com/in/user/", "LinkedIn"],
    ["https://www.facebook.com/groups/1/", "Facebook"],
    ["https://fb.com/page", "Facebook"],
    ["https://www.amazon.com/dp/B0XYZ", "Shopping"],
    ["https://www.ebay.com/itm/123", "Shopping"],
    ["https://www.etsy.com/listing/123", "Shopping"],
    ["https://docs.google.com/document/d/abc/edit", "Docs & Work"],
    ["https://www.notion.so/Page-abc", "Docs & Work"],
    ["https://acme.atlassian.net/jira/software/projects/X/boards/1", "Docs & Work"],
    ["https://medium.com/@u/post", "Learning & Reading"],
    ["https://dev.to/u/post", "Learning & Reading"],
    ["https://en.wikipedia.org/wiki/X", "Learning & Reading"],
    ["https://arxiv.org/abs/2401.00001", "Learning & Reading"],
    ["https://stackoverflow.com/questions/1", "Learning & Reading"],
    ["https://news.ycombinator.com/item?id=1", "Learning & Reading"],
    ["https://totally-random-blog.dev/post", "Other"],
  ] as const)("%s -> %s", (url, expected) => {
    expect(categorizeUrl(url)).toBe(expected);
  });

  it("covers exactly the 10 locked categories", () => {
    expect(LINK_CATEGORIES).toHaveLength(10);
  });

  it("returns Other for unparseable input", () => {
    expect(categorizeUrl("not a url")).toBe("Other");
  });
});
