# AGENTS.md — TraceDrop Agent Contract

## Project

**TraceDrop** — WhatsApp Chat Link Extractor & URL Cleaner.

**Tagline:** "Drop a WhatsApp chat. Get clean, tracker-free links — 100% offline in your browser."

## Mandatory Reading Order (before every session / milestone)

Read these four files, in this exact order, before starting any work:

1. `context/spec.md`
2. `context/design.md`
3. `context/architecture.md`
4. `context/tasks.md`

## Strict Human-Locked Permission Rule

- `AGENTS.md`, `context/spec.md`, `context/design.md`, and `context/architecture.md` are **Human-Locked (Read-Only)**. NEVER edit them autonomously.
- If a blocker arises, or the spec/design/architecture needs a change: **STOP immediately**, report the issue with concrete options, and wait for explicit human approval before editing any of those files.
- You may ONLY edit `context/tasks.md` to:
  - check off completed milestones (`[x]`),
  - add a 1-line verification status (ONLY when all checks pass),
  - append new entries to the `## Decisions & Gotchas Log` section.

## Standing Engineering & Security Rules

- **Stack:** Vite + React + TypeScript (`strict: true`, zero `any`) + Tailwind CSS v4 + `lucide-react` + `jszip` + Vitest. Hosted as static files on Cloudflare Pages with `public/_headers`.
- **100% offline:** zero network requests, zero online title fetching, zero analytics, zero cookies.
- Heavy unzipping and chat parsing must run inside a **Web Worker**.
- Core logic (`parser`, `cleaner`, `categorizer`, `exporters`) must have **passing Vitest unit tests before any UI wiring**.

## Verification Commands (must ALL pass green before marking any code milestone done)

```
npx tsc --noEmit
npm run lint
npm run test
npm run build
```

## Anti-Drift Rule

After every milestone, verify the implementation matches the locked docs (`context/spec.md`, `context/design.md`, `context/architecture.md`) and sync `context/tasks.md` accordingly.
