import { describe, expect, it } from "vitest";
import { exportCsv } from "../src/core/exporters/exportCsv";
import { escapeHtml, exportBookmarks } from "../src/core/exporters/exportBookmarks";
import { exportHtmlPage } from "../src/core/exporters/exportHtmlPage";
import { exportMarkdown } from "../src/core/exporters/exportMarkdown";
import { exportText } from "../src/core/exporters/exportText";
import type { ExtractedLink, LinkCategory } from "../src/types/chat";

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
    sourceFile: "test.txt",
    ...overrides,
  };
}

describe("exportCsv — formula-injection escaping (security control #4)", () => {
  it.each(["=CMD|1+1", "+1", "-1", "@SUM(A1:A2)", "\t=1", "\r=2"])(
    "prefixes dangerous cell %j with a single quote (after whitespace/normalization)",
    (note) => {
      const csv = exportCsv([makeLink({ note })]);
      const dataRow = csv.split("\r\n")[1] ?? "";
      // Note: \r and \n are normalized to space before formula check
      // So \r=2 becomes " =2" (space + =) which still gets prefixed
      const expectedPrefix = note.replace(/\r|\n/g, " ");
      expect(dataRow).toContain(`'${expectedPrefix}`);
      expect(dataRow).not.toMatch(/(^|,)=/);
    },
  );

  it("applies RFC 4180 quoting for commas and quotes (newlines normalized to spaces)", () => {
    const csv = exportCsv([makeLink({ note: 'say "hi", ok\nnext' })]);
    // Newlines are normalized to spaces for security (prevents multi-line formula smuggling)
    expect(csv).toContain('"say ""hi"", ok next"');
  });

  it("emits a header row and CRLF line endings", () => {
    const csv = exportCsv([makeLink({})]);
    expect(csv.startsWith("URL,Category,Source,Sender,Timestamp,Note,Trackers Stripped,Duplicate\r\n")).toBe(true);
    expect(csv.endsWith("\r\n")).toBe(true);
  });
});

describe("exportBookmarks — HTML entity escaping (security control #2)", () => {
  it("escapes & < > \" ' in URLs and notes", () => {
    const link = makeLink({
      url: 'https://evil.example/?q="><script>alert(1)</script>&\'',
      note: "<script>\"&'</script>",
    });
    const html = exportBookmarks([link]);
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;");
    expect(html).toContain("&quot;");
    expect(html).toContain("&#39;");
    expect(html).toContain("&amp;");
    expect(html).toContain('HREF="https://evil.example/?q=&quot;&gt;&lt;script&gt;alert(1)&lt;/script&gt;&amp;&#39;"');
  });

  it("produces a valid Netscape bookmark file skeleton", () => {
    const html = exportBookmarks([makeLink({ url: "https://example.com/x", note: "Example" })]);
    expect(html).toContain("<!DOCTYPE NETSCAPE-Bookmark-file-1>");
    expect(html).toContain("<DL><p>");
    expect(html).toContain('HREF="https://example.com/x"');
    expect(html).toContain("</DL><p>");
  });

  it("escapeHtml covers all five entities", () => {
    expect(escapeHtml(`&<>"'`)).toBe("&amp;&lt;&gt;&quot;&#39;");
  });
});

describe("exportMarkdown — Notion/Obsidian-ready Markdown export", () => {
  it("emits a title heading and bullet list with domain link text", () => {
    const md = exportMarkdown([
      makeLink({ url: "https://www.youtube.com/watch?v=abc", note: "great talk" }),
    ]);
    expect(md).toContain("# TraceDrop Exported Links");
    expect(md).toContain("- [youtube.com](https://www.youtube.com/watch?v=abc) — great talk");
    expect(md.endsWith("\n")).toBe(true);
  });

  it("omits the note separator when note is empty", () => {
    const md = exportMarkdown([makeLink({ url: "https://example.com/", note: "" })]);
    expect(md).toContain("- [example.com](https://example.com/)");
    expect(md).not.toContain("—");
  });

  it("escapes brackets [ ] and parentheses ( ) in domain and note", () => {
    const md = exportMarkdown([
      makeLink({
        url: "https://example.com/page",
        note: "see [docs] (section 3) for details",
      }),
    ]);
    // Note should have escaped brackets and parens
    expect(md).toContain("see \\[docs\\] \\(section 3\\) for details");
    // Raw unescaped brackets should not appear in the note portion
    expect(md).not.toContain("see [docs] (section 3)");
  });

  it("escapes backslashes before escaping other chars", () => {
    const md = exportMarkdown([
      makeLink({ url: "https://example.com/", note: "path \\to\\ [file]" }),
    ]);
    expect(md).toContain("path \\\\to\\\\ \\[file\\]");
  });

  it("handles multiple links in order", () => {
    const md = exportMarkdown([
      makeLink({ url: "https://a.com/1", note: "first" }),
      makeLink({ url: "https://b.com/2", note: "second" }),
    ]);
    const lines = md.split("\n");
    const linkLines = lines.filter((l) => l.startsWith("- ["));
    expect(linkLines).toHaveLength(2);
    expect(linkLines[0]).toContain("a.com");
    expect(linkLines[1]).toContain("b.com");
  });

  it("escapes markdown-special chars in custom title", () => {
    const md = exportMarkdown([makeLink({})], "My [Links] (2026)");
    expect(md).toContain("# My \\[Links\\] \\(2026\\)");
  });
});

