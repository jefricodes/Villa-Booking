// [PERBAIKAN AGEN] Deklarasi tipe `cloudflare:test` tidak termasuk dalam tsconfig Nuxt.
// Triple-slash reference ini membuat `nuxi typecheck` mengenal modul tersebut
// tanpa mengubah konfigurasi TypeScript global proyek.
/// <reference types="@cloudflare/vitest-plugin/types" />
import { describe, it, expect } from 'vitest'
import { env } from 'cloudflare:test'

import { consumeRateLimit } from './public-rate-limit'

describe('consumeRateLimit', () => {
  it('mengizinkan sampai batas lalu menolak', async () => {
    const options = {
      bucket: `test-${crypto.randomUUID()}`,
      identifier: '1.2.3.4',
      max: 2,
      windowSeconds: 60
    }

    expect(await consumeRateLimit(env.DB, options)).toBe(true)
    expect(await consumeRateLimit(env.DB, options)).toBe(true)
    expect(await consumeRateLimit(env.DB, options)).toBe(false)
  })

  it('memisahkan hitungan per identifier', async () => {
    const bucket = `test-${crypto.randomUUID()}`
    const base = { bucket, max: 1, windowSeconds: 60 }

    expect(await consumeRateLimit(env.DB, { ...base, identifier: 'a' })).toBe(true)
    // identifier lain tidak terpengaruh
    expect(await consumeRateLimit(env.DB, { ...base, identifier: 'b' })).toBe(true)
    // identifier 'a' sudah melewati batas
    expect(await consumeRateLimit(env.DB, { ...base, identifier: 'a' })).toBe(false)
  })
})
