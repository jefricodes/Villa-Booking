/// <reference path="../../worker-configuration.d.ts" />

import { createError } from 'h3'
import type { H3Event } from 'h3'

/**
 * [PERBAIKAN AGEN]-utilitas-R2:
 * Sekarang bukan hanya mengambil bucket, tetapi juga menyediakan helper
 * untuk memvalidasi key, membangun URL, dan menghapus objek saat gambar
 * diganti/dihapus. Seluruh URL gambar tetap memakai proxy internal agar
 * konsisten antara `nuxt dev` (R2 lokal) dan produksi.
 */

/** Ambil Cloudflare environment dari context Nitro (preset cloudflare_module). */
export function getCloudflareEnv(event: H3Event): Env {
  const env = event.context.cloudflare?.env as Env | undefined

  if (!env) {
    throw createError({
      statusCode: 500,
      statusMessage: 'Cloudflare environment tidak ditemukan di context.'
    })
  }

  return env
}

/**
 * Mengambil binding R2 bucket dari Cloudflare context.
 * Nama binding harus sama dengan yang ada di wrangler.jsonc (R2_BUCKET).
 */
export function getR2(event: H3Event): R2Bucket {
  const bucket = getCloudflareEnv(event).R2_BUCKET

  if (!bucket) {
    throw createError({
      statusCode: 500,
      statusMessage: 'R2 bucket (R2_BUCKET) tidak ditemukan di Cloudflare context.'
    })
  }

  return bucket
}

const R2_PROXY_PREFIX = '/api/villa-image/'
const R2_KEY_PATTERN = /^villas\/[a-zA-Z0-9_\-]+\.(jpg|jpeg|png|webp)$/i

/** Validasi key R2: hanya folder `villas/`, tanpa path traversal. */
export function normalizeR2Key(key: string): string | null {
  const cleaned = key.trim().replace(/^\/+/, '')

  if (cleaned.length > 512 || !R2_KEY_PATTERN.test(cleaned)) {
    return null
  }

  return cleaned
}

/**
 * Cek apakah sebuah URL dikelola oleh R2 aplikasi ini (proxy atau public URL).
 * [PERBAIKAN AGEN] hostname dibatasi agar URL buatan penyerang tidak bisa
 * dipakai untuk menghapus objek R2 lewat endpoint cleanup.
 */
export function isR2ManagedUrl(url: unknown, publicBaseUrl?: string | null): url is string {
  if (typeof url !== 'string' || url.length > 2048) return false

  if (url.startsWith(R2_PROXY_PREFIX)) {
    return normalizeR2Key(url.slice(R2_PROXY_PREFIX.length)) !== null
  }

  try {
    const parsed = new URL(url)
    if (parsed.protocol !== 'https:') return false

    // [PERBAIKAN AGEN PRODUKSI] Hanya host yang dikonfigurasi sendiri yang
    // dianggap objek kita. Sebelumnya semua subdomain pub-*.r2.dev diterima,
    // sehingga URL buatan dari bucket orang lain bisa menghapus objek kita.
    const configuredHost = getPublicBaseUrlFromString(publicBaseUrl ?? undefined)
    const allowedHost = configuredHost ? new URL(configuredHost).hostname : ''

    if (!allowedHost || parsed.hostname !== allowedHost) return false

    return getR2KeyFromUrl(url) !== null
  } catch {
    return false
  }
}

/** Ambil key R2 dari URL proxy / public. Null berarti bukan objek kita. */
export function getR2KeyFromUrl(url: unknown): string | null {
  if (typeof url !== 'string' || url.length > 2048) return null

  if (url.startsWith(R2_PROXY_PREFIX)) {
    return normalizeR2Key(url.slice(R2_PROXY_PREFIX.length))
  }

  try {
    const parsed = new URL(url)
    const match = parsed.pathname.match(/^\/(villas\/[a-zA-Z0-9_\-]+\.(jpg|jpeg|png|webp))$/i)
    return match ? normalizeR2Key(match[1]!) : null
  } catch {
    return null
  }
}

/** URL proxy internal (kanonik, dipakai di database). */
export function getR2ImageUrl(key: string): string {
  return `${R2_PROXY_PREFIX}${key}`
}

/**
 * [PERBAIKAN AGEN] R2_PUBLIC_URL kini dipakai sebagai informasi opsional.
 * Kita TIDAK menjadikannya URL kanonik karena pada `wrangler dev` objek
 * tersimpan di bucket lokal, sedangkan public URL menunjuk bucket remote.
 */
export function getR2PublicUrl(event: H3Event, key: string): string | null {
  const base = getPublicBaseUrlFromString(getCloudflareEnv(event).R2_PUBLIC_URL)
  return base ? `${base}/${key.split('/').map(encodeURIComponent).join('/')}` : null
}

function getPublicBaseUrlFromString(value: string | undefined): string | null {
  if (!value) return null
  try {
    return new URL(value).origin
  } catch {
    return null
  }
}

/** Content-Type dari key, dipakai fallback oleh proxy gambar. */
export function getR2ContentType(key: string): string {
  const ext = key.split('.').pop()?.toLowerCase()
  const map: Record<string, string> = {
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    png: 'image/png',
    webp: 'image/webp'
  }
  return map[ext ?? ''] ?? 'application/octet-stream'
}

/**
 * Hapus objek R2 dari URL yang tersimpan di database.
 * Aman untuk URL eksternal (Unsplash) → diabaikan.
 */
export async function deleteR2ObjectByUrl(
  event: H3Event,
  url: string | null | undefined
): Promise<boolean> {
  const env = getCloudflareEnv(event)
  if (!isR2ManagedUrl(url, env.R2_PUBLIC_URL)) return false

  const key = getR2KeyFromUrl(url)
  if (!key) return false

  await getR2(event).delete(key)
  return true
}
