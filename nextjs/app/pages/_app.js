import Head from 'next/head'
import { useEffect } from 'react'
import '../styles/globals.css'

function useAppViewport() {
  useEffect(() => {
    const root = document.documentElement
    const vv = window.visualViewport
    const update = () => {
      const zoomed = vv && vv.scale > 1.01
      const height = vv && !zoomed ? vv.height : window.innerHeight
      root.style.setProperty('--app-height', `${Math.round(height)}px`)
      root.style.setProperty('--app-top', `${vv && !zoomed ? Math.round(vv.offsetTop) : 0}px`)
      root.classList.toggle('kb-open', !zoomed && window.innerHeight - height > 150)
    }
    update()
    if (!vv) return undefined
    vv.addEventListener('resize', update)
    vv.addEventListener('scroll', update)
    window.addEventListener('orientationchange', update)
    return () => {
      vv.removeEventListener('resize', update)
      vv.removeEventListener('scroll', update)
      window.removeEventListener('orientationchange', update)
    }
  }, [])
}

function useServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return
    navigator.serviceWorker.register('/sw.js').catch((error) => console.warn('SW registration failed', error))
  }, [])
}

export default function MyApp({ Component, pageProps }) {
  useAppViewport()
  useServiceWorker()
  return (
    <>
      <Head>
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
        <link rel="manifest" href="/manifest.webmanifest" />
        <link rel="icon" href="/icons/icon.svg" type="image/svg+xml" />
        <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
        <meta name="theme-color" content="#faf7f2" media="(prefers-color-scheme: light)" />
        <meta name="theme-color" content="#1c1a18" media="(prefers-color-scheme: dark)" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-title" content="執筆ルーム" />
        <meta name="apple-mobile-web-app-status-bar-style" content="default" />
        <meta name="format-detection" content="telephone=no" />
      </Head>
      <Component {...pageProps} />
    </>
  )
}
