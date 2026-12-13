# TraceDrop — Specification (Human-Locked)

> This file is **Human-Locked (Read-Only)**. Do not edit autonomously. See `AGENTS.md` for the permission rule.

## Goal

Extract, clean, deduplicate, categorize, and export links from WhatsApp `.txt` / `.zip` exports, Telegram Desktop `.json` / `.html` exports, or pasted chat text — **100% locally in the browser**.

## Strict Non-Goals (v1)

- No online title/metadata fetching.
- No server uploads or backend of any kind.
- No analytics, tracking, or cookies.
- No user accounts.
- No AI chat summaries or charts.
- No media file extraction.

## Locked v1 Features

### Inputs

- Drag-and-drop / file picker accepting `.txt`, `.zip`, `.json`, and `.html` (multiple files, up to 5 total chat sources; WhatsApp and Telegram files merge seamlessly).
- **Add Another Chat** button in After Drop to merge additional `.txt`/`.zip`/`.json`/`.html` files.
- **Paste Chat Text** tab with a 10 MB guard (oversized pastes prompt a `.txt` upload instead of lagging the main thread).
- **Try Sample Chat** button.
- Collapsible export guide: Android & iPhone WhatsApp ("Without Media") + Telegram Desktop (JSON or HTML), including a Mac note to use desktop.telegram.org.

### Parser (Web Worker)

- `jszip` extraction + Android & iPhone WhatsApp message parser + Telegram Desktop parser.
- **Telegram JSON** (`result.json`): `messages[]` with `text` as string or array of entity objects (`{type:'link', text}`, `{type:'text_link', text, href}`), plus `text_entities[]`; safe `JSON.parse` with prototype-pollution guard.
- **Telegram HTML** (`messages.html`): DOM-free linear scan (no `DOMParser`/`innerHTML`), extracts message blocks, `from_name`, `title="..."` dates, `<a href>` links with HTML entity decoding (`&amp;` etc.), and bare URLs — ReDoS-safe.
- **Auto-detect router**: each source file routed by extension (`.txt` → WhatsApp, `.json`/`.html` → Telegram); cross-app merging with shared canonical dedupe.
- **Combined Zip Bomb guard**: total uncompressed size ≤ 50 MB and max 5 chat files (`.txt`/`.json`/`.html`) across all merged files/zips; raw `.json`/`.html` size checked before reading into memory.
- Handles invisible Unicode (`\u200E`, `\u202F`).
- International timestamps: WhatsApp `DD.MM.YY`, `DD.MM.YYYY`, `YYYY-MM-DD`, and dotted `a.m.` / `p.m.` meridiem in addition to Android/iPhone `/` formats; Telegram JSON ISO dates and HTML `DD.MM.YYYY HH:MM:SS` titles.
- Each link stores optional `timestampMs` (epoch ms) when the date is parseable; missing/invalid dates stay `undefined`.
- Handles multi-line messages.
- Strips trailing punctuation from URLs.
- Detects `www.` bare links.
- Detects Markdown links (`[label](url)`).
- **Cross-file canonical deduplication** (YouTube Video ID, Instagram shortcode, normalized URL) with `sourceFile` attribution per link.

### Smart Deduplication & Cleaning

- Tracking-param denylist: `si`, `fbclid`, `utm_*`, `igsh`, `ref`, `gclid` — explicitly **preserving functional params** `v=` and `list=`.
- Canonical deduplication by:
  - YouTube Video ID (`youtu.be`, `watch?v=`, `/shorts/`),
  - Instagram shortcode (`/p/`, `/reel/`, `/tv/`),
  - X / Twitter status path (`twitter.com`, `mobile.twitter.com`, `x.com` → `x:<path>`, stripping share params `s` / `t` on those hosts only),
  - Amazon ASIN (`/dp/<ASIN>` or `/gp/product/<ASIN>` → `amz:<host>:<ASIN>`, stripping `/ref=...` path segments).
- **Cross-file canonical deduplication** merges links from all loaded chats; `sourceFile` attribution stored per link.
- Optional **Include Duplicates** toggle.
- Short message note / context snippet stored per link.

### UI & Exports

