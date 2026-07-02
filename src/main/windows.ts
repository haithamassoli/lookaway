import { BrowserWindow, screen, shell } from 'electron'
import type { WebContents } from 'electron'
import { join } from 'path'
import { is } from '@electron-toolkit/utils'
import type { BreakShowPayload, PreBreakPayload } from '../shared/types'

let settingsWindow: BrowserWindow | null = null
let overlays: BrowserWindow[] = []

/** What's currently on screen, so refreshOverlays() can rebuild and replay it. */
let shownBreak: { payload: BreakShowPayload; secondsLeft: number } | null = null
let shownPill: PreBreakPayload | null = null

/** Delay between the "play your exit animation" event and win.hide(). */
const BREAK_HIDE_DELAY_MS = 600
const PREBREAK_HIDE_DELAY_MS = 400

/**
 * The single pending-hide timer for the two-step animated hide. Any new show
 * (pill or break) cancels it so pill -> break transitions never hide the
 * window mid-handoff.
 */
let pendingHide: ReturnType<typeof setTimeout> | null = null

const webPreferences = {
  preload: join(__dirname, '../preload/index.js'),
  contextIsolation: true,
  nodeIntegration: false,
  sandbox: false
}

function loadRenderer(win: BrowserWindow, entry: 'settings' | 'overlay'): void {
  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    win.loadURL(`${process.env['ELECTRON_RENDERER_URL']}/${entry}.html`)
  } else {
    win.loadFile(join(__dirname, `../renderer/${entry}.html`))
  }
}

/** Send a payload now if the page is ready, otherwise once it finishes loading. */
function sendWhenReady(win: BrowserWindow, channel: string, payload: unknown): void {
  if (win.webContents.isLoading()) {
    win.webContents.once('did-finish-load', () => {
      if (!win.isDestroyed()) win.webContents.send(channel, payload)
    })
  } else {
    win.webContents.send(channel, payload)
  }
}

export function createSettingsWindow(): void {
  if (settingsWindow && !settingsWindow.isDestroyed()) {
    settingsWindow.focus()
    return
  }

  settingsWindow = new BrowserWindow({
    width: 780,
    height: 540,
    resizable: false,
    title: 'EyeRest',
    backgroundColor: '#0D0F14',
    show: false,
    ...(process.platform === 'darwin'
      ? { titleBarStyle: 'hiddenInset' as const, trafficLightPosition: { x: 16, y: 18 } }
      : { autoHideMenuBar: true }),
    webPreferences
  })

  settingsWindow.on('ready-to-show', () => settingsWindow?.show())

  settingsWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url)
    return { action: 'deny' }
  })

  settingsWindow.on('closed', () => {
    settingsWindow = null
  })

  loadRenderer(settingsWindow, 'settings')
}

function createOverlays(): BrowserWindow[] {
  for (const win of overlays) {
    if (!win.isDestroyed()) win.destroy()
  }
  overlays = []

  for (const display of screen.getAllDisplays()) {
    const { x, y, width, height } = display.bounds
    const win = new BrowserWindow({
      x,
      y,
      width,
      height,
      frame: false,
      transparent: true,
      backgroundColor: '#00000000',
      hasShadow: false,
      resizable: false,
      skipTaskbar: true,
      fullscreenable: false,
      focusable: true,
      show: false,
      webPreferences: { ...webPreferences, backgroundThrottling: false }
    })

    win.setAlwaysOnTop(true, 'screen-saver')
    win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true })
    loadRenderer(win, 'overlay')
    overlays.push(win)
  }

  return overlays
}

function liveOverlays(): BrowserWindow[] {
  if (overlays.length === 0 || overlays.some((w) => w.isDestroyed())) {
    createOverlays()
  }
  return overlays.filter((w) => !w.isDestroyed())
}

function cancelPendingHide(): void {
  if (pendingHide) {
    clearTimeout(pendingHide)
    pendingHide = null
  }
}

