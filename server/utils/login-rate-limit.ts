
import type { H3Event } from 'h3'
import { getRequestHeader } from 'h3'

// Maksimal percobaan login.
const MAX_LOGIN_ATTEMPTS = 5

// Durasi pembatasan: 15 menit.
const WINDOW_SECONDS = 15 * 60

// [PERBAIKAN AGEN #1] Konstanta dummy untuk PBKDF2 agar login tidak bisa
// dibedakan dari timing (user enumeration) saat email tidak ditemukan.
const DUMMY_PASSWORD_ITERATIONS = 100_000

export async function runDummyPasswordVerification(password: string): Promise<void> {
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits'],
  )
  await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: salt.buffer as ArrayBuffer, iterations: DUMMY_PASSWORD_ITERATIONS, hash: 'SHA-256' },
    key,
    32 * 8,
  )
}

export function getClientIp(event: H3Event): string {
  // [PERBAIKAN AGEN #1] Cloudflare menjamin header cf-connecting-ip.
  // Gunakan lebih dulu, lalu fallback ke X-Forwarded-For pertama (format IP)
  // agar rate limit tidak mati total di environment non-Cloudflare.
  const cfIp = getRequestHeader(event, 'cf-connecting-ip')?.trim()
  if (cfIp && cfIp.length <= 64) {
    return cfIp
  }

  const forwarded = getRequestHeader(event, 'x-forwarded-for')
    ?.split(',')[0]
    ?.trim()
  if (forwarded && forwarded.length <= 64 && /^[\d.a-fA-F:]+$/.test(forwarded)) {
    return forwarded
  }

  // Fallback khusus untuk lingkungan development.
  if (import.meta.dev) {
    return '127.0.0.1'
  }

  // [PERBAIKAN AGEN #1] Tetap kembalikan identifier bersama, jangan return
  // 'unknown' yang kemudian dipakai pemanggil untuk melewati rate limit.
  return 'unknown'
}

/**
 * Mencatat satu percobaan login secara atomik.
 *
 * Mengembalikan true jika percobaan masih diizinkan.
 */
export async function consumeLoginAttempt(
  db: D1Database,
  email: string,
  ipAddress: string,
): Promise<boolean> {
  const now = Math.floor(Date.now() / 1000)
  const windowStart = now - WINDOW_SECONDS

  const result = await db
    .prepare(`
      INSERT INTO admin_login_rate_limits (
        email,
        ip_address,
        window_started_at,
        attempts
      )
      VALUES (?, ?, ?, 1)

      ON CONFLICT(email, ip_address)
      DO UPDATE SET
        window_started_at = CASE
          WHEN admin_login_rate_limits.window_started_at <= ?
          THEN excluded.window_started_at
          ELSE admin_login_rate_limits.window_started_at
        END,

        attempts = CASE
          WHEN admin_login_rate_limits.window_started_at <= ?
          THEN 1
          ELSE admin_login_rate_limits.attempts + 1
        END

      RETURNING attempts
    `)
    .bind(
      email.trim().toLowerCase(),
      ipAddress,
      now,
      windowStart,
      windowStart,
    )
    .first<{ attempts: number }>()

  if (!result) {
    throw new Error('Gagal mencatat percobaan login.')
  }

  // [PERBAIKAN AGEN #13] Bersihkan baris lama agar tabel tidak tumbuh
  // tanpa batas (best-effort, sama seperti public-rate-limit).
  if (result.attempts === 1) {
    await db
      .prepare('DELETE FROM admin_login_rate_limits WHERE window_started_at <= ?')
      .bind(windowStart)
      .run()
      .catch(() => {})
  }

  return result.attempts <= MAX_LOGIN_ATTEMPTS
}

/**
 * Menghapus penghitung setelah login berhasil.
 */
export async function clearLoginAttempts(
  db: D1Database,
  email: string,
  ipAddress: string,
): Promise<void> {
  await db
    .prepare(`
      DELETE FROM admin_login_rate_limits
      WHERE email = ? AND ip_address = ?
    `)
    .bind(
      email.trim().toLowerCase(),
      ipAddress,
    )
    .run()
}
