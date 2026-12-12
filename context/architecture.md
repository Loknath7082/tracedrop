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
    parser/                     # Android & iPhone message parsing, message splitting
    cleaner/                    # URL cleanup: protocol allowlist, param strip, trailing punctuation
    categorizer/                # Category pills classification
    exporters/                  # CSV, Chrome Bookmarks .html, Copy All
    sampleChat.ts               # "Try Sample Chat" fixture
  components/                   # React UI components (Dropzone, StatCards, Pills, LinkList, ...)
tests/                          # Vitest unit tests (golden messy cases)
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

1. **Unzip + Combined Zip Bomb Guard** — total uncompressed ≤ 50 MB, max 5 `.txt` sources across all merged files/zips; clean error state if exceeded.
2. **Unicode Normalize** — strip/handle `\u200E`, `\u202F`.
3. **Message Split** — Android & iPhone formats; multi-line messages joined.
4. **ReDoS-safe URL Extract** — linear regex; `www.` bare URLs; Markdown `[label](url)` links; trailing punctuation stripped.
5. **Protocol Allowlist + Param Strip** — only `http:`/`https:`; remove `si`, `fbclid`, `utm_*`, `igsh`, `ref`, `gclid`; preserve `v=`, `list=`.
6. **Cross-File Canonical Dedupe** — by YouTube Video ID, Instagram shortcode, normalized URL; `sourceFile` attribution per link.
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
