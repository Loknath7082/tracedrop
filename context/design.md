# TraceDrop — Design System (Human-Locked)

> This file is **Human-Locked (Read-Only)**. Do not edit autonomously. See `AGENTS.md` for the permission rule.

## 60-30-10 Ergonomic Craft System

### Light (Warm Pearl)

| Token | Value | Use |
|---|---|---|
| Canvas | `#F6F5F1` | Page background |
| Card Surface | `#FFFFFF` | Cards, dropzone |
| Subtle | `#F0EFE9` | Subtle fills / hover |
| Crisp Border | `#DDD9D0` | Default 1px borders |
| Strong Border | `#C5C0B5` | Emphasized borders |
| Physical Bottom Bevel | `#D8D4CA` | `box-shadow: 0 2px 0 0` bevel |
| Primary Ink | `#18181B` | Headings, primary controls |
| URL Charcoal | `#1F2623` | Link text |
| Secondary Text | `#52525B` | Secondary text (never lighter) |
| Muted | `#64646E` | Quiet metadata |

### Dark (Soft Charcoal — replaces harsh pitch black)

| Token | Value | Use |
|---|---|---|
| Canvas | `#121316` | Page background |
| Elevated Card | `#1B1D22` | Cards, dropzone |
| Subtle | `#23262E` | Subtle fills / hover |
| Crisp Border | `#2A2D35` | Default 1px borders |
| Strong Border | `#3A3E4A` | Emphasized borders |
| Physical Bottom Bevel | `#0A0B0E` | `box-shadow: 0 2px 0 0` bevel |
| Primary Text | `#F4F4F5` | Headings, primary controls |
| URL Ink | `#E4E4E7` | Link text |
| Secondary Text | `#A1A1AA` | Secondary text (no readable metadata dimmer) |
| Muted | `#71717A` | Quiet metadata |

### Primary Controls

`Choose File`, `Extract Links`, `Copy {N} Links`, and the active category pill: **solid matte ink** (`#18181B` Light / `#F4F4F5` Dark). **Zero colored buttons.**

### Accent

**Burnt Amber** (`#B45309` Light / `#F59E0B` Dark) — strictly restricted to:

1. Header brand dot.
2. `Trackers Cleaned` stat number.
3. Inline `N tracker(s) cleaned` text in link rows.
4. Drag-hover border on dropzone.
5. Input focus rings and URL hover color.

## Typography

- `Inter` for UI text.
- `JetBrains Mono` (with `tabular-nums`) for URLs, stat numbers, pill counts, and limit labels.

## Surfaces & Depth

- Crisp `1px` borders + subtle **physical bottom bevel** (`box-shadow: 0 2px 0 0 var(--bevel)`).
- **Zero blurry drop shadows.**
- **Subtle craft border radii** (M4.6):
  - `rounded-xl` (12px): Dropzone card, Export Guide card, LinkList container.
  - `rounded-lg` (8px): Stat cards, Buttons (primary/secondary/icon), Inputs (textarea, search), Segmented tabs.
  - `rounded-full`: Category pills (All + category filters).
- **Subtle bevel for tappable pills** (M4.7): `bevel-sm` (`box-shadow: 0 1px 0 0 var(--bevel)`) on category pills for tactile affordance.

## Layout States

### Before Drop

- Compact SEO H1 + tagline.
- The Dropzone card is the hero centerpiece.
- Zero decorative hero images.
- Collapsible export guide (Android & iPhone WhatsApp "Without Media" + Telegram Desktop JSON/HTML (M5)).
- **High-contrast input tabs** (M4.7): `Upload File` (Upload icon) / `Paste Messages` (ClipboardPaste icon) in a segmented control with strong border + elevated active surface + primary ink text (active) vs readable secondary ink (inactive). Accepts `.txt` / `.zip` / `.json` / `.html` (M5).
- **Plain English Hero H1** (M4.8, updated M5): `Get all links from your WhatsApp & Telegram chats.`
- **Plain English Subtitle** (M4.8): `Removes duplicate links and tracking junk — 100% offline on your device.`
- **Dropzone** (M4.8, updated M5): Clearly visible dashed border (`border-2 border-dashed`) shifting to Burnt Amber on drag/hover, with a soft tinted circle behind the upload icon. Main text: `Drop your chat export file here`. Subtext: `WhatsApp (.txt, .zip) or Telegram (.json, .html) · Never leaves your device`. Footer: `Up to 5 files (50 MB max) · Free & Private`.
- **Demo trigger** (M4.8): Clean subtle secondary pill button below Dropzone: `Try with a sample chat →` (zero sparkles icon).

### After Drop

