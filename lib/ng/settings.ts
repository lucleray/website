// What can be tried on the page from its settings bar (cmd+,). The choices
// are kept in the browser, for the next visit.

export interface Theme {
  label: string
  background: string
  text: string
  // the color of the links and of the desk
  ink: string
}

export const themes = {
  'mono-dark': {
    label: 'Mono dark',
    background: '#000000',
    text: '#999999',
    ink: '#999999',
  },
  'mono-light': {
    label: 'Mono light',
    background: '#ffffff',
    text: '#6b6b6b',
    ink: '#6b6b6b',
  },
  // paper and a blue ballpoint pen
  'color-light': {
    label: 'Color light',
    background: '#f4efe4',
    text: '#5e5547',
    ink: '#2059f6',
  },
  // a deep blue night under a warm desk lamp
  'color-dark': {
    label: 'Color dark',
    background: '#0f1a2e',
    text: '#9aa8bf',
    ink: '#f0b35a',
  },
} satisfies Record<string, Theme>

export type ThemeName = keyof typeof themes

export const fonts = {
  inter: 'Inter',
  newsreader: 'Newsreader',
  fraunces: 'Fraunces',
  'source-serif': 'Source Serif',
  garamond: 'EB Garamond',
  instrument: 'Instrument Serif',
}

export type FontName = keyof typeof fonts

export interface Settings {
  font: FontName
  theme: ThemeName
  // the size of the desk, next to the size it has by default
  desk: number
}

export const defaults: Settings = { font: 'inter', theme: 'mono-dark', desk: 1 }
export const deskSizes = { min: 0.5, max: 1.6 }

const KEY = 'ng-settings'

export function loadSettings(): Settings {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || '{}')
    return {
      font: saved.font in fonts ? saved.font : defaults.font,
      theme: saved.theme in themes ? saved.theme : defaults.theme,
      desk:
        typeof saved.desk === 'number'
          ? Math.min(Math.max(saved.desk, deskSizes.min), deskSizes.max)
          : defaults.desk,
    }
  } catch (err) {
    return defaults
  }
}

export function saveSettings(settings: Settings) {
  try {
    localStorage.setItem(KEY, JSON.stringify(settings))
  } catch (err) {}
}
