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
  | { type: "PARSE_TEXT"; text: string };

type WorkerResponse =
  | { type: "RESULT"; result: ParseResult }
  | { type: "ERROR"; message: string };
```

## Parser Pipeline (linear, deterministic, inside the Web Worker)

1. **Unzip + Zip Bomb Guard** — total uncompressed ≤ 50 MB, max 5 `.txt` files; clean error state if exceeded.
2. **Unicode Normalize** — strip/handle `\u200E`, `\u202F`.
3. **Message Split** — Android & iPhone formats; multi-line messages joined.
4. **ReDoS-safe URL Extract** — linear regex; `www.` bare URLs; Markdown `[label](url)` links; trailing punctuation stripped.
5. **Protocol Allowlist + Param Strip** — only `http:`/`https:`; remove `si`, `fbclid`, `utm_*`, `igsh`, `ref`, `gclid`; preserve `v=`, `list=`.
6. **Canonical Dedupe** — by YouTube Video ID and Instagram shortcode.
7. **Categorize** — into the locked category pills.
8. **Stats** — unique links, duplicates skipped, trackers removed, private texts ignored.

## Cloudflare Pages `public/_headers`

```
/*
  Content-Security-Policy: default-src 'self'; connect-src 'none'; frame-ancestors 'none'; object-src 'none'; base-uri 'self'
  X-Content-Type-Options: nosniff
  Referrer-Policy: no-referrer
  X-Frame-Options: DENY
```
