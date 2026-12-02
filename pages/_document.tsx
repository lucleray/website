import { Html, Head, Main, NextScript } from 'next/document'

export default function Document() {
  return (
    <Html lang="en">
      <Head>
        {/* my coffee cup */}
        <link
          rel="icon"
          href="/favicon-64.png"
          type="image/png"
          sizes="64x64"
        />
        <link
          rel="icon"
          href="/favicon-32.png"
          type="image/png"
          sizes="32x32"
        />
        <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1.0"
          key="viewport"
        />
        <meta
          name="description"
          content="French software engineer working at Vercel."
          key="description"
        />

        {/* how a link to the site looks when it is shared */}
        <meta property="og:title" content="Luc Leray" />
        <meta
          property="og:description"
          content="French software engineer working at Vercel."
        />
        <meta property="og:image" content="https://lucleray.com/og.jpg" />
        <meta property="og:image:width" content="1200" />
        <meta property="og:image:height" content="630" />
        <meta
          property="og:image:alt"
          content="A 3D model of my desk, on its carpet"
        />
        <meta property="og:type" content="website" />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:creator" content="@lucleray" />
      </Head>
      <body>
        <Main />
        <NextScript />
      </body>
    </Html>
  )
}
