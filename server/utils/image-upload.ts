import { createError } from 'h3'
import type { H3Event } from 'h3'
import { getR2, getR2ImageUrl, getR2PublicUrl } from './r2'

/**
 * [PERBAIKAN AGEN] Helper upload gambar yang dipakai bersama oleh
 * endpoint upload-image dan gallery, agar validasinya tidak diduplikasi.
 */

export const MAX_IMAGE_SIZE = 5 * 1024 * 1024
export const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const
export type AllowedImageType = (typeof ALLOWED_IMAGE_TYPES)[number]

export interface StoredImage {
  filename: string
  url: string
  publicUrl: string | null
  contentType: AllowedImageType
  size: number
}

/** Deteksi MIME dari signature biner (tidak mempercayai header client). */
export function detectImageMime(bytes: Uint8Array): AllowedImageType | null {
  if (
    bytes.length >= 3 &&
    bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff
  ) {
    return 'image/jpeg'
  }

  const pngSignature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]
  if (
    bytes.length >= pngSignature.length &&
    pngSignature.every((byte, index) => bytes[index] === byte)
  ) {
    return 'image/png'
  }

  if (
    bytes.length >= 12 &&
    String.fromCharCode(...bytes.subarray(0, 4)) === 'RIFF' &&
    String.fromCharCode(...bytes.subarray(8, 12)) === 'WEBP'
  ) {
    return 'image/webp'
  }

  return null
}

export function extensionFor(mime: AllowedImageType): string {
  if (mime === 'image/png') return '.png'
  if (mime === 'image/webp') return '.webp'
  return '.jpg'
}

interface MultipartLike {
  name?: string
  type?: string
  data?: Uint8Array | Buffer
}

/** Validasi + simpan satu part gambar ke R2. */
export async function storeImage(
  event: H3Event,
  part: MultipartLike,
  adminId: number
): Promise<StoredImage> {
  if (!part.data?.length) {
    throw createError({ statusCode: 400, statusMessage: 'File gambar kosong.' })
  }

  const bytes = new Uint8Array(part.data)

  if (bytes.length > MAX_IMAGE_SIZE) {
    throw createError({
      statusCode: 400,
      statusMessage: `Ukuran file terlalu besar. Maksimal ${MAX_IMAGE_SIZE / 1024 / 1024} MB per file.`
    })
  }

  const detectedType = detectImageMime(bytes)
  if (!detectedType || !ALLOWED_IMAGE_TYPES.includes(detectedType)) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Tipe file tidak diizinkan. Hanya JPG, PNG, dan WebP yang valid.'
    })
  }

  // [PERBAIKAN AGEN PRODUKSI] Content-Type dari client tidak dijadikan syarat
  // (browser/kadang proxy mengirim `application/octet-stream` atau `image/jpg`
  // untuk file yang valid). Signature biner di atas adalah sumber kebenaran.
  // Kita tetap menyimpan MIME hasil deteksi, bukan MIME palsu dari client.

  const key = `villas/${Date.now()}-${crypto.randomUUID().replace(/-/g, '')}${extensionFor(detectedType)}`

  await getR2(event).put(key, bytes, {
    httpMetadata: {
      contentType: detectedType,
      cacheControl: 'public, max-age=31536000, immutable'
    },
    customMetadata: {
      uploadedBy: String(adminId),
      uploadedAt: new Date().toISOString()
    }
  })

  return {
    filename: key,
    url: getR2ImageUrl(key),
    publicUrl: getR2PublicUrl(event, key),
    contentType: detectedType,
    size: bytes.length
  }
}
