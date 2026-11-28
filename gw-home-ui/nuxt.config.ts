import { retiredReportDestination, retiredReportPaths } from './constants/retired-report-routes'

export default defineNuxtConfig({
  routeRules: Object.fromEntries(retiredReportPaths.flatMap(path => [
    [path, { redirect: { to: retiredReportDestination, statusCode: 302 } }],
    [`${path}/**`, { redirect: { to: retiredReportDestination, statusCode: 302 } }]
  ])),
  modules: ['@pinia/nuxt'],
  css: ['~/assets/styles/main.css'],
  app: {
    head: {
      title: 'Glass World',
      meta: [
        { name: 'viewport', content: 'width=device-width, initial-scale=1, viewport-fit=cover, interactive-widget=resizes-content' },
        { name: 'theme-color', content: '#050608' }
      ],
      link: [
        {
          rel: 'icon',
          type: 'image/x-icon',
          href: '/favicon.ico?v=glass-world-space'
        },
        { rel: 'icon', type: 'image/png', sizes: '16x16', href: '/icons/favicon-16.png' },
        { rel: 'icon', type: 'image/png', sizes: '32x32', href: '/icons/favicon-32.png' },
        { rel: 'icon', type: 'image/png', sizes: '48x48', href: '/icons/favicon-48.png' },
        { rel: 'apple-touch-icon', sizes: '180x180', href: '/icons/apple-touch-icon.png' },
        { rel: 'manifest', href: '/manifest.webmanifest' }
      ]
    }
  },
  devtools: {
    enabled: true
  },
  runtimeConfig: {
    public: {
      apiBase: process.env.NUXT_PUBLIC_API_BASE ?? 'http://localhost:8080'
    }
  },
  typescript: {
    strict: true,
    typeCheck: true
  }
})
