import type { NextApiRequest, NextApiResponse } from 'next'

// What an agent that asks for markdown gets for a page that does not exist:
// where to go from there, rather than the html of the 404 page.
const text = `# Page not found

There is no page at this address on lucleray.com (HTTP 404).

The pages of the site are:

- [Home](https://lucleray.com/)
- [About](https://lucleray.com/about)
- [Contact](https://lucleray.com/contact)
- [Privacy](https://lucleray.com/privacy)

They are listed in [llms.txt](https://lucleray.com/llms.txt) and in the [sitemap](https://lucleray.com/sitemap.xml) too.
`

export default function notFound(_req: NextApiRequest, res: NextApiResponse) {
  res.status(404)
  res.setHeader('Content-Type', 'text/markdown; charset=utf-8')
  res.setHeader('Vary', 'Accept')
  res.send(text)
}
