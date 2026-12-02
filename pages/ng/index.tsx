import React from 'react'
import Head from 'next/head'
import Link from 'next/link'

import { Scene } from '../../components/ng/scene'
import { grey } from '../../lib/ng/colors'
import { MARGIN, write } from '../../lib/ng/hand'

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

// A blank, like the ones of a paper form, with its answer written by hand:
// the page only draws the line, and the world writes on it.
function Blank({ children }: { children: string }) {
  const answer = children.toUpperCase()
  return (
    <>
      <span style={hidden}>{children}</span>
      <span
        aria-hidden
        data-write={answer}
        style={{
          display: 'block',
          marginTop: '0.3em',
          aspectRatio: `${write(answer).width + MARGIN * 2} / 1.3`,
          borderBottom: `0.05em solid ${grey}`,
        }}
      >
        <noscript>{answer}</noscript>
      </span>
    </>
  )
}

// Room in the page for drawings, side by side: each one is given by its name
// in lib/ng/drawings.ts and the share of the width it takes. With a `basis`,
// the smallest width of a share in pixels, they go on several rows if needed.
function Room(props: {
  height: string
  drawings: Record<string, number>
  basis?: number
}) {
  return (
    <div style={{ ...text, display: 'flex', flexWrap: 'wrap' }}>
      {Object.keys(props.drawings).map((name) => (
        <div
          key={name}
          data-object={name}
          style={{
            flex: `${props.drawings[name]} 1 ${props.basis || 0}px`,
            minWidth: 0,
            height: props.height,
          }}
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

      <h1 style={text}>
        Hi, my name is <Blank>Luc Leray</Blank>
      </h1>

      <p style={text}>
        I'm a french software engineer working at{' '}
        <Out href="https://vercel.com">▲Vercel</Out>.
      </p>

      <Room
        height="min(60vh, 90vw, 480px)"
        drawings={{ eiffel: 3, arc: 3, vercel: 1 }}
      />

      <p style={text}>
        I started building websites{' '}
        <Out href="http://lu.leray.free.fr/acceuil.html">15 years ago</Out> with
        XHTML, Notepad++ and EasyPHP.
      </p>

      <Room height="min(70vh, 80vw, 560px)" drawings={{ desk: 1 }} />

      <p style={text}>
        Previously, I cofounded <Out href="https://sequence.work">Sequence</Out>{' '}
        and worked at <Out href="https://supahands.com">Supahands</Out>,{' '}
        <Out href="https://worldline.com/">Worldline</Out> and{' '}
        <Out href="https://contentsquare.com">Content-Square</Out>.
      </p>

      <Room
        height="min(32vh, 46vw, 230px)"
        basis={150}
        drawings={{ plane: 1, computer: 1, card: 1, cursor: 1, floppy: 1 }}
      />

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
