import { beforeAll } from 'vitest'
import { applyD1Migrations, env } from 'cloudflare:test'

// ✅ Apply semua migration ke D1 lokal sebelum test
beforeAll(async () => {
  // env.TEST_MIGRATIONS sudah di-inject dari vitest.config.ts
  const migrations = (env as any).TEST_MIGRATIONS
  
  if (!migrations || migrations.length === 0) {
    throw new Error('TEST_MIGRATIONS tidak ditemukan. Cek vitest.config.ts!')
  }

  // Apply migrations ke D1 binding
  await applyD1Migrations(env.DB, migrations)
})