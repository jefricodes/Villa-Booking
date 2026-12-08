import { defineEventHandler, createError, readMultipartFormData } from 'h3'
import { getD1 } from '../../../../utils/d1'
import { requireAdmin } from '../../../../utils/admin-session-auth'
import { requireSameOrigin } from '../../../../utils/admin-security'
import { storeImage } from '../../../../utils/image-upload'
// [PERBAIKAN AGEN PRODUKSI] rollback objek jika UPDATE gagal
import { deleteR2ObjectByUrl } from '../../../../utils/r2'
// [PERBAIKAN AGEN PRODUKSI] parsing ID villa ketat
import { parseVillaId } from '../../../../utils/parse-villa-id'

/**
 * [PERBAIKAN AGEN] Upload banyak gambar sekaligus ke galeri villa.
 * Field multipart: `images` (boleh diulang). Maksimal 10 file per request,
 * maksimal 20 foto per villa.
 */
const MAX_FILES = 10
const MAX_GALLERY = 20

export default defineEventHandler(async (event) => {
  requireSameOrigin(event)
  const admin = await requireAdmin(event)

  const villaId = parseVillaId(getRouterParam(event, 'id'))

  const body = (await readMultipartFormData(event)) ?? []
  const fileParts = body.filter(
    (part) => part.name === 'images' && part.data?.length
  )

  if (fileParts.length === 0) {
    throw createError({ statusCode: 400, statusMessage: 'Tidak ada file galeri yang diupload.' })
  }
  if (fileParts.length > MAX_FILES) {
    throw createError({ statusCode: 400, statusMessage: `Maksimal ${MAX_FILES} gambar per upload.` })
  }

  const db = getD1(event)

  const current = await db.prepare(`
    SELECT gallery_json FROM villas WHERE id = ?
  `).bind(villaId).first<{ gallery_json: string }>()

  if (!current) {
    throw createError({ statusCode: 404, statusMessage: 'Villa tidak ditemukan.' })
  }

  let currentGallery: string[] = []
  try {
    const parsed: unknown = JSON.parse(current.gallery_json || '[]')
    if (Array.isArray(parsed)) {
      currentGallery = parsed.filter((item): item is string => typeof item === 'string')
    }
  } catch {
    currentGallery = []
  }

  if (currentGallery.length + fileParts.length > MAX_GALLERY) {
    throw createError({
      statusCode: 400,
      statusMessage: `Galeri maksimal ${MAX_GALLERY} foto.`
    })
  }

  const uploaded = []
  for (const part of fileParts) {
    uploaded.push(await storeImage(event, part, admin.id))
  }

  const gallery = [...currentGallery, ...uploaded.map((item) => item.url)]

  // [PERBAIKAN AGEN PRODUKSI] DB update gagal → hapus objek yang baru diupload
  // agar tidak menyisakan file R2 yatim.
  try {
    // [PERBAIKAN AGEN PRODUKSI] Compare-and-set: tolak update jika galeri
    // berubah oleh request lain sejak dibaca (cegah lost update).
    const res = await db.prepare(`
      UPDATE villas
      SET gallery_json = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ? AND gallery_json = ?
    `).bind(JSON.stringify(gallery), villaId, current.gallery_json).run()

    if (res.meta.changes === 0) {
      throw createError({
        statusCode: 409,
        statusMessage: 'Galeri berubah oleh aksi lain. Muat ulang halaman dan coba lagi.'
      })
    }
  } catch (error) {
    for (const file of uploaded) {
      await deleteR2ObjectByUrl(event, file.url).catch(() => {})
    }
    throw error
  }

  return {
    success: true,
    message: `${uploaded.length} foto berhasil ditambahkan ke galeri.`,
    data: { gallery, files: uploaded }
  }
})
