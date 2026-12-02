import {
  EB_Garamond,
  Fraunces,
  Instrument_Serif,
  Newsreader,
  Source_Serif_4,
} from 'next/font/google'

import type { FontName } from '../../lib/ng/settings'

// The serif fonts to try. They are served by the site, and a browser only
// downloads the one it shows. Fraunces, the default one, is there from the
// start. Their options have to be written out in full.
const newsreader = Newsreader({
  subsets: ['latin'],
  display: 'swap',
  preload: false,
  variable: '--ng-newsreader',
})
const fraunces = Fraunces({
  subsets: ['latin'],
  display: 'swap',
  variable: '--ng-fraunces',
})
const sourceSerif = Source_Serif_4({
  subsets: ['latin'],
  display: 'swap',
  preload: false,
  variable: '--ng-source-serif',
})
const garamond = EB_Garamond({
  subsets: ['latin'],
  display: 'swap',
  preload: false,
  variable: '--ng-garamond',
})
const instrument = Instrument_Serif({
  subsets: ['latin'],
  display: 'swap',
  preload: false,
  weight: '400',
  variable: '--ng-instrument',
})

// the classes that make the fonts available below an element
export const fontVariables = [
  newsreader,
  fraunces,
  sourceSerif,
  garamond,
  instrument,
]
  .map((font) => font.variable)
  .join(' ')

export const fontFamilies: Record<FontName, string> = {
  inter: 'Inter, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif',
  newsreader: 'var(--ng-newsreader), Georgia, serif',
  fraunces: 'var(--ng-fraunces), Georgia, serif',
  'source-serif': 'var(--ng-source-serif), Georgia, serif',
  garamond: 'var(--ng-garamond), Georgia, serif',
  instrument: 'var(--ng-instrument), Georgia, serif',
}
