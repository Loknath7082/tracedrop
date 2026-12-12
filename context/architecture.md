# TraceDrop — Architecture (Human-Locked)

> This file is **Human-Locked (Read-Only)**. Do not edit autonomously. See `AGENTS.md` for the permission rule.

## Modular Folder / File Map

```
public/
  _headers                      # Cloudflare Pages security headers (CSP etc.)
src/
  types/
    chat.ts                     # Shared domain types (ExtractedLink, ParseResult, WorkerRequest/Response, ...)
  workers/
    chatParser.worker.ts        # Web Worker entry: unzip + parse heavy lifting
  core/
    parser/
      chatParser.ts             # Android & iPhone WhatsApp parsing, message splitting, cross-file dedupe
      telegramParser.ts         # Telegram Desktop .json & .html parsing (DOM-free, ReDoS-safe) + auto-detect router
      zipExtractor.ts           # jszip extraction + streaming Zip Bomb guard (.txt/.json/.html)
    cleaner/                    # URL cleanup: protocol allowlist, param strip, trailing punctuation
    categorizer/                # Category pills classification
    exporters/                  # CSV, Chrome Bookmarks .html, Markdown .md, Copy All
    sampleChat.ts               # "Try Sample Chat" fixture
  components/                   # React UI components (Dropzone, StatCards, Pills, LinkList, ...)
tests/                          # Vitest unit tests (golden messy cases + adversarial)
```

## Typed Web Worker Message Contract

```ts
type WorkerRequest =
  | { type: "PARSE_FILE"; file: File }
  | { type: "PARSE_TEXT"; text: string }
  | { type: "PARSE_FILES"; files: File[]; sourceNames: string[] };

type WorkerResponse =
  | { type: "RESULT"; result: ParseResult }
  | { type: "ERROR"; message: string };
```

## Core Domain Types (src/types/chat.ts)

```ts
interface ExtractedLink {
  url: string;
  category: Category;
  sourceFile: string;           // filename of originating chat
  note?: string;                // short message context snippet
  trackersStripped: string[];   // list of removed tracking params
  isDuplicate: boolean;         // canonical dedupe flag
}

interface ParseResult {
  links: ExtractedLink[];
  stats: ParseStats;
  sourceFiles: string[];        // all merged source filenames
}

interface ParseStats {
  unique: number;
  duplicates: number;
  trackersRemoved: number;
  privateTexts: number;
}
```

## Parser Pipeline (linear, deterministic, inside the Web Worker)

0. **Auto-Detect Router** — each source file routed by extension: `.txt` → WhatsApp, `.json`/`.html` → Telegram Desktop (M5); cross-app files share one dedupe pipeline.
1. **Unzip + Combined Zip Bomb Guard** — total uncompressed ≤ 50 MB, max 5 chat files (`.txt`/`.json`/`.html`) across all merged files/zips; raw `.json`/`.html` size checked before reading; clean error state if exceeded.
2. **Unicode Normalize** — strip/handle `\u200E`, `\u202F`.
3. **Message Split** — Android & iPhone formats (WhatsApp); Telegram JSON `messages[]` (string/array text + `text_entities`) or Telegram HTML message blocks (DOM-free linear scan); multi-line messages joined.
4. **ReDoS-safe URL Extract** — linear regex; `www.` bare URLs; Markdown `[label](url)` links; Telegram `<a href>` + `text_link` hrefs; trailing punctuation stripped; HTML entities decoded.
5. **Protocol Allowlist + Param Strip** — only `http:`/`https:`; remove `si`, `fbclid`, `utm_*`, `igsh`, `ref`, `gclid`; preserve `v=`, `list=`.
6. **Cross-File Canonical Dedupe** — by YouTube Video ID, Instagram shortcode, normalized URL; `sourceFile` attribution per link (works across WhatsApp + Telegram).
7. **Categorize** — into the locked category pills.
8. **Stats** — unique links, duplicates skipped, trackers removed, private texts ignored (combined across all sources).

## Cloudflare Pages `public/_headers`

```
/*
  Content-Security-Policy: default-src 'self'; connect-src 'none'; frame-ancestors 'none'; object-src 'none'; base-uri 'self'
  X-Content-Type-Options: nosniff
  Referrer-Policy: no-referrer
  X-Frame-Options: DENY
```