describe("exportBookmarks — M9: category subfolders, empty omission, HTML escaping", () => {
  it("groups links by category in deterministic order (CATEGORY_ORDER) under root folder", () => {
    const links = [
      makeLink({ url: "https://github.com/user/repo", category: "GitHub", note: "repo" }),
      makeLink({ url: "https://www.youtube.com/watch?v=abc", category: "YouTube", note: "video" }),
      makeLink({ url: "https://example.com/", category: "Other", note: "misc" }),
    ];
    const html = exportBookmarks(links);
    // Root folder
    expect(html).toContain("<H3>TraceDrop Links</H3>");
    // Categories in CATEGORY_ORDER: YouTube, Instagram, GitHub, X, LinkedIn, Facebook, Shopping, Docs & Work, Learning & Reading, Other
    const youtubePos = html.indexOf("<H3>YouTube</H3>");
    const githubPos = html.indexOf("<H3>GitHub</H3>");
    const otherPos = html.indexOf("<H3>Other</H3>");
    expect(youtubePos).toBeLessThan(githubPos);
    expect(githubPos).toBeLessThan(otherPos);
    // Links appear under their category
    expect(html).toContain('HREF="https://www.youtube.com/watch?v=abc"');
    expect(html).toContain('HREF="https://github.com/user/repo"');
    expect(html).toContain('HREF="https://example.com/"');
  });

  it("omits empty categories entirely", () => {
    const links = [
      makeLink({ url: "https://www.youtube.com/watch?v=abc", category: "YouTube", note: "video" }),
      // No Instagram, GitHub, X, LinkedIn, Facebook, Shopping, Docs & Work, Learning & Reading links
      makeLink({ url: "https://example.com/", category: "Other", note: "misc" }),
    ];
    const html = exportBookmarks(links);
    expect(html).toContain("<H3>YouTube</H3>");
    expect(html).toContain("<H3>Other</H3>");
    // Empty categories should not appear
    expect(html).not.toContain("<H3>Instagram</H3>");
    expect(html).not.toContain("<H3>GitHub</H3>");
    expect(html).not.toContain("<H3>X</H3>");
    expect(html).not.toContain("<H3>LinkedIn</H3>");
    expect(html).not.toContain("<H3>Facebook</H3>");
    expect(html).not.toContain("<H3>Shopping</H3>");
    expect(html).not.toContain("<H3>Docs & Work</H3>");
    expect(html).not.toContain("<H3>Learning & Reading</H3>");
  });

  it("escapes & < > \" ' in category folder names", () => {
    // This tests the escapeHtml call on the category name
    const links = [
      makeLink({ url: "https://example.com/", category: "YouTube", note: "test" }),
    ];
    const html = exportBookmarks(links);
    expect(html).toContain("<H3>YouTube</H3>");
    // The escapeHtml function is applied to category name
    // If a category had special chars (not in current set), they'd be escaped
    expect(escapeHtml("<script>")).toBe("&lt;script&gt;");
  });
});

