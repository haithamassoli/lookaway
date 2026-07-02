import { app, globalShortcut, powerMonitor, powerSaveBlocker, screen } from 'electron'
import { electronApp, optimizer } from '@electron-toolkit/utils'
import { createScheduler } from './scheduler'
import * as windows from './windows'
import * as tray from './tray'
import { lockScreen, registerIpc } from './ipc'
import { getSettings } from './store'

app.whenReady().then(() => {
  electronApp.setAppUserModelId('com.goldentik.eyerest')

  app.on('browser-window-created', (_, w) => optimizer.watchWindowShortcuts(w))

  // Menu-bar / tray-only app: keep it out of the dock on macOS.
  if (process.platform === 'darwin') app.dock?.hide()

  // Rest/long side-effects around the overlay: keep the display awake, and let
  // double-Esc (within 600 ms, non-strict only) skip the break. endBreak is the
  // scheduler's single exit for every break, so neither can leak.
  let blockerId: number | null = null
  let escArmed: ReturnType<typeof setTimeout> | null = null

  const scheduler = createScheduler({
    getSettings,
    showBreak: (p) => {
      windows.showBreakOverlays(p)
      if (p.mode !== 'rest' && p.mode !== 'long') return
      if (blockerId === null) blockerId = powerSaveBlocker.start('prevent-display-sleep')
      if (!p.strict) {
        globalShortcut.register('Escape', () => {
          if (escArmed) scheduler.onBreakAction('skip')
          else escArmed = setTimeout(() => (escArmed = null), 600)
        })
      }
      if (p.mode === 'long' && getSettings().autoLockOnLong) lockScreen()
    },
    endBreak: () => {
      if (blockerId !== null) powerSaveBlocker.stop(blockerId)
      blockerId = null
      if (escArmed) clearTimeout(escArmed)
      escArmed = null
      globalShortcut.unregister('Escape')
      windows.hideBreakOverlays()
    },
    tickBreak: (s) => windows.tickBreakOverlays(s),
    showPreBreak: (p) => windows.showPreBreakOverlays(p),
    tickPreBreak: (s) => windows.tickPreBreakOverlays(s),
    hidePreBreak: () => windows.hidePreBreakOverlays(),
    setTrayLabel: (l) => tray.setTrayLabel(l),
    setTrayInfo: (l) => tray.setTrayInfo(l),
    onPauseChange: (p) => tray.setTrayPaused(p),
    getIdleSeconds: () => powerMonitor.getSystemIdleTime(),
    canLock: process.platform === 'darwin'
  })

  // Only these four are unregistered, so a live double-Esc registration survives
  // a settings change mid-break.
  const applyShortcuts = (): void => {
    for (const key of ['B', 'L', 'P', 'S']) globalShortcut.unregister(`Control+Alt+Command+${key}`)
    if (!getSettings().shortcutsEnabled) return
    globalShortcut.register('Control+Alt+Command+B', () => scheduler.startBreakNow('rest'))
    globalShortcut.register('Control+Alt+Command+L', () => scheduler.startBreakNow('long'))
    globalShortcut.register('Control+Alt+Command+P', () =>
      scheduler.isPaused() ? scheduler.resume() : scheduler.pauseUntilResumed()
    )
    globalShortcut.register('Control+Alt+Command+S', () => scheduler.onBreakAction('skip'))
  }

  tray.createTray({
    openSettings: () => windows.createSettingsWindow(),
    takeBreak: (mode) => scheduler.startBreakNow(mode),
    skipNext: () => scheduler.onBreakAction('skip'),
    postpone: (ms) => scheduler.onBreakAction('postpone', ms),
    pause: (ms) => scheduler.pauseFor(ms),
    pauseUntilResumed: () => scheduler.pauseUntilResumed(),
    resume: () => scheduler.resume(),
    quit: () => app.quit()
  })

  registerIpc(scheduler, applyShortcuts)
  applyShortcuts()

  // Reconcile login-item state with persisted settings at startup.
  // Only effective in a signed/packaged build; skip in dev to avoid a native "Operation not permitted" log.
  if (app.isPackaged) app.setLoginItemSettings({ openAtLogin: getSettings().launchAtLogin })

  scheduler.start()

  screen.on('display-added', () => windows.refreshOverlays())
  screen.on('display-removed', () => windows.refreshOverlays())
  screen.on('display-metrics-changed', () => windows.refreshOverlays())

  // Restart the timers fresh after unlock/wake instead of firing a pile-up.
  powerMonitor.on('unlock-screen', () => scheduler.reschedule())
  powerMonitor.on('resume', () => scheduler.reschedule())

  app.on('activate', () => windows.createSettingsWindow())
})

app.on('will-quit', () => globalShortcut.unregisterAll())

// Tray app: do NOT quit when all windows are closed (on any platform).
app.on('window-all-closed', () => {
  /* intentionally empty — the app lives in the tray/menu bar */
})