function scheduleHide(delayMs: number): void {
  cancelPendingHide()
  pendingHide = setTimeout(() => {
    pendingHide = null
    for (const win of overlays) {
      if (!win.isDestroyed()) win.hide()
    }
  }, delayMs)
}

/**
 * Mouse-through overlays (blink flash, pre-break pill) forward clicks to what's
 * beneath and never steal focus; rest/long breaks capture input.
 */
function applyMousePolicy(win: BrowserWindow, through: boolean): void {
  if (through) {
    win.setIgnoreMouseEvents(true, { forward: true })
    win.setAlwaysOnTop(true, 'screen-saver')
    win.showInactive()
  } else {
    win.setIgnoreMouseEvents(false)
    win.setAlwaysOnTop(true, 'screen-saver')
    win.show()
  }
}

export function showBreakOverlays(payload: BreakShowPayload): void {
  cancelPendingHide()
  shownBreak = { payload, secondsLeft: payload.durationSec }
  shownPill = null
  for (const win of liveOverlays()) {
    applyMousePolicy(win, payload.mode === 'blink' || payload.mode === 'posture')
    sendWhenReady(win, 'break:show', payload)
  }
}

export function tickBreakOverlays(secondsLeft: number): void {
  if (shownBreak) shownBreak.secondsLeft = secondsLeft
  for (const win of overlays) {
    if (!win.isDestroyed()) win.webContents.send('break:tick', secondsLeft)
  }
}

/** Two-step hide: tell the renderer to animate out, hide the window afterwards. */
export function hideBreakOverlays(): void {
  shownBreak = null
  for (const win of overlays) {
    if (!win.isDestroyed()) win.webContents.send('break:hide')
  }
  scheduleHide(BREAK_HIDE_DELAY_MS)
}

export function showPreBreakOverlays(p: PreBreakPayload): void {
  cancelPendingHide()
  shownPill = { ...p }
  for (const win of liveOverlays()) {
    applyMousePolicy(win, true)
    sendWhenReady(win, 'prebreak:show', p)
  }
}

export function tickPreBreakOverlays(secondsLeft: number): void {
  if (shownPill) shownPill.inSec = secondsLeft
  for (const win of overlays) {
    if (!win.isDestroyed()) win.webContents.send('prebreak:tick', secondsLeft)
  }
}

export function hidePreBreakOverlays(): void {
  shownPill = null
  for (const win of overlays) {
    if (!win.isDestroyed()) win.webContents.send('prebreak:hide')
  }
  scheduleHide(PREBREAK_HIDE_DELAY_MS)
}

/**
 * The pill hovers: let the overlay capture the mouse (through=false) so its
 * buttons are clickable, or go back to click-through (through=true).
 */
export function setMouseThroughFor(sender: WebContents, through: boolean): void {
  const win = BrowserWindow.fromWebContents(sender)
  if (win && !win.isDestroyed()) win.setIgnoreMouseEvents(through, { forward: true })
}

/**
 * Displays changed: drop the overlays and, if a break or pill is on screen,
 * rebuild the windows per display and replay it with the remaining seconds
 * (the scheduler keeps counting either way). Otherwise the next show recreates
 * the windows lazily.
 */
export function refreshOverlays(): void {
  cancelPendingHide()
  for (const win of overlays) {
    if (!win.isDestroyed()) win.destroy()
  }
  overlays = []

  if (shownBreak) {
    const { payload, secondsLeft } = shownBreak
    // Replay silently: the start chime already played when the break began.
    showBreakOverlays({ ...payload, soundEnabled: false }) // recreates the windows, resets shownBreak
    shownBreak = { payload, secondsLeft }
    if (payload.mode !== 'blink' && payload.mode !== 'posture') {
      // Queued behind break:show, so the countdown resumes where it was.
      for (const win of overlays) sendWhenReady(win, 'break:tick', secondsLeft)
    }
  } else if (shownPill) {
    showPreBreakOverlays({ ...shownPill })
  }
}
