import type { NextConfig } from 'next'

// Agents ask for markdown rather than html, with an `Accept: text/markdown`
// header. The text of each page is a markdown file of `public`, which is
// served in place of the page then, unless html is asked for before it.
const markdown = {
  type: 'header' as const,
  key: 'accept',
  value: '(?!.*text/html.*text/markdown).*text/markdown.*',
}

const config: NextConfig = {
  // a page imports its markdown file as text
  turbopack: { rules: { '*.md': { type: 'text' } } },

  rewrites: async () => ({
    beforeFiles: [
      { source: '/', has: [markdown], destination: '/index.md' },
      // `/about` is `about.md`, but a file such as `/llms.txt` stays itself
      { source: '/:page([^./]+)', has: [markdown], destination: '/:page.md' },
    ],
    afterFiles: [],
    // a page that does not exist says so in markdown too
    fallback: [
      { source: '/:path*', has: [markdown], destination: '/api/not-found' },
    ],
  }),

  // tells the caches on the way that a page has two forms
  headers: async () => [
    {
      source: '/((?!_next/|assets/).*)',
      headers: [{ key: 'Vary', value: 'Accept' }],
    },
  ],
}

export default config
