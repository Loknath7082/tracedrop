# TraceDrop — Tasks & Milestones

## Milestones

- [x] **M0 — Repo Init & 5-File Spec Lock.** `git init` done; `.gitignore`, `AGENTS.md`, `context/spec.md`, `context/design.md`, `context/architecture.md`, `context/tasks.md` created and verified (zero references to any prior project name).
  - Verification status: PASS — all 6 files exist; content scan clean.
- [x] **M1 — Project Scaffold.** Vite + React + TS (`strict: true`) + Tailwind CSS v4 + `lucide-react` + `jszip` + Vitest + ESLint + `public/_headers`.
  - Verification status: PASS — `npx tsc --noEmit`, `npm run lint`, `npm run test` (1/1), `npm run build` all exit 0; `dist/_headers` emitted; fonts self-hosted as local woff2 (zero external requests).
- [x] **M2 — Core Engine + Web Worker + Golden Vitest Suite.** Parser, cleaner, dedupe, categorizer, CSV/Bookmarks exporters, Zip Bomb guard — all unit-tested green before UI wiring.
  - Verification status: PASS — `npx tsc --noEmit`, `npm run lint`, `npm run test` (79/79 across 7 files), `npm run build` all exit 0.
- [x] **M3 — 60-30-10 Craft UI.** `Before Drop` / `After Drop` states, Light/Dark theme, mobile 375px parity, Sample Chat, exports wired.
  - Verification status: PASS — all 4 commands green; 375px harness (before/after drop, light/dark, file+paste tabs) confirms zero horizontal overflow (`docScrollWidth === innerWidth`), sample chat parsed via Web Worker (stat cards 58/3/23/11, 10 category pills with counts, Load More pagination 50→116 links), zero external network requests (only same-origin static assets), CSP headers served.
- [x] **M3.5 — Merge Multiple Chat Files.** Cross-file dedupe, source attribution, combined Zip Bomb guard, Add Another Chat flow, CSV Source column.
  - Verification status: PASS — all 4 commands green; 93 tests pass (14 new merge tests); combined guard enforces ≤5 .txt sources / ≤50 MB across all merged files; cross-file canonical dedupe (YouTube ID, IG shortcode, normalized URL) with sourceFile per link; CSV Source column with formula-injection escaping for malicious filenames; Add Another Chat button merges incrementally via Web Worker.
- [x] **M4 — Final QA, Security Audit, Production Build & Cloudflare Pages Deployment Verification.** All 4 verification commands green; CSP headers verified live; zero network requests confirmed.
  - Verification status: PASS — all 4 commands green; 93 tests pass; security audit clean (0 forbidden patterns in src/, 0 external links without proper rel, dist/_headers CSP correct, 0 external font/CDN URLs in dist/); `wrangler.jsonc` created for dual Cloudflare Workers Static Assets + Pages compatibility; `README.md` created with full project docs.

## Decisions & Gotchas Log

> Append-only. Never edit or delete past entries. Log a 1–2 line reason/fix for package choices or non-trivial bug fixes.

- 2026-12-12 — Locked brand **TraceDrop** and the 60-30-10 luxury craft palette (Warm Pearl light / Deep Obsidian dark, Burnt Amber accent restricted to 2–3 tiny spots); all prior project naming is retired and must never appear in any file.
- 2026-12-12 — Chose `@fontsource-variable/inter` + `@fontsource-variable/jetbrains-mono` (self-hosted variable fonts bundled by Vite) instead of Google Fonts so the strict CSP (`default-src 'self'`, `connect-src 'none'`) allows zero external font requests — 100% offline guarantee holds.
- 2026-12-12 | Tracking-param denylist = si, fbclid, igsh, ref, gclid, gbraid, wbraid, yclid, msclkid, mc_cid, mc_eid + `utm_*` prefix; `v=` and `list=` explicitly preserved | Locked by spec.md (YouTube playlist links must survive dedupe) | Revisit only when human updates spec.md.
- 2026-12-12 | Zip Bomb guard checks BOTH declared metadata size and actual decompressed bytes (jszip types hide `_data.uncompressedSize`, read defensively) | spec.md requires both checks; lying zip metadata must still be caught | Revisit if jszip exposes typed uncompressedSize.
- 2026-12-12 | Worker scope typed via local structural interface instead of lib.webworker | TS 6 DOM lib no longer ships DedicatedWorkerGlobalScope; avoids DOM/WebWorker lib conflicts | Revisit if tsconfig lib set changes.
- 2026-12-12 | useChatParser hook guards stale responses without request IDs by serializing queue (latest wins) and `reset()` flipping a discard flag | Worker contract in architecture.md carries no request id; hook-side staleness guard avoids race when user rapidly clicks Try Sample / Parse Text / Paste | Revisit if worker contract is extended.
- 2026-12-12 | AfterDropView pagination uses a filter-keyed count instead of an effect-driven `setVisibleCount` | React Hooks v7 `set-state-in-effect` rule flags synchronous setState in effect; derived state via filterKey + paging object avoids the lint | Revisit if effect rules change.
- 2026-12-12 | Theme persistence uses `try/catch` around localStorage read/write (private mode / CSP-safe) | applyStoredTheme runs before React mounts to avoid dark-mode flash; CSP `default-src 'self'` blocks inline scripts | Revisit if storage policy changes.
- 2026-12-12 | Worker contract extended with PARSE_FILES (File[], sourceNames[]) for multi-file merge; PARSE_FILE/PARSE_TEXT kept for backward compat | Single combined Zip Bomb guard runs in worker across all sources; avoids partial guards per file | Revisit if worker needs streaming/chunked parsing.
- 2026-12-12 | parseMultipleChats runs single linear pass with shared `seen` Set for cross-file canonical dedupe | YouTube ID / IG shortcode / normalized URL dedupe works across file boundaries; sourceFile attributed per link without extra memory | Revisit if chat volume grows beyond linear scan feasibility.
- 2026-12-12 | CSV Source column formula-injection escapes filenames too (e.g., =cmd.txt → '=cmd.txt) | Security control #4 applies to all cells, including the new Source column | Revisit if CSV spec changes.
- 2026-12-12 | Add Another Chat uses same addFiles hook path; BeforeDropView input now `multiple` | UI stays minimal — no extra modals; merge is incremental via worker re-parse | Revisit if user wants per-source stats breakdown.
- 2026-12-12 | `wrangler.jsonc` at repo root for dual Cloudflare Workers Static Assets + Pages compatibility | Single config serves both deploy targets; `assets.directory: "./dist"` points to Vite output; `compatibility_date` locks runtime behavior | Revisit if Cloudflare deprecates Static Assets or changes compatibility dates.
