import path from 'node:path'
import { defineConfig } from 'vitest/config'
import { cloudflareTest, readD1Migrations } from '@cloudflare/vitest-plugin'

export default defineConfig({
  plugins: [
    cloudflareTest(async () => {
      // ✅ PERUBAHAN: Pakai import.meta.dirname (Vite native support)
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
    include: ['**/*.test.ts'],
    watch: false,
    setupFiles: ['./tests/setup/apply-migrations.ts'],
  },
})