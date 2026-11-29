import { Html, Head, Main, NextScript } from 'next/document'
import { THEME_BOOT_SCRIPT } from '@/lib/theme/themes'

export default function Document() {
  return (
    <Html lang="en">
      <Head>
        {/* Applies a stored theme before first paint, so it doesn't flash the default. */}
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }}/>
        {/* Site icons, cropped from /img/chris-social-avatar.png. */}
        <link rel="icon" href="/favicon.ico" sizes="any"/>
        <link rel="icon" type="image/png" sizes="32x32" href="/icon-32.png"/>
        <link rel="icon" type="image/png" sizes="192x192" href="/icon-192.png"/>
        <link rel="apple-touch-icon" href="/apple-touch-icon.png"/>
      </Head>
      <body>
        <Main />
        <NextScript />
      </body>
    </Html>
  )
}
