export default defineNuxtConfig({
  compatibilityDate: '2026-11-24',
  devtools: { enabled: true },
  css: ['~/assets/css/main.css'],
  modules: ['@nuxt/image'],
  typescript: { strict: true, typeCheck: false },

  image: {
    provider: 'ipx',
    // [PERBAIKAN AGEN] Domain R2 didaftarkan agar <NuxtImg> bisa dipakai
    // untuk URL publik R2 (proxy internal tetap dipakai sebagai URL kanonik).
    domains: [
      'images.unsplash.com',
      'pub-cf05127c85b54ae1b386e1202dc09db1.r2.dev'
    ],
    presets: {
      thumbnail: { modifiers: { width: 400, height: 300, fit: 'cover' } },
      card:      { modifiers: { width: 600, height: 400, fit: 'cover' } },
      hero:      { modifiers: { width: 1400, height: 900, fit: 'cover' } },
      detail:    { modifiers: { width: 1200, height: 800, fit: 'cover' } }
    }
  },

  //Jangan prerender route admin
  routeRules: {
    '/admin/**': { ssr: true },
    '/api/admin/**': { cors: true }
  },

  nitro: {
    preset: 'cloudflare_module',
    cloudflare: {
      deployConfig: true,
      nodeCompat: true,
    },
  },
})