- Source meta + export actions (CSV / Bookmarks `.html` / Markdown `.md` (M4.9) / Copy `{N} Links`). When >1 chat merged: title shows merged count + muted filenames list; single file shows filename.
- **Auto-hiding Sender Filter** (M4.9): clean tactile `<select>` dropdown (`All Senders` + sorted sender options, `INPUT_BASE` styling) rendered only when ≥ 2 unique senders; hidden entirely for 1-sender self-chats. Filters visible links, `Copy {N} Links`, and all exports.
- **Auto-Hiding Date-Range Filter** (M8): compact `INPUT_BASE` `<select>` (`All Time`, `Last 7 Days`, `Last 30 Days`, `Last 6 Months`, `This Year`) rendered only when ≥ 1 link has a valid `timestampMs`; non-`All Time` ranges hide undated links. Wraps cleanly without horizontal overflow at `360px`.
- **Auto-Hiding Tag Filter** (M9): compact `INPUT_BASE` `<select>` (`All Tags` + `#tag (count)` options) rendered only when ≥ 1 visible link has tags; filters visible links, `Copy {N} Links`, and all exports. If the last link with the active tag is hidden, the filter silently falls back to `All Tags` (no ghost filter). Wraps cleanly without horizontal overflow at `360px`.
- **Quick Hide + Undo** (M8): each row gets a quiet `w-8 h-8` ghost/secondary `X` icon button (`aria-label="Hide link from export"`, `title="Hide from export"`) next to `Open`; hidden links leave the visible list, category counts, `Copy {N} Links`, and all exports. The matte toast shows a text **Undo** action, and a quiet `{N} hidden · Restore all` text control sits above the list. Hidden state resets when a new result loads.
- **`Add Chat` button hidden on Sample Chat** (M4.9): when viewing the built-in sample, the Add Chat button is not rendered so users cannot merge real data into demo data. Label uses `<Plus />` icon + `Add Chat` (no literal `+`).
- **Subtitle** (M4.8): `Cleaned on your device · Nothing uploaded`
- **Add Another Chat** button (tactile secondary style: matte border, hover fill, zero color) to merge additional `.txt`/`.zip`/`.json`/`.html` files (M5). Label: `Add Chat` (Plus icon).
- 4 stat cards with **plain English labels** (M4.8): `Links Found`, `Duplicates Removed`, `Trackers Cleaned`, `Messages Ignored`. Compact on mobile (`p-3`, slightly tighter number size) so links appear higher above the fold.
- Search input + `Include Duplicates` toggle + **Newest / Oldest sort toggle** (M4.7): single-line segmented control with `whitespace-nowrap`, concise labels, high-contrast active/inactive states — `Newest` reverses WhatsApp's chronological order (recent first), `Oldest` preserves export order. All exports respect active sort + filter.
- **Tappable, uncluttered category pills** (M4.7): card surface + crisp 1px border + subtle bottom bevel (`bevel-sm`) + hover border darkening; active = solid matte ink. Increased spacing (`gap-2.5`, `px-3.5 py-1.5`). Mobile (< 640px): horizontal scroll (`flex-nowrap overflow-x-auto pb-1`), single row. Desktop: wraps cleanly (`sm:flex-wrap`).
- **2-second scannable link rows** (M4.8):
  - **Row Top Line**: Bold readable domain (e.g. `instagram.com`, `dev.to`) + quiet muted inline metadata (`Instagram · Maya · 01/12/2026`), and if `trackingRemoved > 0`, show `1 tracker cleaned` (mobile, `< 640px`) / `1 tracker removed` (desktop, `sm:`) in subtle Burnt Amber text (NO boxy row pills).
  - **Offline 16px platform glyphs** (M4.10): `PlatformIcon` renders a 16x16 (`w-4 h-4 shrink-0`, `aria-hidden`) inline SVG / lucide glyph left of the bold domain (`inline-flex items-center gap-2`) — 100% offline, zero external favicon URLs, no background box; category pills stay color-free.
  - **Row Second Line**: Clean URL using `truncate` on single-line or clean URL wrapping (`overflow-wrap: anywhere` ONLY as fallback, never breaking short words awkwardly like `secon-d-post`), plus the message note cleanly below if present.
  - **Right Actions**: Clear labeled `Copy` (switches to `Copied!` for 1.5s per row) and `Open` buttons on desktop (`sm:inline`), compact icon buttons on `< 640px` mobile, plus the quiet `×` Quick Hide icon button. Keep `target="_blank" rel="noopener noreferrer nofollow"`.
  - **Tracker Popover** (M9): Click the tracker badge to expand an inline popover listing removed tracker names. The popover uses `max-w-[calc(100vw-3rem)] whitespace-normal break-words` to prevent horizontal overflow on 360px mobile — it wraps instead of scrolling the page.
- `Load More` (50 per page).

## Navigation & Affordance (M4.7 + M4.8)

- **Grounded Navbar** (M4.8): Full-width header with subtle bottom border and `max-w-4xl` inner container. Always keep `TraceDrop` brand mark (clickable to return Home) + clear readable badge `100% Private · Offline` on BOTH Home and Results views. On Results view, keep crisp `← Back` button on the right next to the Light/Dark toggle.
- **Unmistakable Back Navigation** (M4.7): When on After Drop (including Demo), Header shows crystal-clear `← Back` button (ArrowLeft icon + "Back") returning to Before Drop. TraceDrop logo in Header becomes clickable button (`cursor-pointer`) when results are open — same back action.
- **High-Contrast Tabs** (M4.7): Active segmented tab = elevated card surface + strong border + primary ink; Inactive = readable secondary ink with hover elevation.
- **High-Contrast Sort Toggle** (M4.7): Same visual language as tabs — no wrapping, concise labels, clear active/inactive distinction in both themes.
- **Tappable Category Pills** (M4.7): Real button affordance via card surface + border + subtle bevel + hover darkening; horizontal scroll on mobile prevents cramped multi-row walls.

## Anti-Clutter & Responsiveness Guardrails

- No colored per-row tracker badges — show `N tracker(s) cleaned` / `duplicate` as quiet muted inline metadata (Burnt Amber only for tracker count).
- When >1 chat merged: `sourceFile` shown as quiet muted inline metadata (same line, no badges/pills).
- Full desktop, keyboard/touchpad, and mobile (`360px`) parity.
- Zero hover-only actions.
- Zero horizontal scroll.