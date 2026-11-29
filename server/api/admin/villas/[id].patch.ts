import { getD1 } from '../../../utils/d1'
import { requireAdmin } from '../../../utils/admin-session-auth'
// ✅ PERBAIKAN: Tambah createError dan getRouterParam
import { readBody, createError, getRouterParam } from 'h3' 

interface UpdateVillaBody {
  pricePerNight?: number
  isActive?: number
}

export default defineEventHandler(async (event) => {
  // 1. Session check (wajib untuk semua endpoint admin)
  await requireAdmin(event)

  // 2. Ambil ID villa dari URL parameter
  const villaId = Number(getRouterParam(event, 'id'))

  if (!Number.isInteger(villaId) || villaId < 1) {
    throw createError({
      statusCode: 400,
      statusMessage: 'ID villa tidak valid.'
    })
  }

  // 3. Baca request body
  const body = await readBody<UpdateVillaBody>(event)

  if (!body.pricePerNight && body.isActive === undefined) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Minimal satu field harus di-update (pricePerNight atau isActive).'
    })
  }

  // 4. Validasi input
  if (body.pricePerNight !== undefined) {
    if (!Number.isInteger(body.pricePerNight) || body.pricePerNight < 0) {
      throw createError({
        statusCode: 400,
        statusMessage: 'Harga per malam harus berupa angka bulat positif.'
      })
    }
  }

  if (body.isActive !== undefined) {
    if (body.isActive !== 0 && body.isActive !== 1) {
      throw createError({
        statusCode: 400,
        statusMessage: 'Status harus 0 (nonaktif) atau 1 (aktif).'
      })
    }
  }

  // 5. Update database
  const db = getD1(event)

  const updates: string[] = []
  const bindings: (number | string)[] = []

  if (body.pricePerNight !== undefined) {
    updates.push('price_per_night = ?')
    bindings.push(body.pricePerNight)
  }

  if (body.isActive !== undefined) {
    updates.push('is_active = ?')
    bindings.push(body.isActive)
  }

  bindings.push(villaId)

  const result = await db.prepare(`
    UPDATE villas
    SET ${updates.join(', ')}
    WHERE id = ?
  `).bind(...bindings).run()

  // 6. Cek apakah villa ada
  if (result.meta.changes === 0) {
    throw createError({
      statusCode: 404,
      statusMessage: 'Villa tidak ditemukan.'
    })
  }

  // 7. Return villa yang sudah di-update
  const updatedVilla = await db.prepare(`
    SELECT * FROM villas WHERE id = ?
  `).bind(villaId).first()

  return {
    success: true,
    message: 'Villa berhasil di-update.',
    data: updatedVilla
  }
})