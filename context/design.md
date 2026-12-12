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

## Layout States

### Before Drop

- Compact SEO H1 + tagline.
- The Dropzone card is the hero centerpiece.
- Zero decorative hero images.
- Collapsible export guide (Android & iPhone, "Without Media").
- **Quiet demo link** centered below Dropzone: `See how it works (Demo) →` (plain text, no icon, triggers built-in sample chat). Removed the boxed `Try Sample Chat` button with Sparkles icon from the dropzone to eliminate visual competition.

### After Drop

- Source meta + export actions (CSV / Bookmarks `.html` / Copy `{N} Links`). When >1 chat merged: title shows merged count + muted filenames list; single file shows filename.
- **Add Another Chat** button (tactile secondary style: matte border, hover fill, zero color) to merge additional `.txt`/`.zip` files.
- 4 stat cards.
- Search input + `Include Duplicates` toggle + **Newest First / Oldest First sort toggle** (segmented, default `Newest First` — reverses WhatsApp's chronological export order so recent links appear at top; `Oldest First` preserves export order). All exports (CSV, Bookmarks `.html`, Copy) respect the active sort + filter.
- Auto-hiding category pills with counts.
- Flat hairline link list. When >1 chat source merged: append `sourceFile` to quiet muted inline metadata line (NO colored pills/badges).
- `Load More` (50 per page).

## Anti-Clutter & Responsiveness Guardrails

- No colored per-row tracker badges — show `2 trackers stripped` / `duplicate` as quiet muted inline metadata.
- When >1 chat merged: `sourceFile` shown as quiet muted inline metadata (same line, no badges/pills).
- Full desktop, keyboard/touchpad, and mobile (`375px`) parity.
- Zero hover-only actions.
- Zero horizontal scroll.