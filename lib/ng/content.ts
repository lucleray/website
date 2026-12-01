export interface Span {
  text: string
  href?: string
}

export const content: Span[][] = [
  [{ text: "Hi, I'm Luc" }],
  [
    { text: "I'm a french software engineer working at " },
    { text: '▲Vercel', href: 'https://vercel.com' },
    { text: '.' },
  ],
  [
    { text: 'I started building websites ' },
    { text: '15 years ago', href: 'http://lu.leray.free.fr/acceuil.html' },
    { text: ' with XHTML, Notepad++ and EasyPHP.' },
  ],
  [
    { text: 'Previously, I cofounded ' },
    { text: 'Sequence', href: 'https://sequence.work' },
    { text: ' and worked at ' },
    { text: 'Supahands', href: 'https://supahands.com' },
    { text: ', ' },
    { text: 'Worldline', href: 'https://worldline.com/' },
    { text: ' and ' },
    { text: 'Content-Square', href: 'https://contentsquare.com' },
    { text: '.' },
  ],
  [
    { text: 'More: ' },
    { text: 'Work', href: '/work' },
    { text: ', ' },
    { text: 'Articles', href: '/articles' },
    { text: ', ' },
    { text: 'Photos', href: '/photos' },
    { text: ', ' },
    { text: 'Links', href: '/links' },
    { text: '.' },
  ],
  [
    { text: 'Find me on ' },
    { text: 'Twitter', href: 'https://twitter.com/lucleray' },
    { text: '.' },
  ],
]
