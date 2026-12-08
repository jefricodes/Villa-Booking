export default defineNuxtConfig({
  compatibilityDate: '2026-11-24',
  // [PERBAIKAN AGEN] Devtools tidak boleh aktif di build produksi.
  devtools: { enabled: process.env.NODE_ENV !== 'production' },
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

    // [PERBAIKAN AGEN] Security headers dasar untuk semua route.
    // (CSP ketat belum ditambahkan karena Nuxt menyuntik inline script;
    // perlu nonce/hash sebelum CSP diaktifkan.)
    '/**': {
      headers: {
        'X-Content-Type-Options': 'nosniff',
        'X-Frame-Options': 'SAMEORIGIN',
        'Referrer-Policy': 'strict-origin-when-cross-origin',
        'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
        'X-XSS-Protection': '0',
        'Strict-Transport-Security': 'max-age=31536000; includeSubDomains'
      }
    }
  },

  nitro: {
    preset: 'cloudflare_module',
    cloudflare: {
      deployConfig: true,
      nodeCompat: true,
    },
  },
})