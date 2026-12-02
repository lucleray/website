import React from 'react'
import Head from 'next/head'
import { track } from '@vercel/analytics'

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

const paragraph: React.CSSProperties = {
  margin: '0 0 1.2em 0',
  fontSize: 'inherit',
  fontWeight: 'inherit',
  lineHeight: 'inherit',
  letterSpacing: 0,
}

const desk: React.CSSProperties = {
  flex: '2.2 1 300px',
  height: 'min(70svh, 78vw)',
}

function Out({ href, children }: { href: string; children: React.ReactNode }) {
  // a middle click opens the link too, without a click
  const onClick = () => track('link_clicked', { link: new URL(href).hostname })
  return (
    <a
      style={{ color: 'inherit' }}
      target="_blank"
      rel="noreferrer"
      href={href}
      onClick={onClick}
      onAuxClick={onClick}
    >
      {children}
    </a>
  )
}

export default function NgPage() {
  return (
    <Scene>
      <Head>
        <title>Luc Leray</title>
        <meta name="theme-color" content="#000000" />
      </Head>

      <div style={layout}>
        <div style={text}>
          <h1 style={paragraph}>Hi, I'm Luc Leray</h1>

          <p style={paragraph}>
            I'm a french software engineer working at{' '}
            <Out href="https://vercel.com">▲Vercel</Out>.
          </p>

          <p style={paragraph}>
            I started building websites{' '}
            <Out href="http://lu.leray.free.fr/acceuil.html">20 years ago</Out>{' '}
            with XHTML, Notepad++ and EasyPHP.
          </p>

          <p style={paragraph}>
            Previously, I cofounded{' '}
            <Out href="https://sequencework.vercel.app/">Sequence</Out> and worked at{' '}
            <Out href="https://supahands.com">Supahands</Out>,{' '}
            <Out href="https://worldline.com/">Worldline</Out> and{' '}
            <Out href="https://contentsquare.com">Content-Square</Out>.
          </p>

          <p style={{ ...paragraph, marginBottom: 0 }}>
            Find me on <Out href="https://x.com/lucleray">X (Twitter)</Out>,{' '}
            <Out href="https://github.com/lucleray">GitHub</Out>, and{' '}
            <Out href="https://www.linkedin.com/in/lucleray">LinkedIn</Out>.
          </p>
        </div>

        {/* room for the desk, drawn by the world */}
        <div data-desk style={desk} />
      </div>
    </Scene>
  )
}
