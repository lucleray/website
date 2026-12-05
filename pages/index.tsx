import fs from 'fs'
import path from 'path'
import React from 'react'
import Head from 'next/head'
import type { GetStaticProps } from 'next'

import { Markdown } from '../components/markdown'
import { Scene } from '../components/scene'

// The text and the desk sit side by side, in the middle of the screen. When
// there is not enough room, the desk goes under the text.
const layout: React.CSSProperties = {
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  alignContent: 'center',
  gap: 'clamp(32px, 7vw, 120px)',
  boxSizing: 'border-box',
  // as tall as the screen, whether or not the bars of a phone's browser show
  minHeight: '100svh',
  maxWidth: 1400,
  margin: '0 auto',
  padding: 'clamp(32px, 7vw, 96px)',
}

const text: React.CSSProperties = {
  flex: '1 1 260px',
  maxWidth: '24em',
  // the size of the text can be changed in the settings
  fontSize: 'calc(clamp(16px, 1.5vw, 20px) * var(--ng-size, 1))',
  lineHeight: 1.6,
}

const desk: React.CSSProperties = {
  flex: '2.2 1 300px',
  height: 'min(70svh, 78vw)',
}

// The rest of the text comes under the screen, smaller and fainter: it is
// there for those who scroll, and for the agents that read the page.
const more: React.CSSProperties = {
  boxSizing: 'border-box',
  maxWidth: 1400,
  margin: '0 auto',
  padding: '0 clamp(32px, 7vw, 96px) clamp(32px, 7vw, 96px)',
  fontSize: 'calc(clamp(13px, 1.1vw, 15px) * var(--ng-size, 1))',
  lineHeight: 1.6,
  opacity: 0.6,
}

// who the site is about, for the agents and the search engines that read it
const person = {
  '@context': 'https://schema.org',
  '@type': 'Person',
  '@id': 'https://lucleray.com/#luc',
  name: 'Luc Leray',
  url: 'https://lucleray.com/',
  description: 'French software engineer working at Vercel.',
  jobTitle: 'Software engineer',
  worksFor: {
    '@type': 'Organization',
    name: 'Vercel',
    url: 'https://vercel.com',
  },
  knowsAbout: ['Vercel', 'Next.js', 'Websites'],
  nationality: { '@type': 'Country', name: 'France' },
  address: {
    '@type': 'PostalAddress',
    addressLocality: 'Paris',
    addressCountry: 'FR',
  },
  contactPoint: {
    '@type': 'ContactPoint',
    contactType: 'personal',
    url: 'https://lucleray.com/contact',
  },
  sameAs: [
    'https://x.com/lucleray',
    'https://github.com/lucleray',
    'https://www.linkedin.com/in/lucleray',
  ],
}

// the text of the page is in `public/index.md`
export const getStaticProps: GetStaticProps = async () => ({
  props: {
    source: fs.readFileSync(
      path.join(process.cwd(), 'public/index.md'),
      'utf8',
    ),
  },
})

export default function NgPage({ source }: { source: string }) {
  // what comes before the first subtitle is next to the desk
  const [intro, ...rest] = source.split(/\n(?=## )/)

  return (
    <Scene
      below={
        <div style={more}>
          <div style={{ maxWidth: '36em' }}>
            <Markdown source={rest.join('\n')} />
          </div>
        </div>
      }
    >
      <Head>
        <title>Luc Leray</title>
        <meta name="theme-color" content="#000000" />
        <link rel="canonical" href="https://lucleray.com/" />
        <link rel="alternate" type="text/markdown" href="/index.md" />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(person) }}
        />
      </Head>

      <div style={layout}>
        <div style={text}>
          <Markdown source={intro} />
        </div>

        {/* room for the desk, drawn by the world */}
        <div data-desk style={desk} />
      </div>
    </Scene>
  )
}
