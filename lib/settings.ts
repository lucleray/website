// What can be tried on the page from its settings panel (the c key). The choices
// are kept in the browser, for the next visit.

export interface Theme {
  label: string
  background: string
  text: string
  // the color of the drawings
  lines: string
}

export const themes: Record<string, Theme> = {
  dark: {
    label: 'Dark',
    background: '#000000',
    text: '#f2f2f2',
    lines: '#9a9a9a',
  },
  light: {
    label: 'Light',
    background: '#ffffff',
    text: '#111111',
    lines: '#6b6b6b',
  },
  'dark-red': {
    label: 'Dark red',
    background: '#191515',
    text: '#f2e5e3',
    lines: '#bababa',
  },
}

export const fonts = {
  inter: 'Inter',
  newsreader: 'Newsreader',
  fraunces: 'Fraunces',
  'source-serif': 'Source Serif',
  garamond: 'EB Garamond',
  instrument: 'Instrument Serif',
}

export type FontName = keyof typeof fonts

// the objects of the desk, and the ways each one can be shown
export const objects = {
  carpet: 'Carpet',
  table: 'Table',
  screen: 'Screen',
  laptop: 'Laptop',
  keyboard: 'Keyboard',
  mouse: 'Mouse',
  coffee: 'Coffee',
  detector: 'CO2 monitor',
  plant: 'Plant',
  lamp: 'Lamp',
}

export const styles = { drawn: 'Drawn', color: 'Color', photo: 'Photo' }

export type ObjectName = keyof typeof objects
export type Style = keyof typeof styles

export interface Settings {
  font: FontName
  // how bold the text is, from 200 (light) to 800 (very bold)
  weight: number
  // the size of the text, next to the size it has by default
  size: number
  // the name of one of the themes above, or of one of `custom`
  theme: string
  // the themes made in the settings panel, by name
  custom: Record<string, Theme>
  objects: Record<ObjectName, Style>
  // the objects that are not on the desk
  hidden: ObjectName[]
  // the size of the desk, next to the size it has by default
  desk: number
  // experiments: whether the lamp of the desk lights it, and how much
  // things weigh, from 0 (nothing) to 1 (like on Earth) and more
  lamp: boolean
  gravity: number
  // how fast things move, from slow motion to twice their usual speed
  speed: number
}

const everyObject = (style: Style) => {
  const all = {} as Record<ObjectName, Style>
  ;(Object.keys(objects) as ObjectName[]).forEach((name) => {
    all[name] = style
  })
  return all
}

export const defaults: Settings = {
  font: 'fraunces',
  weight: 300,
  size: 1.2,
  theme: 'dark-red',
  custom: {},
  objects: everyObject('photo'),
  hidden: [],
  desk: 1.5,
  lamp: true,
  gravity: 0,
  speed: 1,
}
export const deskSizes = { min: 0.5, max: 1.6 }
export const weights = { min: 200, max: 800 }
export const sizes = { min: 0.7, max: 2 }
export const gravities = { min: 0, max: 1.5 }
export const speeds = { min: 0.05, max: 2 }

const between = (value: unknown, range: { min: number; max: number }) =>
  typeof value === 'number'
    ? Math.min(Math.max(value, range.min), range.max)
    : null

export function themeOf(settings: Settings) {
  return (
    themes[settings.theme] ||
    settings.custom[settings.theme] ||
    themes[defaults.theme]
  )
}

export function setEveryObject(settings: Settings, style: Style): Settings {
  return { ...settings, objects: everyObject(style) }
}

// a new theme, which starts as a copy of the current one
export function addTheme(settings: Settings): Settings {
  let number = 1
  while (settings.custom[`custom-${number}`]) number++
  const theme = { ...themeOf(settings), label: `Custom ${number}` }
  return {
    ...settings,
    theme: `custom-${number}`,
    custom: { ...settings.custom, [`custom-${number}`]: theme },
  }
}

export function changeTheme(
  settings: Settings,
  change: Partial<Theme>,
): Settings {
  const theme = { ...settings.custom[settings.theme], ...change }
  return {
    ...settings,
    custom: { ...settings.custom, [settings.theme]: theme },
  }
}

export function removeTheme(settings: Settings): Settings {
  const custom = { ...settings.custom }
  delete custom[settings.theme]
  return { ...settings, theme: defaults.theme, custom }
}

const KEY = 'ng-settings-2'
const color = (value: unknown) =>
  typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value)

export function loadSettings(): Settings {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || '{}')

    const custom: Record<string, Theme> = {}
    Object.keys(saved.custom || {}).forEach((name) => {
      const theme = saved.custom[name]
      if (color(theme.background) && color(theme.text) && color(theme.lines)) {
        custom[name] = { ...theme, label: String(theme.label) }
      }
    })

    const shown = { ...defaults.objects }
    ;(Object.keys(objects) as ObjectName[]).forEach((name) => {
      const style = saved.objects && saved.objects[name]
      if (style in styles) shown[name] = style
    })

    return {
      font: saved.font in fonts ? saved.font : defaults.font,
      weight: between(saved.weight, weights) || defaults.weight,
      size: between(saved.size, sizes) || defaults.size,
      theme:
        themes[saved.theme] || custom[saved.theme]
          ? saved.theme
          : defaults.theme,
      custom,
      objects: shown,
      hidden: (Object.keys(objects) as ObjectName[]).filter(
        (name) => Array.isArray(saved.hidden) && saved.hidden.includes(name),
      ),
      desk: between(saved.desk, deskSizes) || defaults.desk,
      lamp: typeof saved.lamp === 'boolean' ? saved.lamp : defaults.lamp,
      gravity: between(saved.gravity, gravities) ?? defaults.gravity,
      speed: between(saved.speed, speeds) || defaults.speed,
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
