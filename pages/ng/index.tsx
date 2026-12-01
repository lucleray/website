import React from 'react'
import Head from 'next/head'

import { Scene } from '../../components/ng/scene'
import { content } from '../../lib/ng/content'

const hidden: React.CSSProperties = {
  position: 'absolute',
  width: 1,
  height: 1,
  overflow: 'hidden',
  clipPath: 'inset(50%)',
  whiteSpace: 'nowrap',
}

export default function NgPage() {
  return (
    <>
      <Head>
        <title>Luc Leray</title>
        <meta name="theme-color" content="#000000" />
      </Head>

      {/* the same text as the 3D letters, for screen readers and crawlers */}
      <main style={hidden}>
        {content.map((spans, i) => {
          const Tag = i === 0 ? 'h1' : 'p'
          return (
            <Tag key={i}>
              {spans.map((span, j) =>
                span.href ? (
                  <a key={j} href={span.href}>
                    {span.text}
                  </a>
                ) : (
                  span.text
                ),
              )}
            </Tag>
          )
        })}
      </main>

      <Scene />
    </>
  )
}
