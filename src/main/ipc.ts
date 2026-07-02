import { ipcMain, app } from 'electron'
import { execFile } from 'child_process'
import { existsSync } from 'fs'
import { getSettings, updateSettings } from './store'
import { setMouseThroughFor } from './windows'
import type { Scheduler } from './scheduler'
import type { Settings, BreakAction, BreakMode } from '../shared/types'

const MODES: readonly BreakMode[] = ['blink', 'posture', 'rest', 'long']
const ACTIONS: readonly BreakAction[] = ['skip', 'postpone', 'done', 'start-now', 'lock']

const CGSESSION = '/System/Library/CoreServices/Menu Extras/User.menu/Contents/Resources/CGSession'

/** Lock the screen (macOS only; a no-op elsewhere). Lives here, not in its own
 * module, purely to keep the file count down. Errors are swallowed. */
export function lockScreen(): void {
  if (process.platform !== 'darwin') return
  const swallow = (): void => {}
  if (existsSync(CGSESSION)) execFile(CGSESSION, ['-suspend'], swallow)
  else execFile('pmset', ['displaysleepnow'], swallow)
}

export function registerIpc(scheduler: Scheduler, onSettingsApplied: () => void): void {
  ipcMain.handle('settings:get', () => getSettings())

  ipcMain.handle('settings:set', (_e, patch: Partial<Settings>) => {
    const next = updateSettings(patch)
    if (app.isPackaged) app.setLoginItemSettings({ openAtLogin: next.launchAtLogin })
    scheduler.reschedule()
    onSettingsApplied()
    return next
  })

  ipcMain.handle('app:version', () => app.getVersion())

  ipcMain.on('break:action', (_e, action: BreakAction) => {
    if (!ACTIONS.includes(action)) return
    if (action === 'lock') lockScreen()
    else scheduler.onBreakAction(action)
  })

  ipcMain.on('break:start', (_e, mode: BreakMode) => {
    if (MODES.includes(mode)) scheduler.startBreakNow(mode)
  })

  ipcMain.on('overlay:mouse', (e, through: boolean) => setMouseThroughFor(e.sender, !!through))
}
