import { contextBridge, ipcRenderer } from 'electron'
import type {
  Settings,
  BreakShowPayload,
  BreakAction,
  BreakMode,
  PreBreakPayload
} from '../shared/types'

function subscribe<T>(channel: string, cb: (payload: T) => void): () => void {
  const handler = (_e: unknown, payload: T): void => cb(payload)
  ipcRenderer.on(channel, handler)
  return () => ipcRenderer.removeListener(channel, handler)
}

// The single IPC surface exposed to the renderer as `window.api`.
// Keep this in sync with the `Api` interface in index.d.ts.
const api = {
  getSettings: (): Promise<Settings> => ipcRenderer.invoke('settings:get'),
  setSettings: (patch: Partial<Settings>): Promise<Settings> =>
    ipcRenderer.invoke('settings:set', patch),
  getVersion: (): Promise<string> => ipcRenderer.invoke('app:version'),
  /** Start a break immediately (settings "Try it" buttons). */
  startBreak: (mode: BreakMode): void => ipcRenderer.send('break:start', mode),
  sendBreakAction: (action: BreakAction): void => ipcRenderer.send('break:action', action),
  /** Overlay only: pass mouse events through the window (true) or capture them (false). */
  setMouseThrough: (through: boolean): void => ipcRenderer.send('overlay:mouse', through),
  onBreakShow: (cb: (p: BreakShowPayload) => void): (() => void) =>
    subscribe<BreakShowPayload>('break:show', cb),
  onBreakTick: (cb: (secondsLeft: number) => void): (() => void) =>
    subscribe<number>('break:tick', cb),
  /** The break is ending: play the exit animation; the window hides ~600ms later. */
  onBreakHide: (cb: () => void): (() => void) => subscribe<unknown>('break:hide', () => cb()),
  onPreBreakShow: (cb: (p: PreBreakPayload) => void): (() => void) =>
    subscribe<PreBreakPayload>('prebreak:show', cb),
  onPreBreakTick: (cb: (secondsLeft: number) => void): (() => void) =>
    subscribe<number>('prebreak:tick', cb),
  /** The pill is going away: play the exit animation; the window hides ~400ms later. */
  onPreBreakHide: (cb: () => void): (() => void) => subscribe<unknown>('prebreak:hide', () => cb())
}

if (process.contextIsolated) {
  try {
    contextBridge.exposeInMainWorld('api', api)
  } catch (error) {
    console.error(error)
  }
} else {
  // @ts-ignore (defined in index.d.ts)
  window.api = api
}
