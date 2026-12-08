import { defineEventHandler, createError, readBody } from 'h3'
import { requireAdmin } from '../../utils/admin-session-auth'
import { requireSameOrigin } from '../../utils/admin-security'
import { deleteR2ObjectByUrl } from '../../utils/r2'

/**
 * [PERBAIKAN AGEN] Endpoint hapus objek R2.
 * Dipakai untuk rollback saat PATCH gagal dan untuk menghapus gambar
 * yang tidak jadi dipakai. Hanya menerima URL yang memang objek R2 kita.
 */
export default defineEventHandler(async (event) => {
  requireSameOrigin(event)
  await requireAdmin(event)

  const body = await readBody<{ url?: string }>(event)

  if (!body?.url || typeof body.url !== 'string') {
    throw createError({
      statusCode: 400,
      statusMessage: 'Field "url" wajib diisi.'
    })
  }

  const deleted = await deleteR2ObjectByUrl(event, body.url)

  return {
    success: true,
    message: deleted ? 'Gambar R2 berhasil dihapus.' : 'URL bukan objek R2; tidak ada yang dihapus.',
    data: { deleted }
  }
})
