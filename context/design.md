# TraceDrop — Design System (Human-Locked)

> This file is **Human-Locked (Read-Only)**. Do not edit autonomously. See `AGENTS.md` for the permission rule.

## 60-30-10 Luxury Craft System

### Light (Warm Pearl)

| Token | Value | Use |
|---|---|---|
| Canvas | `#F6F5F2` | Page background |
| Card Surface | `#FFFFFF` | Cards, dropzone |
| Subtle | `#EEEDE8` | Subtle fills / hover |
| Hairline Border | `#E2E0D8` | Default 1px borders |
| Strong Border | `#C9C6BC` | Emphasized borders |
| Physical Bottom Bevel | `#DCDAD1` | `box-shadow: 0 2px 0 0` bevel |
| Primary Ink | `#0E1311` | Headings, primary controls |
| URL Charcoal | `#1F2623` | Link text |
| Secondary | `#555B57` | Secondary text |
| Muted | `#7C827E` | Quiet metadata |

### Dark (Deep Obsidian)

| Token | Value | Use |
|---|---|---|
| Canvas | `#0A0C0B` | Page background |
| Card Surface | `#141817` | Cards, dropzone |
| Subtle | `#1B201E` | Subtle fills / hover |
| Hairline Border | `#232927` | Default 1px borders |
| Strong Border | `#363F3C` | Emphasized borders |
| Physical Bottom Bevel | `#050606` | `box-shadow: 0 2px 0 0` bevel |
| Primary Ink | `#F5F7F6` | Headings, primary controls |
| URL Ink | `#E3E7E5` | Link text |
| Secondary | `#9AA39E` | Secondary text |
| Muted | `#6C7570` | Quiet metadata |

### Primary Controls

`Choose File`, `Extract Links`, `Copy {N} Links`, and the active category pill: **solid matte ink-black** (`#0E1311` Light / `#F5F7F6` Dark). **Zero colored buttons.**

### Accent

**Burnt Amber** (`#B45309` Light / `#D97706` Dark) — strictly restricted to 2–3 tiny spots:

1. Header logo dot.
2. `Tracking Removed` stat number.
3. Input focus ring and URL hover color.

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
- Collapsible export guide (Android & iPhone, "Without Media").
- **High-contrast input tabs** (M4.7): `Upload File` (Upload icon) / `Paste Messages` (ClipboardPaste icon) in a segmented control with strong border + elevated active surface + primary ink text (active) vs readable secondary ink (inactive). `.txt` / `.zip` only.
- **Refined Hero H1** (M4.7): `Clean links from any WhatsApp chat.` — balanced max-width so no orphan word hangs on line 2.
- **Refined Subtitle** (M4.7): `Strip trackers & merge duplicates — 100% offline in your browser.`
- **High-contrast Demo link** (M4.7): `See how it works (Demo) →` in primary ink (`font-medium underline underline-offset-4`) with Burnt Amber hover — clearly clickable in both Light and Dark modes.

### After Drop

- Source meta + export actions (CSV / Bookmarks `.html` / Copy `{N} Links`). When >1 chat merged: title shows merged count + muted filenames list; single file shows filename.
- **Add Another Chat** button (tactile secondary style: matte border, hover fill, zero color) to merge additional `.txt`/`.zip` files.
- 4 stat cards.
- Search input + `Include Duplicates` toggle + **Newest / Oldest sort toggle** (M4.7): single-line segmented control with `whitespace-nowrap`, concise labels, high-contrast active/inactive states — `Newest` reverses WhatsApp's chronological order (recent first), `Oldest` preserves export order. All exports respect active sort + filter.
- **Tappable, uncluttered category pills** (M4.7): card surface + crisp 1px border + subtle bottom bevel (`bevel-sm`) + hover border darkening; active = solid matte ink. Increased spacing (`gap-2.5`, `px-3.5 py-1.5`). Mobile (< 640px): horizontal scroll (`flex-nowrap overflow-x-auto pb-1`), single row. Desktop: wraps cleanly (`sm:flex-wrap`).
- Flat hairline link list. When >1 chat source merged: append `sourceFile` to quiet muted inline metadata line (NO colored pills/badges).
- `Load More` (50 per page).

## Anti-Clutter & Responsiveness Guardrails

- No colored per-row tracker badges — show `2 trackers stripped` / `duplicate` as quiet muted inline metadata.
- When >1 chat merged: `sourceFile` shown as quiet muted inline metadata (same line, no badges/pills).
- Full desktop, keyboard/touchpad, and mobile (`375px`) parity.
- Zero hover-only actions.
- Zero horizontal scroll.

## Navigation & Affordance (M4.7)

- **Unmistakable Back Navigation**: When on After Drop (including Demo), Header shows crystal-clear `← Back` button (ArrowLeft icon + "Back") returning to Before Drop. TraceDrop logo in Header becomes clickable button (`cursor-pointer`) when results are open — same back action.
- **High-Contrast Tabs**: Active segmented tab = elevated card surface + strong border + primary ink; Inactive = readable secondary ink with hover elevation.
- **High-Contrast Sort Toggle**: Same visual language as tabs — no wrapping, concise labels, clear active/inactive distinction in both themes.
- **Tappable Category Pills**: Real button affordance via card surface + border + subtle bevel + hover darkening; horizontal scroll on mobile prevents cramped multi-row walls.