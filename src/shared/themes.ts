// Break-overlay themes. Pure data — shared by the settings picker and the overlay renderer.

export type ThemeId = 'aurora' | 'dawn' | 'ocean' | 'forest' | 'ember'

export interface Theme {
  id: ThemeId
  name: string
  /** Four gradient stops, dark → accent, dark enough to carry white text. */
  colors: [string, string, string, string]
}

export const THEMES: Theme[] = [
  { id: 'aurora', name: 'Aurora', colors: ['#0b1026', '#1e1b4b', '#4338ca', '#0e7490'] },
  { id: 'dawn', name: 'Dawn', colors: ['#1c1024', '#4a1d4e', '#83294f', '#b45309'] },
  { id: 'ocean', name: 'Ocean', colors: ['#041e2e', '#0c4a6e', '#0e7490', '#134e4a'] },
  { id: 'forest', name: 'Forest', colors: ['#04150d', '#14532d', '#166534', '#115e59'] },
  { id: 'ember', name: 'Ember', colors: ['#140d0b', '#431407', '#9a3412', '#701a2e'] }
]

export const DEFAULT_THEME: ThemeId = 'aurora'

export function isThemeId(v: unknown): v is ThemeId {
  return typeof v === 'string' && THEMES.some((t) => t.id === v)
}

export function themeById(id: string): Theme {
  return THEMES.find((t) => t.id === id) ?? THEMES[0]
}
