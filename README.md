# TraceDrop

**WhatsApp & Telegram Chat Link Extractor & URL Cleaner**

> Drop a WhatsApp or Telegram chat. Get clean, tracker-free links — 100% offline in your browser.

## 🔒 Privacy Promise

- **Zero network requests** — everything runs locally in your browser
- **No analytics, no tracking, no cookies**
- **No server uploads or backend of any kind**
- **No user accounts**
- **Self-hosted fonts** — zero external CDN/Google Fonts requests

## 🚀 Quick Start

```bash
# Install dependencies
npm install

# Development server
npm run dev

# Type check
npx tsc --noEmit

# Lint
npm run lint

# Run tests (93 tests)
npm run test

# Production build
npm run build
```

## ✨ Features

### Input Methods
- Drag-and-drop / file picker for WhatsApp `.txt`/`.zip` and Telegram `.json`/`.html` exports (up to 5 chat files, 50 MB combined)
- **Add Another Chat** button to incrementally merge additional exports (WhatsApp + Telegram mixed)
- Paste Chat Text tab
- Try Sample Chat button
- Collapsible export guide: WhatsApp Android/iPhone (Without Media) + Telegram Desktop (JSON or HTML)

### Parser (Web Worker)
- `jszip` extraction + Android & iPhone WhatsApp message parsing
- **Telegram Desktop support**: `result.json` (text entities, text_link hrefs) and `messages.html` (DOM-free linear scan, `<a href>` extraction, `&amp;` entity decoding) — ReDoS-safe, no DOM APIs
- **Combined Zip Bomb guard**: ≤50 MB uncompressed, ≤5 chat files (`.txt`/`.json`/`.html`) across all merged files
- Handles invisible Unicode (`\u200E`, `\u202F`)
- Multi-line message support
- Strips trailing punctuation from URLs
- Detects `www.` bare links and Markdown `[label](url)` links
- **Cross-file / cross-app canonical deduplication** (YouTube Video ID, Instagram shortcode, normalized URL) with `sourceFile` attribution per link — WhatsApp + Telegram chats merge seamlessly

### Smart Deduplication & Cleaning
- Tracking-param denylist: `si`, `fbclid`, `utm_*`, `igsh`, `ref`, `gclid` — **preserving `v=` and `list=`**
- Canonical deduplication by YouTube Video ID and Instagram shortcode
- Cross-file deduplication with `sourceFile` attribution
- Optional **Include Duplicates** toggle
- Short message context snippet per link

### UI & Exports
- 4 stat cards: `Unique Links Found`, `Duplicates Skipped`, `Tracking Removed`, `Private Texts Ignored`
- Auto-hiding category pills with counts (10 categories)
- Live search + `Include Duplicates` toggle
- `Load More` pagination (50 per page)
- Exports: **CSV** (includes `Source` column with formula-injection escaping), **Chrome Bookmarks `.html`**, **Copy All**
- When >1 chat merged: `sourceFile` shown as quiet muted inline metadata; title shows merged count + filenames

### 5 Mandatory Security Controls
1. **Strict protocol allowlist** (`http:`/`https:` only) + `target="_blank" rel="noopener noreferrer nofollow"` on all external links
2. **HTML entity escaping** in Chrome Bookmarks `.html` export (`& < > " '`)
3. **Zip Bomb guard** in Web Worker: ≤50 MB uncompressed, ≤5 chat files (`.txt`/`.json`/`.html`) (clean error state)
4. **CSV formula-injection escaping**: prefix cells starting with `=`, `+`, `-`, `@`, `\t`, `\r` with `'` (applies to `Source` column filenames too)
5. **Linear ReDoS-safe URL regex** + strict HTTP CSP (`connect-src 'none'`, `frame-ancestors 'none'`) via `public/_headers`

## 📁 Spec-Driven Files (5 files, 100% locked)

| File | Purpose |
|------|---------|
| `AGENTS.md` | Agent contract, mandatory reading order, Human-Locked permission rules |
| `context/spec.md` | Product specification, features, security controls, test cases, acceptance criteria |
| `context/design.md` | 60-30-10 Luxury Craft design system (Warm Pearl light / Deep Obsidian dark, Burnt Amber accent) |
| `context/architecture.md` | Architecture contracts: folder map, worker messages, domain types, parser pipeline, CSP headers |
| `context/tasks.md` | Milestones (M0–M4), Decisions & Gotchas Log (append-only) |