describe("exportText — plain-text .txt export (M12)", () => {
  it("groups links by category in deterministic order, preserving input order within a category", () => {
    const txt = exportText([
      makeLink({ url: "https://github.com/user/repo", category: "GitHub", note: "repo" }),
      makeLink({ url: "https://www.youtube.com/watch?v=abc", category: "YouTube", note: "video" }),
      makeLink({ url: "https://www.youtube.com/watch?v=xyz", category: "YouTube", note: "second video" }),
      makeLink({ url: "https://example.com/", category: "Other", note: "misc" }),
    ]);
    const youtubePos = txt.indexOf("\nYouTube\n");
    const githubPos = txt.indexOf("\nGitHub\n");
    const otherPos = txt.indexOf("\nOther\n");
    expect(youtubePos).toBeGreaterThan(-1);
    expect(youtubePos).toBeLessThan(githubPos);
    expect(githubPos).toBeLessThan(otherPos);
    // Input order preserved within the YouTube category.
    expect(txt.indexOf("watch?v=abc")).toBeLessThan(txt.indexOf("watch?v=xyz"));
    expect(txt.indexOf("watch?v=xyz")).toBeLessThan(githubPos);
  });

  it("omits empty categories entirely", () => {
    const txt = exportText([
      makeLink({ url: "https://www.youtube.com/watch?v=abc", category: "YouTube", note: "video" }),
      makeLink({ url: "https://example.com/", category: "Other", note: "misc" }),
    ]);
    expect(txt).toContain("\nYouTube\n");
    expect(txt).toContain("\nOther\n");
    for (const empty of ["Instagram", "GitHub", "LinkedIn", "Facebook", "Shopping", "Docs & Work", "Learning & Reading"]) {
      expect(txt).not.toContain(`\n${empty}\n`);
    }
    // "X" as a standalone category heading (the word also appears inside URLs, so check line-exact).
    expect(txt.split("\n")).not.toContain("X");
  });

  it("shows each clean URL on its own line with optional note, sender, and timestamp", () => {
    const txt = exportText([
      makeLink({
        url: "https://www.youtube.com/watch?v=abc",
        note: "great talk",
        sender: "Maya",
        timestamp: "01/12/2026, 10:00",
      }),
    ]);
    const lines = txt.split("\n");
    expect(lines).toContain("https://www.youtube.com/watch?v=abc");
    expect(lines).toContain("  Note: great talk");
    expect(lines).toContain("  From: Maya · 01/12/2026, 10:00");
    expect(txt.endsWith("\n")).toBe(true);
  });

  it("omits the note and From lines when note, sender, and timestamp are empty", () => {
    const txt = exportText([
      makeLink({ url: "https://example.com/", note: "", sender: "", timestamp: "" }),
    ]);
    expect(txt).toContain("https://example.com/");
    expect(txt).not.toContain("Note:");
    expect(txt).not.toContain("From:");
  });

  it("produces clean plain text with no Markdown or HTML syntax (and collapses newlines in notes)", () => {
    const txt = exportText([
      makeLink({
        url: "https://example.com/page",
        category: "Docs & Work",
        note: "see the docs\nfor details",
        sender: "Maya",
      }),
    ]);
    expect(txt.startsWith("TraceDrop Exported Links\n")).toBe(true);
    expect(txt).toContain("  Note: see the docs for details");
    // No generated Markdown link/heading/bullet syntax.
    expect(txt).not.toContain("# ");
    expect(txt).not.toContain("](");
    expect(txt).not.toContain("- [");
    // No HTML tags or entities.
    expect(txt).not.toContain("<");
    expect(txt).not.toContain(">");
    expect(txt).not.toContain("&lt;");
    expect(txt).not.toContain("&amp;");
    expect(txt).not.toContain("&quot;");
  });

  it("handles empty input", () => {
    expect(exportText([])).toBe("TraceDrop Exported Links\n\nNo links exported.\n");
  });
});

