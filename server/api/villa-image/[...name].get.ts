import { createError, getRouterParam, getRequestHeader, setResponseHeader, setResponseStatus } from 'h3'
import { getR2, normalizeR2Key, getR2ContentType } from '../../utils/r2'

/**
 * [PERBAIKAN AGEN] Proxy gambar R2:
 * - validasi key terpusat (hanya folder `villas/`, mencegah path traversal);
 * - ETag + If-None-Match → 304;
 * - X-Content-Type-Options: nosniff;
 * - content-type dibatasi whitelist gambar.
 */
const ALLOWED_CONTENT_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp'])

export default defineEventHandler(async (event) => {
  // 1. Ambil catch-all parameter
  const rawName = getRouterParam(event, 'name') ?? ''

  // 2. [PERBAIKAN AGEN] Validasi terpusat via util R2
  const name = normalizeR2Key(rawName)
  if (!name) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Format nama file tidak valid.'
    })
  }

  // 3. Ambil binding R2
  const bucket = getR2(event)

  // 4. Baca objek dari R2
  const object = await bucket.get(name)

  if (!object) {
    throw createError({
      statusCode: 404,
      statusMessage: 'Gambar tidak ditemukan.'
    })
  }

  // 5. [PERBAIKAN AGEN] Whitelist content-type dari metadata
  const storedType = object.httpMetadata?.contentType
  const contentType = storedType && ALLOWED_CONTENT_TYPES.has(storedType)
    ? storedType
    : getR2ContentType(name)

  setResponseHeader(event, 'Content-Type', contentType)
  setResponseHeader(event, 'X-Content-Type-Options', 'nosniff')
  setResponseHeader(event, 'Cache-Control', 'public, max-age=31536000, immutable')

  // 6. [PERBAIKAN AGEN] Conditional request via ETag
  if (object.etag && getRequestHeader(event, 'if-none-match') === object.etag) {
    setResponseStatus(event, 304)
    return ''
  }

  if (object.etag) {
    setResponseHeader(event, 'ETag', object.etag)
  }

  // 7. Return body gambar
  return object.body
})
