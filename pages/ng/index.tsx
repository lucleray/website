import React from 'react'
import Head from 'next/head'
import Link from 'next/link'

import { Scene } from '../../components/ng/scene'

const text: React.CSSProperties = {
  maxWidth: '13em',
  margin: '0 0 0.6em 0',
  fontSize: 'clamp(30px, 5vw, 60px)',
  fontWeight: 700,
  lineHeight: 1.1,
  letterSpacing: '-0.05em',
}

const link: React.CSSProperties = { color: 'inherit' }

const hidden: React.CSSProperties = {
  position: 'absolute',
  width: 1,
  height: 1,
  overflow: 'hidden',
  clipPath: 'inset(50%)',
}

// Text made of letters that float over the page instead of being part of it.
function Floating({ children }: { children: string }) {
  return (
    <span
      style={{
        whiteSpace: 'nowrap',
        marginLeft: '0.08em',
        letterSpacing: '0.08em',
        color: 'rgb(242, 242, 242)',
      }}
    >
      <span style={hidden}>{children}</span>
      <span aria-hidden>
        {children.split('').map((char, i) =>
          char === ' ' ? (
            ' '
          ) : (
            <span key={i} data-letter>
              {char}
              <i style={{ display: 'inline-block' }} />
            </span>
          ),
        )}
      </span>
    </span>
  )
}

// Room in the page for an object of the world, see `objects` in lib/ng/world.ts
function Room({ object, height }: { object: string; height: string }) {
  return <div data-object={object} style={{ height, marginBottom: '1.5em' }} />
}

function Out({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a style={link} target="_blank" rel="noreferrer" href={href}>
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

      <h1 style={text}>
        Hi, my name is <Floating>Luc Leray</Floating>
      </h1>

      <p style={text}>
        I'm a french software engineer working at{' '}
        <Out href="https://vercel.com">▲Vercel</Out>.
      </p>

      <Room object="desk" height="min(70vh, 80vw, 560px)" />

      <p style={text}>
        I started building websites{' '}
        <Out href="http://lu.leray.free.fr/acceuil.html">15 years ago</Out> with
        XHTML, Notepad++ and EasyPHP.
      </p>

      <Room object="code" height="min(36vh, 44vw, 280px)" />

      <p style={text}>
        Previously, I cofounded <Out href="https://sequence.work">Sequence</Out>{' '}
        and worked at <Out href="https://supahands.com">Supahands</Out>,{' '}
        <Out href="https://worldline.com/">Worldline</Out> and{' '}
        <Out href="https://contentsquare.com">Content-Square</Out>.
      </p>

      <p style={text}>
        More:{' '}
        <Link style={link} href="/work">
          Work
        </Link>
        ,{' '}
        <Link style={link} href="/articles">
          Articles
        </Link>
        ,{' '}
        <Link style={link} href="/photos">
          Photos
        </Link>
        ,{' '}
        <Link style={link} href="/links">
          Links
        </Link>
        .
      </p>

      <p style={text}>
        Find me on <Out href="https://twitter.com/lucleray">Twitter</Out>.
      </p>
    </Scene>
  )
}
