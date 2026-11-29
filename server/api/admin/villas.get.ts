import { getD1 } from '../../utils/d1'
import {
  mapVillaRow,
  VILLA_SELECT_COLUMNS,
  type VillaRow
} from '../../utils/villa-mapper'

import { hashSessionToken } from '../../utils/admin-session'

// Bentuk data untuk halaman admin (termasuk villa non-aktif)
interface AdminVilla {
  id: number
  slug: string
  name: string
  location: string
  description: string
  pricePerNight: number
  capacity: number
  bedrooms: number
  bathrooms: number
  imageUrl: string
  gallery: string[]
  amenities: string[]
  isActive: number // ✅ 0/1, bukan boolean (cocok dgn interface di halaman admin)
}

export default defineEventHandler(async (event) => {

  const sessionToken = getCookie (event, 'villa_admin_session')
  if (!sessionToken) {
    throw createError ({
      statusCode : 401,
      statusMessage : 'Session tidak ditemukan, silahkan login ulang.'
    })
  }

  const tokenHash = await hashSessionToken(sessionToken)

  const db = getD1(event)

  const session = await db.prepare(`
    SELECT id, admin_id, expires_at 
    FROM admin_sessions 
    WHERE token_hash = ? 
      AND expires_at > CURRENT_TIMESTAMP 
    LIMIT 1`)
    .bind(tokenHash)
    .first <{ id: number; admin_id: number; expires_at: string; }> ()

    if (!session) {
      throw createError ({
        statusCode : 401,
        statusMessage : 'Session tidak valid/expired'
      })
    }

  // ✅ Session Valid, lanjut ambil data
  const result = await db.prepare(`
    SELECT ${VILLA_SELECT_COLUMNS}
    FROM villas
    ORDER BY id ASC
  `).all<VillaRow>()

  const data: AdminVilla[] = result.results.map((row) => {
    const villa = mapVillaRow(row) // pakai mapper aman (safeJsonParse)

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