- 4 plain-English stat cards: `Links Found`, `Duplicates Removed`, `Trackers Cleaned`, `Messages Ignored`.
- Auto-hiding category pills with counts: `YouTube`, `Instagram`, `GitHub`, `X`, `LinkedIn`, `Facebook`, `Shopping`, `Docs & Work`, `Learning & Reading`, `Other`.
- Live search.
- `Load More` pagination at 50 per page.
- Exports: **CSV** (includes `Source` column with formula-injection escaping), **Chrome Bookmarks `.html`**, **Markdown `.md`** (M4.9, Notion/Obsidian-ready with bracket/paren escaping), **Copy All**.
- Auto-hiding **Sender Filter** dropdown (M4.9): shown only when ≥ 2 unique senders exist; filters visible links, `Copy {N} Links`, and all exports by selected sender.
- **Quick Hide (M8)**: a quiet `×` action on each link hides it from the visible list, category counts, `Copy {N} Links`, and every export. The toast offers **Undo**, and a quiet `{N} hidden · Restore all` control restores hidden links; hidden state clears when a new result loads.
- **Auto-hiding Date-Range Filter (M8)**: a compact `All Time` / `Last 7 Days` / `Last 30 Days` / `Last 6 Months` / `This Year` dropdown appears only when at least one link has a valid `timestampMs` (hidden for undated links); non-`All Time` ranges exclude links without a timestamp.
- **Auto-hiding Tag Filter (M9)**: a compact `<select>` dropdown (`All Tags` + `#tag (count)` options) appears only when at least one visible link has tags; selecting a tag filters visible links, `Copy {N} Links`, and all exports. If the last link with the active tag is hidden, the filter silently falls back to `All Tags` (no ghost filter).
- When >1 chat source merged: `sourceFile` shown as quiet muted inline metadata in link list; After Drop title shows merged count + filenames.

## 5 Mandatory Security Controls

1. Strict `http:` / `https:` protocol allowlist + `target="_blank" rel="noopener noreferrer nofollow"` on all external links.
2. HTML entity escaping (`& < > " '`) in the Chrome Bookmarks `.html` export.
3. **Zip Bomb guard** inside the Web Worker: total uncompressed size ≤ 50 MB and max 5 chat files (`.txt`/`.json`/`.html`) (clean error state if exceeded).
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
- Zip Bomb guard rejecting > 50 MB uncompressed or > 5 chat files.
- **Cross-file merge & dedupe**: same YouTube ID / IG shortcode / normalized URL across `chat1.txt` and `chat2.txt` → 1 unique + 1 duplicate skipped, accurate combined stats.
- **X / Amazon dedupe (M7)**: `twitter.com/...?s=20&t=abc` + `x.com/...` → 1; two Amazon product links with different SEO slugs + `/ref=...` → 1; YouTube `t=` timestamps preserved.
- **International dates + timestamps (M7)**: WhatsApp `DD.MM.YY`, `YYYY-MM-DD`, and `p.m.` formats plus Telegram JSON/HTML dates produce a valid `timestampMs`.
- **Quick Hide + Date-Range Filter (M8)**: hidden links disappear from visible rows, category counts, Copy and all exports (Undo/Restore restores them); `matchesDateRange` covers 7d/30d/6m/year boundaries and excludes `undefined` timestamps from every non-`all` range.
- **Auto-hiding Tag Filter + Ghost Filter Prevention (M9)**: tag filter appears only when tags exist, filters links/Copy/exports, and silently falls back to `All Tags` when the last link with the active tag is hidden (no ghost filter).
- **Cross-app merge (M5)**: WhatsApp `chat.txt` + Telegram `result.json` / `messages.html` sharing the same YouTube ID / IG shortcode → deduped to 1 unique + 1 duplicate, accurate `sourceFile` & CSV `Source` column.
- **Telegram JSON**: string `text`, array `text` (`text_link` with `href`, `link`), `text_entities`, tracker stripping, private messages ignored, malformed JSON → clean error, prototype-pollution-safe.
- **Telegram HTML**: `<a href>` extraction, `&amp;` decoding preserving `v=`/`list=` while stripping `si=`, sender (`from_name`) & date extraction, `javascript:`/`data:` hrefs rejected, 500 KB malformed HTML < 500 ms.
- **Source attribution**: `sourceFile` per link and CSV `Source` column including formula-injection escaping for malicious filenames like `=cmd.txt`.
- **Combined guard**: rejects >5 total chat sources (`.txt`/`.json`/`.html`) across multiple files/zips and >50 MB combined uncompressed size.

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
