import React, { useEffect, useState } from 'react'
import Head from 'next/head'

import { defaults, loadSettings, themeOf } from '../lib/settings'
import { fontFamilies, fontVariables } from './fonts'
import { Markdown } from './markdown'

// as far from the edges of the screen as the text of the home page
const layout: React.CSSProperties = {
  boxSizing: 'border-box',
  minHeight: '100svh',
  maxWidth: 1400,
  margin: '0 auto',
  padding: 'clamp(32px, 7vw, 96px)',
}

const text: React.CSSProperties = {
  maxWidth: '32em',
  fontSize: 'calc(clamp(16px, 1.5vw, 20px) * var(--ng-size, 1))',
  lineHeight: 1.6,
}

// A page of text, such as the about page: `source` is its markdown, and
// `path` where it is on the site. It has the font and the colors of the home
// page, the ones chosen in its settings, but not its desk.
export function Page({ path, source }: { path: string; source: string }) {
  const [settings, setSettings] = useState(defaults)
  const theme = themeOf(settings)
  // the title of the page is its first line
  const title = source.match(/^# (.*)/)[1]

  useEffect(() => {
    setSettings(loadSettings())
  }, [])

  return (
    <div className={fontVariables}>
      <Head>
        <title>{`${title} - Luc Leray`}</title>
        <link rel="canonical" href={`https://lucleray.com${path}`} />
        <link rel="alternate" type="text/markdown" href={`${path}.md`} />
        <meta name="theme-color" content={theme.background} />
        <style>{`html, body { background: ${theme.background} !important; }`}</style>
      </Head>

      <main
        style={{
          color: theme.text,
          fontFamily: fontFamilies[settings.font],
          fontWeight: settings.weight,
          ['--ng-size' as string]: settings.size,
        }}
      >
        <div style={layout}>
          <div style={text}>
            <Markdown source={source} />
          </div>
        </div>
      </main>
    </div>
  )
}
