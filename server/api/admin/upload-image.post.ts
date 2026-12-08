import { defineEventHandler, createError, readMultipartFormData } from 'h3'
import { requireAdmin } from '../../utils/admin-session-auth'
import { requireSameOrigin } from '../../utils/admin-security'
import { storeImage } from '../../utils/image-upload'

/**
 * [PERBAIKAN AGEN] Endpoint upload R2:
 * - field `image` (kompatibel dengan UI lama) dan `images` (multi-upload galeri);
 * - validasi magic-byte, origin check, metadata & cacheControl;
 * - URL kanonik tetap proxy internal agar bekerja di dev & produksi.
 */
const MAX_FILES = 10

export default defineEventHandler(async (event) => {
  // 1. [PERBAIKAN AGEN] Pertahanan berlapis: origin + session admin.
  requireSameOrigin(event)
  const admin = await requireAdmin(event)

  // 2. Parse multipart form data
  const body = (await readMultipartFormData(event)) ?? []
  const fileParts = body.filter(
    (part) => (part.name === 'image' || part.name === 'images') && part.data?.length
  )

  if (fileParts.length === 0) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Tidak ada file gambar yang diupload.'
    })
  }

  if (fileParts.length > MAX_FILES) {
    throw createError({
      statusCode: 400,
      statusMessage: `Maksimal ${MAX_FILES} gambar per upload.`
    })
  }

  const uploaded = []
  for (const part of fileParts) {
    uploaded.push(await storeImage(event, part, admin.id))
  }

  const first = uploaded[0]!

  return {
    success: true,
    message: uploaded.length > 1
      ? `${uploaded.length} gambar berhasil diupload.`
      : 'Gambar berhasil diupload.',
    // Kompatibel dengan UI lama yang membaca data.filename & data.url
    data: {
      ...first,
      files: uploaded // [PERBAIKAN AGEN] array untuk galeri banyak file
    }
  }
})
