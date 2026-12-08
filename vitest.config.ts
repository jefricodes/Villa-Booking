import path from 'node:path'
import { defineConfig } from 'vitest/config'
import { cloudflareTest, readD1Migrations } from '@cloudflare/vitest-plugin'

export default defineConfig({
  plugins: [
    cloudflareTest(async () => {
      const migrationsPath = path.join(import.meta.dirname, 'migrations')
      const migrations = await readD1Migrations(migrationsPath)

      return {
        wrangler: {
          configPath: './wrangler.jsonc',
        },
        miniflare: {
          bindings: {
            TEST_MIGRATIONS: migrations,
          },
        },
      }
    }),
  ],

  test: {
    // Jalankan baik test integrasi maupun unit test utilitas server.
    // Sebelumnya hanya folder tests/integration yang dipakai, sehingga
    // server/utils/*.test.ts tidak pernah dieksekusi oleh `npm test`.
    include: [
      'tests/integration/**/*.test.ts',
      'server/utils/**/*.test.ts',
    ],
    watch: false,
    setupFiles: ['./tests/setup/apply-migrations.ts'],
    // ✅ PERBAIKAN: Gunakan import.meta.dirname (Vite native support)
    // __dirname tidak didukung di configLoader: 'native'
    // [PERBAIKAN AGEN] Nuxt 4 memetakan `~` ke folder app/, `~~` ke root.
    alias: {
      '~': path.resolve(import.meta.dirname, 'app'),
      '~~': path.resolve(import.meta.dirname, '.'),
      '#shared': path.resolve(import.meta.dirname, 'shared'),
    },
  },
})