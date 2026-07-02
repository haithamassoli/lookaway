import { Tray, Menu, nativeImage } from 'electron'
import icon from '../../resources/icon.png?asset'

export interface TrayHandlers {
  openSettings: () => void
  takeBreak: (mode: 'rest' | 'long') => void
  skipNext: () => void
  postpone: (ms: number) => void
  pause: (ms: number) => void
  pauseUntilResumed: () => void
  resume: () => void
  quit: () => void
}

const MINUTE = 60 * 1000

let tray: Tray | null = null
let handlers: TrayHandlers
let paused = false
let info = ''

function buildMenu(): void {
  if (!tray) return
  tray.setContextMenu(
    Menu.buildFromTemplate([
      ...(info ? [{ label: info, enabled: false }] : []),
      { label: 'Take a break now', click: () => handlers.takeBreak('rest') },
      { label: 'Take a long break now', click: () => handlers.takeBreak('long') },
      { label: 'Skip next break', click: handlers.skipNext },
      {
        label: 'Postpone next break',
        submenu: [
          { label: '+1 min', click: () => handlers.postpone(MINUTE) },
          { label: '+5 min', click: () => handlers.postpone(5 * MINUTE) },
          { label: '+15 min', click: () => handlers.postpone(15 * MINUTE) }
        ]
      },
      { type: 'separator' },
      paused
        ? { label: 'Resume', click: handlers.resume }
        : {
            label: 'Pause',
            submenu: [
              { label: '15 minutes', click: () => handlers.pause(15 * MINUTE) },
              { label: '30 minutes', click: () => handlers.pause(30 * MINUTE) },
              { label: '1 hour', click: () => handlers.pause(60 * MINUTE) },
              { label: '2 hours', click: () => handlers.pause(120 * MINUTE) },
              { label: 'Until I resume', click: handlers.pauseUntilResumed }
            ]
          },
      { type: 'separator' },
      { label: 'Settings…', click: handlers.openSettings },
      { label: 'Quit EyeRest', click: handlers.quit }
    ])
  )
}

export function createTray(h: TrayHandlers): void {
  handlers = h
  const img = nativeImage.createFromPath(icon).resize({ width: 16, height: 16 })
  tray = new Tray(img)
  tray.setToolTip('EyeRest')
  buildMenu()
}

/** Live countdown (or 'Paused' / 'Off hours'): title on macOS, tooltip everywhere. */
export function setTrayLabel(label: string): void {
  if (!tray) return
  if (process.platform === 'darwin') tray.setTitle(label === '' ? '' : ' ' + label)
  tray.setToolTip('EyeRest — ' + (label || ''))
}

/** Coarse "Next: …" first menu item; rebuilding only on change keeps this cheap. */
export function setTrayInfo(label: string): void {
  if (info === label) return
  info = label
  buildMenu()
}

export function setTrayPaused(p: boolean): void {
  if (paused === p) return
  paused = p
  buildMenu()
}
