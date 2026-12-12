# TraceDrop — Specification (Human-Locked)

> This file is **Human-Locked (Read-Only)**. Do not edit autonomously. See `AGENTS.md` for the permission rule.

## Goal

Extract, clean, deduplicate, categorize, and export links from WhatsApp `.txt` / `.zip` exports or pasted chat text — **100% locally in the browser**.

## Strict Non-Goals (v1)

- No online title/metadata fetching.
- No server uploads or backend of any kind.
- No analytics, tracking, or cookies.
- No user accounts.
- No AI chat summaries or charts.
- No media file extraction.

## Locked v1 Features

### Inputs

- Drag-and-drop / file picker accepting `.txt` and `.zip`.
- **Paste Chat Text** tab.
- **Try Sample Chat** button.
- Collapsible Android & iPhone WhatsApp export guide ("Without Media").

### Parser (Web Worker)

- `jszip` extraction + Android & iPhone message parser.
- Handles invisible Unicode (`\u200E`, `\u202F`).
- Handles multi-line messages.
- Strips trailing punctuation from URLs.
- Detects `www.` bare links.
- Detects Markdown links (`[label](url)`).

### Smart Deduplication & Cleaning

- Tracking-param denylist: `si`, `fbclid`, `utm_*`, `igsh`, `ref`, `gclid` — explicitly **preserving functional params** `v=` and `list=`.
- Canonical deduplication by:
  - YouTube Video ID (`youtu.be`, `watch?v=`, `/shorts/`),
  - Instagram shortcode (`/p/`, `/reel/`, `/tv/`).
- Optional **Include Duplicates** toggle.
- Short message note / context snippet stored per link.

### UI & Exports

- 4 plain-English stat cards: `Unique Links Found`, `Duplicates Skipped`, `Tracking Removed`, `Private Texts Ignored`.
- Auto-hiding category pills with counts: `YouTube`, `Instagram`, `GitHub`, `X`, `LinkedIn`, `Facebook`, `Shopping`, `Docs & Work`, `Learning & Reading`, `Other`.
- Live search.
- `Load More` pagination at 50 per page.
- Exports: **CSV**, **Chrome Bookmarks `.html`**, **Copy All**.

## 5 Mandatory Security Controls

1. Strict `http:` / `https:` protocol allowlist + `target="_blank" rel="noopener noreferrer nofollow"` on all external links.
2. HTML entity escaping (`& < > " '`) in the Chrome Bookmarks `.html` export.
3. **Zip Bomb guard** inside the Web Worker: total uncompressed size ≤ 50 MB and max 5 `.txt` files (clean error state if exceeded).
4. **CSV formula-injection escaping:** prefix cells starting with `=`, `+`, `-`, `@`, `\t`, `\r` with `'`.
5. Linear, ReDoS-safe URL regex + strict HTTP CSP (`connect-src 'none'`, `frame-ancestors 'none'`) in `public/_headers`.

## Golden Messy Test Cases (must be covered in Vitest)

- Android & iPhone timestamps with `\u200E` / `\u202F`.
- Multi-line messages with the URL on a continuation line.
- Trailing punctuation: `url.`, `(url),`, `url!`, `url]`.
- `www.` bare URLs and `[Title](https://...)` Markdown links.
- Malicious schemes dropped: `javascript:alert(1)`, `data:text/html,...`, `file:///...`.
- YouTube `youtu.be/ID?si=x` + `youtube.com/watch?v=ID&list=PL1&si=y` deduped to 1 while keeping `v=` & `list=`.
- Instagram `/reel/CODE/?igsh=1` + `/p/CODE/?utm_source=ig` deduped to 1.
- CSV formula-injection cells (`=CMD`, `+1`, `-1`, `@SUM`, `\t=1`) safely prefixed.
- Bookmarks `.html` escaping of `<script>"&'` in notes/URLs.
- Zip Bomb guard rejecting > 50 MB uncompressed or > 5 `.txt` files.

## Testable Acceptance Criteria / Definition of Done (v1)

Clear pass/fail checklist for the v1 release:

- [ ] All four verification commands pass green: `npx tsc --noEmit`, `npm run lint`, `npm run test`, `npm run build`.
- [ ] Every Golden Messy Test Case above has a passing Vitest test.
- [ ] All 5 Mandatory Security Controls are implemented and covered by tests.
- [ ] Dropping a `.txt` or `.zip` WhatsApp export (or pasting text / using Try Sample Chat) produces the correct stat cards, category pills, and filtered link list.
- [ ] Deduplication, tracking-param stripping, and canonicalization behave exactly as specified.
- [ ] CSV, Chrome Bookmarks `.html`, and Copy All exports are correct and safe (escaping verified).
- [ ] Zip Bomb guard triggers a clean error state on oversized archives.
- [ ] App makes **zero network requests** (verifiable in DevTools Network tab).
- [ ] Light/Dark themes and 375px mobile layout render correctly with no horizontal scroll.