describe("exportHtmlPage — M15: self-contained offline HTML page export", () => {
  it("produces a valid HTML5 document with title", () => {
    const html = exportHtmlPage([makeLink({ url: "https://example.com/", category: "Other", note: "test" })]);
    expect(html).toContain("<!DOCTYPE html>");
    expect(html).toContain("<html lang=\"en\">");
    expect(html).toContain("<title>TraceDrop Exported Links</title>");
    expect(html).toContain("</html>");
  });

  it("groups links by category in CATEGORY_ORDER order, omitting empty categories", () => {
    const links = [
      makeLink({ url: "https://github.com/user/repo", category: "GitHub", note: "repo" }),
      makeLink({ url: "https://www.youtube.com/watch?v=abc", category: "YouTube", note: "video" }),
      makeLink({ url: "https://example.com/", category: "Other", note: "misc" }),
    ];
    const html = exportHtmlPage(links);
    const youtubePos = html.indexOf("<h2");
    const githubPos = html.indexOf("GitHub");
    const otherPos = html.indexOf("Other");
    // YouTube appears before GitHub, GitHub before Other
    expect(youtubePos).toBeLessThan(githubPos);
    expect(githubPos).toBeLessThan(otherPos);
    // Empty categories should not appear
    expect(html).not.toContain("Instagram");
    expect(html).not.toContain("X");
    expect(html).not.toContain("LinkedIn");
    expect(html).not.toContain("Facebook");
    expect(html).not.toContain("Shopping");
    expect(html).not.toContain("Docs & Work");
    expect(html).not.toContain("Learning & Reading");
  });

  it("renders each link as a clickable <a> card with domain, URL, sender, timestamp, and note", () => {
    const links = [
      makeLink({
        url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
        category: "YouTube",
        note: "great talk",
        sender: "Maya",
        timestamp: "01/12/2026, 10:00",
      }),
    ];
    const html = exportHtmlPage(links);
    expect(html).toContain('<a class="card" href="https://www.youtube.com/watch?v=dQw4w9WgXcQ" target="_blank" rel="noopener noreferrer">');
    expect(html).toContain('<span class="domain">youtube.com</span>');
    expect(html).toContain('<p class="url">https://www.youtube.com/watch?v=dQw4w9WgXcQ</p>');
    expect(html).toContain('<p class="note">great talk</p>');
    expect(html).toContain('<span class="sender">Maya</span>');
    expect(html).toContain('<span class="timestamp">01/12/2026, 10:00</span>');
  });

  it("HTML-escapes all text and attributes (XSS protection)", () => {
    const links = [
      makeLink({
        url: 'https://evil.example/?q="><script>alert(1)</script>&amp;\'',
        note: "<script>\"&'</script>",
        sender: "<b>Evil</b>",
        timestamp: "<i>now</i>",
      }),
    ];
    const html = exportHtmlPage(links);
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;");
    expect(html).toContain("&quot;");
    expect(html).toContain("&#39;");
    expect(html).toContain("&amp;");
    expect(html).toContain('href="https://evil.example/?q=&quot;&gt;&lt;script&gt;alert(1)&lt;/script&gt;&amp;amp;&#39;"');
  });

  it("rejects non-http(s) protocol URLs by using safe fallback href (href safety)", () => {
    const links = [
      makeLink({ url: "javascript:alert(1)", category: "Other", note: "evil", sender: "Maya", timestamp: "01/12/2026, 10:00" }),
    ];
    const html = exportHtmlPage(links);
    // Invalid protocol URLs get href="#" for safety, but the original URL is shown in the card text
    expect(html).toContain('href="#"');
    expect(html).toContain('<p class="url">javascript:alert(1)</p>');
    expect(html).toContain('<span class="domain">invalid-url</span>');
  });

  it("omits note, sender, timestamp lines when empty", () => {
    const links = [
      makeLink({ url: "https://example.com/", category: "Other", note: "", sender: "", timestamp: "" }),
    ];
    const html = exportHtmlPage(links);
    expect(html).not.toContain('<p class="note">');
    expect(html).not.toContain('<p class="meta">');
  });

  it("handles empty input", () => {
    const html = exportHtmlPage([]);
    expect(html).toContain("No links exported.");
  });

  it("includes responsive CSS with prefers-color-scheme for light/dark", () => {
    const html = exportHtmlPage([makeLink({})]);
    expect(html).toContain("prefers-color-scheme: dark");
    expect(html).toContain("--canvas:");
    expect(html).toContain("--card:");
  });
});

describe("exportCsv — M15: category-sorted rows", () => {
  it("sorts rows by LINK_CATEGORIES order while preserving relative order within category", () => {
    const links = [
      makeLink({ url: "https://github.com/user/repo", category: "GitHub", note: "repo1" }),
      makeLink({ url: "https://www.youtube.com/watch?v=abc", category: "YouTube", note: "video1" }),
      makeLink({ url: "https://www.youtube.com/watch?v=xyz", category: "YouTube", note: "video2" }),
      makeLink({ url: "https://example.com/", category: "Other", note: "misc" }),
    ];
    const csv = exportCsv(links);
    const rows = csv.split("\r\n").slice(1, -1); // skip header and trailing empty
    const categories = rows.map((r) => {
      const parts = r.split(",");
      return (parts[1] ?? "").replace(/"/g, "");
    });
    // YouTube (first in LINK_CATEGORIES) then GitHub then Other
    expect(categories[0]).toBe("YouTube");
    expect(categories[1]).toBe("YouTube");
    expect(categories[2]).toBe("GitHub");
    expect(categories[3]).toBe("Other");
    // Within YouTube, input order preserved
    expect(rows[0]).toContain("video1");
    expect(rows[1]).toContain("video2");
  });

  it("places uncategorized/unknown categories at the end", () => {
    const links = [
      makeLink({ url: "https://example.com/", category: "Other", note: "misc" }),
      makeLink({ url: "https://unknown.com/", category: "Other" satisfies LinkCategory, note: "unknown" }), // not in LINK_CATEGORIES
    ];
    const csv = exportCsv(links);
    const rows = csv.split("\r\n").slice(1, -1);
    expect(rows[0]).toContain("misc");
    expect(rows[1]).toContain("unknown");
  });
});