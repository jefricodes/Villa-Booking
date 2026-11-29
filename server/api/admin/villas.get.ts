import { getD1 } from '../../utils/d1'
import { requireAdmin } from '../../utils/admin-session-auth'
import {
  mapVillaRow,
  VILLA_SELECT_COLUMNS,
  type VillaRow
} from '../../utils/villa-mapper'

import type { AdminVilla } from '#shared/types/admin-villa'

export default defineEventHandler(async (event) => {
  // ✅ Session check via requireAdmin (DRY, reusable, aman)
  await requireAdmin(event)

  const db = getD1(event)

  // ✅ Ambil SEMUA villa (aktif + non-aktif) untuk admin
  const result = await db.prepare(`
    SELECT ${VILLA_SELECT_COLUMNS}
    FROM villas
    ORDER BY id ASC
  `).all<VillaRow>()

  const data: AdminVilla[] = result.results.map((row: VillaRow) => {
    const villa = mapVillaRow(row)

    return {
      id: villa.id,
      slug: villa.slug,
      name: villa.name,
      location: villa.location,
      description: villa.description,
      pricePerNight: villa.pricePerNight,
      capacity: villa.capacity,
      bedrooms: villa.bedrooms,
      bathrooms: villa.bathrooms,
      imageUrl: villa.imageUrl,
      gallery: villa.gallery,
      amenities: villa.amenities,
      isActive: villa.isActive ? 1 : 0
    }
  })

  return {
    success: true,
    count: data.length,
    data
  }
})