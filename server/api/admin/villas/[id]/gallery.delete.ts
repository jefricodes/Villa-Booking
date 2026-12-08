import { defineEventHandler, createError, readBody } from 'h3'
import { getD1 } from '../../../../utils/d1'
import { requireAdmin } from '../../../../utils/admin-session-auth'
import { requireSameOrigin } from '../../../../utils/admin-security'
import { deleteR2ObjectByUrl } from '../../../../utils/r2'
// [PERBAIKAN AGEN PRODUKSI] parsing ID villa ketat
import { parseVillaId } from '../../../../utils/parse-villa-id'

/**
 * [PERBAIKAN AGEN] Hapus satu foto dari galeri villa.
 * Jika foto berasal dari R2 aplikasi, objeknya ikut dihapus.
 */
export default defineEventHandler(async (event) => {
  requireSameOrigin(event)
  await requireAdmin(event)

  const villaId = parseVillaId(getRouterParam(event, 'id'))

  const body = await readBody<{ url?: string }>(event)
  if (!body?.url || typeof body.url !== 'string') {
    throw createError({ statusCode: 400, statusMessage: 'Field "url" wajib diisi.' })
  }

  const db = getD1(event)
  const current = await db.prepare(`
    SELECT gallery_json FROM villas WHERE id = ?
  `).bind(villaId).first<{ gallery_json: string }>()

  if (!current) {
    throw createError({ statusCode: 404, statusMessage: 'Villa tidak ditemukan.' })
  }

  let gallery: string[] = []
  try {
    const parsed: unknown = JSON.parse(current.gallery_json || '[]')
    if (Array.isArray(parsed)) {
      gallery = parsed.filter((item): item is string => typeof item === 'string')
    }
  } catch {
    gallery = []
  }

  if (!gallery.includes(body.url)) {
    throw createError({ statusCode: 404, statusMessage: 'Foto tidak ditemukan di galeri villa ini.' })
  }

  gallery = gallery.filter((item) => item !== body.url)

  // [PERBAIKAN AGEN PRODUKSI] Compare-and-set agar dua penghapusan bersamaan
  // tidak saling menimpa (lost update).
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

  // [PERBAIKAN AGEN PRODUKSI] best-effort: jangan 500 setelah DB sukses
  try {
    await deleteR2ObjectByUrl(event, body.url)
  } catch (cleanupError) {
    console.error('[PERBAIKAN AGEN] Gagal cleanup R2 galeri:', cleanupError)
  }

  return {
    success: true,
    message: 'Foto galeri berhasil dihapus.',
    data: { gallery }
  }
})