## ☁️ Cloudflare Deployment

### Option A: Cloudflare Pages (static assets)
1. Push to GitHub
2. In Cloudflare Pages: **Create a project** → Connect GitHub repo
3. Build command: `npm run build`
4. Build output directory: `dist`
5. Deploy — CSP headers from `public/_headers` are applied automatically

### Option B: Cloudflare Workers Static Assets (via `wrangler.jsonc`)
```bash
# Install wrangler
npm install -g wrangler

# Login
wrangler login

# Deploy
wrangler deploy
```
The `wrangler.jsonc` at repo root configures:
```jsonc
{
  "name": "tracedrop",
  "compatibility_date": "2026-12-12",
  "assets": { "directory": "./dist" }
}
```
This works for **both** Cloudflare Workers Static Assets and Cloudflare Pages.

## 🏗️ Tech Stack
- **Vite + React + TypeScript** (`strict: true`, zero `any`)
- **Tailwind CSS v4** (design tokens in CSS variables)
- **lucide-react** (icons)
- **jszip** (Web Worker unzipping)
- **Vitest** (93 unit tests)
- **ESLint** (flat config)

## 📦 Project Structure
```
public/
  _headers              # Cloudflare Pages CSP + security headers
src/
  types/chat.ts         # Shared domain types (ExtractedLink, ParseResult, WorkerRequest/Response)
  workers/
    chatParser.worker.ts  # Web Worker: unzip + parse (off main thread)
  core/
    parser/             # Android/iPhone message splitting, zip extraction
    cleaner/            # URL cleanup: protocol allowlist, param strip, trailing punctuation
    categorizer/        # 10 category pills classification
    exporters/          # CSV, Chrome Bookmarks .html, Copy All
    sampleChat.ts       # "Try Sample Chat" fixture
  components/           # React UI (Dropzone, StatCards, Pills, LinkList, ...)
  hooks/
    useChatParser.ts    # Worker lifecycle + stale-response guard
    useTheme.ts         # Light/Dark with localStorage (try/catch, pre-paint)
tests/                  # 93 Vitest tests (golden messy cases + merge tests)
```

## 🧪 Test Coverage
All 93 tests pass, covering:
- Android & iPhone timestamps with `\u200E` / `\u202F`
- Multi-line messages with URL on continuation line
- Trailing punctuation: `url.`, `(url),`, `url!`, `url]`
- `www.` bare URLs and Markdown `[Title](https://...)` links
- Malicious schemes dropped: `javascript:`, `data:`, `file:`
- YouTube/Instagram canonical deduplication (preserving `v=` & `list=`)
- CSV formula-injection escaping (`=CMD`, `+1`, `-1`, `@SUM`, `\t=1`)
- Bookmarks `.html` escaping of `<script>"&'`
- Zip Bomb guard (>50 MB / >5 `.txt` files)
- **Cross-file merge & dedupe** (same YouTube ID / IG shortcode / normalized URL across files)
- **Source attribution** (`sourceFile` per link, CSV `Source` column with escaping)
- **Combined guard** (rejects >5 total chat sources / >50 MB combined across files/zips)
- **Telegram JSON**: string/array text entities, `text_link` hrefs, `link` type, `text_entities`, tracker stripping, private messages
- **Telegram HTML**: `<a href>` extraction, `&amp;` decoding preserving `v=`/`list=` while stripping `si=`, sender (`from_name`) & date extraction, DOM-free ReDoS-safe parsing
- **Cross-app merge**: WhatsApp `.txt` + Telegram `.json`/`.html` with cross-file YouTube/IG dedupe, accurate `sourceFile` & CSV `Source` column
- **Adversarial**: malicious `text_link` hrefs (`javascript:`, `data:`) rejected, malformed JSON clean error, prototype pollution JSON safe, XSS in `.html` rejected/escaped, 500 KB malformed HTML < 500ms, combined >5 files / >50 MB guard across mixed formats

## 📝 License
MIT — built for privacy-first link extraction.