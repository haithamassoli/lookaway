import { app } from 'electron'
import { readFileSync, writeFileSync } from 'fs'
import { join } from 'path'
import { DEFAULTS, clampSettings, type Settings } from '../shared/types'

let current: Settings | null = null

function settingsFile(): string {
  return join(app.getPath('userData'), 'settings.json')
}

export function getSettings(): Settings {
  if (current) return current
  try {
    const parsed = JSON.parse(readFileSync(settingsFile(), 'utf-8'))
    current = clampSettings({ ...DEFAULTS, ...parsed })
  } catch {
    current = { ...DEFAULTS }
  }
  return current
}

export function updateSettings(patch: Partial<Settings>): Settings {
  current = clampSettings({ ...getSettings(), ...patch })
  try {
    writeFileSync(settingsFile(), JSON.stringify(current, null, 2))
  } catch (err) {
    console.error('Failed to write settings:', err)
  }
  return current
}
