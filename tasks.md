# Tasks — LookAway clone

Implementation checklist, grouped by milestone. See `PRD.md` for requirements and
`~/.claude/plans/spicy-gliding-harbor.md` for the technical plan.

**Status (2026-06-18):** Lean MVP code-complete. Verified: `scheduler self-check`
passes, `npm run typecheck` clean (node + web), `npm run build` green (both renderer
entries), app boots cleanly via `npm run dev`, and the tick engine was proven to fire
+ end breaks on schedule at runtime. Not yet eyeballed: the actual overlay/settings
*visuals* and button clicks — run `npm run dev` and open **Settings** from the tray to see them.

---

## Milestone 1 — Scaffold & foundation
- [x] Scaffold electron-vite project (React + TypeScript) into the repo root
- [x] Install dependencies; add Tailwind v4 (`tailwindcss` + `@tailwindcss/vite`)
- [x] Configure `electron.vite.config.ts` with two renderer entries (`settings`, `overlay`)
- [x] Add Tailwind CSS entry (`@import "tailwindcss";`) imported by both renderers
- [x] Create `settings.html` + `overlay.html` and their `main.tsx` mount points
- [x] Remove template default `index.html` / `App.tsx`
- [x] App boots via `npm run dev` (tray app — open the window from the tray menu)

## Milestone 2 — Core: scheduler, tray & overlays
- [x] `Settings` type + `DEFAULTS` + `clampSettings()` (`src/shared/types.ts`)
- [x] `fs` JSON settings store: `getSettings()` / `updateSettings()` (`src/main/store.ts`)
- [x] Preload `contextBridge` API + types (`src/preload/index.ts`, `index.d.ts`)
- [x] Scheduler: single 1 Hz tick engine (blink / rest / heads-up / idle / pause / skip) (`src/main/scheduler.ts`)
- [x] Scheduler next-break math self-check (`src/main/scheduler.selfcheck.ts`) — passes
- [x] Window management: dev/prod loader, settings window, per-display overlays (`src/main/windows.ts`)
- [x] System tray with live countdown + menu (Pause / Skip / Settings / Quit) (`src/main/tray.ts`)
- [x] Overlay UI: blink pill + fullscreen rest with countdown, Skip, Postpone (`src/renderer/.../overlay`)
- [x] IPC handlers wiring store ↔ scheduler ↔ renderers (`src/main/ipc.ts`)
- [x] App lifecycle: wire everything on `whenReady` (`src/main/index.ts`)
- [x] Blink + rest overlays fire on schedule (timer firing proven at runtime; multi-display visuals to eyeball)

## Milestone 3 — Settings & persistence
- [x] Settings window UI (toggles, intervals, durations, message, launch-at-login) (`src/renderer/.../settings`)
- [x] Save → validate (clamp) → persist (JSON) → reschedule live
- [x] Launch-at-login via `app.setLoginItemSettings` (effective in a packaged build; skipped in dev)
- [x] Settings persisted to `userData/settings.json` (survives restart via `getSettings()` on load)

## Milestone 4 — Polish
- [x] Heads-up native notification ~30 s before a rest break
- [x] Idle auto-pause via `powerMonitor.getSystemIdleTime()`
- [x] Gradient background + clean styling for the rest overlay
- [x] Tray + app icons (using the scaffold's default icon — custom art deferred)
- [x] Rebuild overlays on display add/remove/metrics change

## Milestone 5 — Packaging (deferred — on request)
- [ ] `electron-builder.yml` targets confirmed: mac `.dmg`, win NSIS `.exe` (appId/productName/executableName set)
- [ ] `npm run build:mac` produces a `.dmg`
- [ ] `npm run build:win` produces an `.exe`

---

## Verification
- [x] `npx tsx src/main/scheduler.selfcheck.ts` prints `scheduler self-check OK`
- [x] `npm run typecheck` clean (node + web)
- [x] `npm run build` green; app boots cleanly via `npm run dev`; scheduler fires/ends breaks at runtime
- [ ] Live GUI walk-through (open Settings, set short intervals, watch a blink + a rest break on all
      displays, test Skip/Postpone/Pause, confirm settings persist across a restart) — *run it to confirm*
