import React from 'react'
import Head from 'next/head'
import Link from 'next/link'

import { Scene } from '../../components/ng/scene'
import { grey } from '../../lib/ng/colors'
import { write } from '../../lib/ng/hand'

const text: React.CSSProperties = {
  maxWidth: '13em',
  margin: '0 0 0.6em 0',
  fontSize: 'clamp(30px, 5vw, 60px)',
  fontWeight: 700,
  lineHeight: 1.1,
  letterSpacing: '-0.05em',
}

// how tall the handwriting is, next to the text
const WRITING = 1.3

const link: React.CSSProperties = { color: 'inherit' }

const hidden: React.CSSProperties = {
  position: 'absolute',
  width: 1,
  height: 1,
  overflow: 'hidden',
  clipPath: 'inset(50%)',
}

// A blank, like the ones of a paper form, with its answer written by hand:
// the page only draws the line, and the letters float over it.
function Blank({ children }: { children: string }) {
  const answer = children.toUpperCase()
  return (
    <span style={{ whiteSpace: 'nowrap' }}>
      <span style={hidden}>{children}</span>
      <span
        aria-hidden
        data-write={answer}
        style={{
          position: 'relative',
          display: 'inline-block',
          width: `${(write(answer).width + 0.4) * WRITING}em`,
          height: `${WRITING}em`,
          margin: '0.3em 0 0 0.15em',
          borderBottom: '0.05em solid',
          borderBottomColor: grey,
        }}
      >
        {/* shown until the world writes the answer itself */}
        <span
          style={{
            position: 'absolute',
            left: '0.2em',
            bottom: 0,
            lineHeight: 1,
          }}
        >
          {answer}
        </span>
      </span>
    </span>
  )
}

// Room in the page for drawings, side by side: each one is given by its name
// in lib/ng/drawings.ts and the share of the width it takes.
function Room({
  height,
  drawings,
}: {
  height: string
  drawings: Record<string, number>
}) {
  return (
    <div style={{ ...text, display: 'flex', height, margin: '0 0 0.6em 0' }}>
      {Object.keys(drawings).map((name) => (
        <div
          key={name}
          data-object={name}
          style={{ flex: drawings[name], minWidth: 0 }}
        />
      ))}
    </div>
  )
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

      <h1 style={{ ...text, maxWidth: 'none' }}>
        Hi, my name is <Blank>Luc Leray</Blank>
      </h1>

      <Room height="min(46vh, 80vw, 380px)" drawings={{ me: 1 }} />

      <p style={text}>
        I'm a french software engineer working at{' '}
        <Out href="https://vercel.com">▲Vercel</Out>.
      </p>

      <Room height="min(70vh, 80vw, 560px)" drawings={{ desk: 5, vercel: 1 }} />

      <p style={text}>
        I started building websites{' '}
        <Out href="http://lu.leray.free.fr/acceuil.html">15 years ago</Out> with
        XHTML, Notepad++ and EasyPHP.
      </p>

      <Room height="min(50vh, 70vw, 400px)" drawings={{ computer: 1 }} />

      <p style={text}>
        Previously, I cofounded <Out href="https://sequence.work">Sequence</Out>{' '}
        and worked at <Out href="https://supahands.com">Supahands</Out>,{' '}
        <Out href="https://worldline.com/">Worldline</Out> and{' '}
        <Out href="https://contentsquare.com">Content-Square</Out>.
      </p>

      <Room height="min(40vh, 60vw, 320px)" drawings={{ plane: 1 }} />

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
