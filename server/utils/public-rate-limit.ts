import { createError } from 'h3'
import type { H3Event } from 'h3'
import { getClientIp } from './login-rate-limit'

/**
 * [PERBAIKAN AGEN] Rate limit sederhana berbasis D1 untuk endpoint publik.
 * Dipakai pada booking, payment, dan availability agar tidak bisa di-spam
 * atau di-brute-force (kode booking).
 *
 * Catatan: disimpan di D1 agar konsisten antar instance Worker. Untuk trafik
 * sangat tinggi, pertimbangkan Cloudflare Rate Limiting / Durable Object.
 */

interface RateLimitOptions {
  bucket: string
  identifier: string
  max: number
  windowSeconds: number
}

/**
 * Mencatat satu percobaan secara atomik. Mengembalikan true bila masih diizinkan.
 */
export async function consumeRateLimit(
  db: D1Database,
  options: RateLimitOptions
): Promise<boolean> {
  const now = Math.floor(Date.now() / 1000)
  const windowStart = now - options.windowSeconds

  const result = await db
    .prepare(`
      INSERT INTO public_rate_limits (
        bucket,
        identifier,
        window_started_at,
        attempts
      )
      VALUES (?, ?, ?, 1)

      ON CONFLICT(bucket, identifier)
      DO UPDATE SET
        window_started_at = CASE
          WHEN public_rate_limits.window_started_at <= ?
          THEN excluded.window_started_at
          ELSE public_rate_limits.window_started_at
        END,

        attempts = CASE
          WHEN public_rate_limits.window_started_at <= ?
          THEN 1
          ELSE public_rate_limits.attempts + 1
        END

      RETURNING attempts
    `)
    .bind(options.bucket, options.identifier, now, windowStart, windowStart)
    .first<{ attempts: number }>()

  if (!result) {
    throw new Error('Gagal mencatat rate limit.')
  }

  // Best-effort cleanup hanya saat window baru dimulai.
  if (result.attempts === 1) {
    await db
      .prepare('DELETE FROM public_rate_limits WHERE window_started_at <= ?')
      .bind(windowStart)
      .run()
      .catch(() => {})
  }

  return result.attempts <= options.max
}

/**
 * Menegakkan rate limit untuk request saat ini.
 * Melempar HTTP 429 bila batas terlampaui.
 */
export async function enforceRateLimit(
  event: H3Event,
  db: D1Database,
  bucket: string,
  max: number,
  windowSeconds: number
): Promise<void> {
  // Tidak membatasi saat development agar tidak mengganggu pengujian manual.
  if (import.meta.dev) return

  const ip = getClientIp(event)

  // [PERBAIKAN AGEN #1] Sebelumnya IP 'unknown' membuat seluruh rate limit
  // publik dinonaktifkan. Sekarang tetap dihitung sebagai satu bucket bersama
  // agar endpoint booking/payment/availability tetap terlindungi.
  const allowed = await consumeRateLimit(db, {
    bucket,
    identifier: ip,
    max,
    windowSeconds
  })

  if (!allowed) {
    throw createError({
      statusCode: 429,
      statusMessage: 'Terlalu banyak permintaan. Silakan coba lagi nanti.'
    })
  }
}
