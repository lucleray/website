import fs from 'fs'
import path from 'path'
import Head from 'next/head'
import type { GetStaticPaths, GetStaticProps } from 'next'

import { Markdown } from '../components/markdown'
import { Page } from '../components/page'

const folder = path.join(process.cwd(), 'public')

// Each markdown file of `public` is a page of text, next to the home page:
// `about.md` is the about page, at `/about`.
export const getStaticPaths: GetStaticPaths = async () => ({
  paths: fs
    .readdirSync(folder)
    .filter((file) => file.endsWith('.md') && file !== 'index.md')
    .map((file) => `/${file.slice(0, -3)}`),
  fallback: false,
})

export const getStaticProps: GetStaticProps = async ({ params }) => ({
  props: {
    page: params.page,
    source: fs.readFileSync(path.join(folder, `${params.page}.md`), 'utf8'),
  },
})

export default function TextPage({
  page,
  source,
}: {
  page: string
  source: string
}) {
  // the title of the page is its first line
  const title = source.match(/^# (.*)/)[1]

  return (
    <Page>
      <Head>
        <title>{`${title} - Luc Leray`}</title>
        <link rel="canonical" href={`https://lucleray.com/${page}`} />
        <link rel="alternate" type="text/markdown" href={`/${page}.md`} />
      </Head>

      <Markdown source={source} />
    </Page>
  )
}
