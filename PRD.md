# PRD — LookAway clone (eye-care break reminder)

## 1. Overview
A cross-platform (macOS + Windows) desktop app that reminds people to **blink** and
to **rest their eyes**, modeled on the basic features of [lookaway.com](https://lookaway.com/).
It runs quietly in the menu bar / system tray, counts down to the next break, and
shows a gentle overlay when it's time. Local-only — no accounts, no backend, no
network. Settings live in a JSON file on disk.

## 2. Problem & motivation
Staring at screens for long stretches dries the eyes (we blink ~60% less at a
screen) and causes eye strain. The fix is well known — blink more, and follow the
**20-20-20 rule** (every 20 min, look ~20 ft away for 20 s) — but nobody remembers
to do it. The app makes the reminder automatic and hard to ignore, without being
annoying enough to uninstall.

## 3. Target users
Anyone on a computer for hours: developers, designers, writers, students, office
workers. Privacy-conscious users who don't want a cloud account for a timer.

## 4. Goals / success criteria
- A user installs the app, and within seconds sees a live countdown in the tray.
- Blink nudges and rest breaks fire on schedule, on every connected display.
- Breaks can be skipped or postponed; the app can be paused.
- The app does not nag while the user is away from the computer (idle detection).
- Settings persist across restarts.
- Runs on macOS and Windows from one codebase.

## 5. Scope

### In scope (v1 — Lean MVP)
1. **Blink reminder** — frequent, brief nudge to blink.
2. **Rest / eye break** — fullscreen 20-20-20 break on all displays.
3. **Heads-up notification** — native notification shortly before a rest break.
4. **Tray / menu bar** — countdown + control menu.
5. **Idle auto-pause** — pause/reset timers when the user is away.
6. **Settings window** — configure intervals, durations, message, launch-at-login.
7. **Persistence** — JSON settings file.

### Out of scope (deferred — not v1)
Chime sounds, custom break backgrounds (gradient/image), a long-break tier,
smart-pause via meeting/video/fullscreen detection, strict mode, AppleScript /
Shortcuts automations, mobile companion / sync, themes gallery, code-signing &
auto-update, analytics, any backend or account system.

## 6. Functional requirements

### 6.1 Blink reminder
- Small, centered "Blink 👁️" pill overlay, click-through (doesn't block work).
- Default: every **5 min**, visible **~6 s**. Both configurable; can be disabled.
- Skipped if a rest break is about to start.

### 6.2 Rest / eye break
- **Fullscreen** overlay on **every connected display**, covering menu bar/dock.
- Shows a motivational message (configurable) + a live **countdown**.
- Buttons: **Skip** (dismiss, schedule next) and **Postpone +5m**.
- Default: every **20 min**, lasts **20 s**. Interval/duration configurable.

### 6.3 Heads-up notification
- Native OS notification ~**30 s** before a rest break. Informational only.
- Known limitation: silently suppressed on unsigned macOS builds; the overlay
  itself is the authoritative signal.

### 6.4 Tray / menu bar
- Icon with a live countdown to the next rest break (macOS: text in menu bar;
  Windows: tooltip on hover — OS limitation).
- Menu: **Pause** (30 min / 1 h), **Skip next**, **Settings…**, **Quit**.

### 6.5 Idle auto-pause
- If the user is idle ≥ threshold (default **120 s**), push timers forward so a
  break doesn't fire the instant they return.

### 6.6 Settings window
- Toggle + interval + duration for blink and rest reminders.
- Idle threshold, custom rest message, **Launch at login**.
- Changes apply live and persist immediately.

### 6.7 Persistence
- `app.getPath('userData')/settings.json`. Missing/corrupt → defaults.
- Values clamped to sane ranges on load (no zero intervals).

## 7. Non-functional requirements
- **Platforms:** macOS + Windows from one Electron + React codebase.
- **Local-only:** no network calls, no telemetry, no backend.
- **Lightweight:** idle CPU near zero (single 1 Hz timer); minimal memory.
- **Resilient:** survives display hot-plug; corrupt settings fall back to defaults.
- **Secure:** `contextIsolation: true`, `nodeIntegration: false`, IPC via `contextBridge`.

## 8. Tech stack
- **Electron** + **electron-vite** (build/HMR) + **electron-builder** (packaging).
- **React + TypeScript**, **Tailwind CSS v4** (`@tailwindcss/vite`, CSS-first).
- Native Electron APIs only: `Tray`, `BrowserWindow`, `screen`, `powerMonitor`,
  `Notification`. No state-management lib, no router, no settings library
  (plain `fs` JSON).

## 9. Acceptance (how we know it's done)
- `npm run dev` launches; tray shows a ticking countdown.
- With short test intervals: blink pill appears briefly; rest overlay appears on
  all displays with a working countdown; Skip and Postpone behave; Pause stops
  breaks; going idle past the threshold resets the timers.
- Settings edits persist across a restart.
- `npm run typecheck` is clean; the scheduler self-check passes.
- (On request) `npm run build:mac` / `build:win` produce a `.dmg` / `.exe`.

## 10. Risks
- Unsigned macOS notifications don't show → don't rely on the heads-up.
- Multi-monitor fullscreen quirks → size overlays to `display.bounds`, avoid
  native fullscreen.
- Platform tray differences (no live text on Windows) → documented, tooltip used.
