import React from 'react'
import { track } from '@vercel/analytics'

// The text of the site is written in markdown, in the files of `public`,
// where agents read it as it is. This turns the little of markdown it uses
// into html: titles, paragraphs, lists and links.

const paragraph: React.CSSProperties = {
  margin: '0 0 1.2em 0',
  fontSize: 'inherit',
  fontWeight: 'inherit',
  lineHeight: 'inherit',
  letterSpacing: 0,
}

const list: React.CSSProperties = { ...paragraph, paddingLeft: '1.2em' }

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

// a line of text, and its links: the ones to another site open next to it
function line(text: string) {
  return text.split(/(\[[^\]]+\]\([^)]+\))/).map((part, index) => {
    const link = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/)
    if (!link) return part
    const [, label, href] = link
    return href.startsWith('/') ? (
      <a key={index} href={href} style={{ color: 'inherit' }}>
        {label}
      </a>
    ) : (
      <Out key={index} href={href}>
        {label}
      </Out>
    )
  })
}

export function Markdown({ source }: { source: string }) {
  const blocks = source.trim().split(/\n{2,}/)
  return (
    <>
      {blocks.map((block, index) => {
        // the last one leaves no room under it
        const last = index === blocks.length - 1 ? { marginBottom: 0 } : {}
        if (block.startsWith('# ')) {
          return (
            <h1 key={index} style={{ ...paragraph, ...last }}>
              {line(block.slice(2))}
            </h1>
          )
        }
        if (block.startsWith('## ')) {
          // a subtitle is a paragraph like the others, further from the last
          const first = index === 0 ? {} : { marginTop: '2.4em' }
          return (
            <h2 key={index} style={{ ...paragraph, ...first, ...last }}>
              {line(block.slice(3))}
            </h2>
          )
        }
        if (block.startsWith('- ')) {
          return (
            <ul key={index} style={{ ...list, ...last }}>
              {block.split('\n').map((item, index) => (
                <li key={index}>{line(item.slice(2))}</li>
              ))}
            </ul>
          )
        }
        return (
          <p key={index} style={{ ...paragraph, ...last }}>
            {line(block)}
          </p>
        )
      })}
    </>
  )
}
