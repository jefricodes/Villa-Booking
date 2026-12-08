import { getD1 } from '../../../utils/d1'
import { requireAdmin } from '../../../utils/admin-session-auth'
import { createError, getRouterParam } from 'h3'
import {
  mapVillaRow,
  VILLA_SELECT_COLUMNS,
  type VillaRow
} from '../../../utils/villa-mapper'

import type { AdminVilla } from '#shared/types/admin-villa'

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

  const db = getD1(event)

  // 3. Query villa berdasarkan ID
  const villa = await db
    .prepare(`
      SELECT ${VILLA_SELECT_COLUMNS}
      FROM villas
      WHERE id = ?
    `)
    .bind(villaId)
    .first<VillaRow>()

  if (!villa) {
    throw createError({
      statusCode: 404,
      statusMessage: 'Villa tidak ditemukan.'
    })
  }

  // 4. Transform menggunakan mapper yang sudah ada
  const mappedVilla = mapVillaRow(villa)

  // 5. Return response (konsisten dengan villas.get.ts)
  const data: AdminVilla = {
    id: mappedVilla.id,
    slug: mappedVilla.slug,
    name: mappedVilla.name,
    location: mappedVilla.location,
    description: mappedVilla.description,
    pricePerNight: mappedVilla.pricePerNight,
    capacity: mappedVilla.capacity,
    bedrooms: mappedVilla.bedrooms,
    bathrooms: mappedVilla.bathrooms,
    imageUrl: mappedVilla.imageUrl,
    gallery: mappedVilla.gallery,
    amenities: mappedVilla.amenities,
    isActive: mappedVilla.isActive ? 1 : 0
  }

  return {
    success: true,
    data
  }
})