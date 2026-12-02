import { Html, Head, Main, NextScript } from 'next/document'

const darkModeCode = `(function() {

  function setDarkMode(v) {
    window.__darkMode = v
    localStorage.setItem('dark', v ? 'yes' : 'no');
    document.body.className = v ? 'dark' : 'light';
  }

  var q = window.matchMedia('(prefers-color-scheme: dark)');
  q.addListener(function(e) { setDarkMode(e.matches); });

  var darkLS
  try { darkLS = localStorage.getItem('dark'); }
  catch (err) { }
  setDarkMode(darkLS ? darkLS === 'yes' : q.matches);

  window.__toggleDarkMode = function() {
    setDarkMode(!window.__darkMode);
  }

})();`

export default function Document() {
  return (
    <Html lang="en">
      <Head>
        <link
          rel="preload"
          href="/assets/font/inter-var-latin.woff2"
          as="font"
          type="font/woff2"
          crossOrigin="anonymous"
        />
        {/* my coffee cup */}
        <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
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
          content="Software engineer with a passion for machine learning"
          key="description"
        />
      </Head>
      <body>
        <script
          dangerouslySetInnerHTML={{
            __html: darkModeCode,
          }}
        />
        <Main />
        <NextScript />
      </body>
    </Html>
  )
}
