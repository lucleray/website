// What can be tried on the page from its settings panel (cmd+,). The choices
// are kept in the browser, for the next visit.

export const themes = {
  dark: {
    label: 'Dark',
    background: '#000000',
    text: '#999999',
    strong: '#f0f0f0',
  },
  light: {
    label: 'Light',
    background: '#ffffff',
    text: '#6b6b6b',
    strong: '#111111',
  },
}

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
  // whether the drawing of the desk is colored
  colors: boolean
  // whether the objects that have a photo are shown as photos
  photos: boolean
  // the size of the desk, next to the size it has by default
  desk: number
}

export const defaults: Settings = {
  font: 'inter',
  theme: 'dark',
  colors: false,
  photos: false,
  desk: 1,
}
export const deskSizes = { min: 0.5, max: 1.6 }

const KEY = 'ng-settings'

export function loadSettings(): Settings {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || '{}')
    return {
      font: saved.font in fonts ? saved.font : defaults.font,
      theme: saved.theme in themes ? saved.theme : defaults.theme,
      colors: saved.colors === true,
      photos: saved.photos === true,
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
