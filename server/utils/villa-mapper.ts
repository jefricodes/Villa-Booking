import type { VillaRecord } from '#shared/types/villa'
import { DEFAULT_VILLA_TIMEZONE } from '#shared/utils/date'

/**
 * [PERBAIKAN AGEN] JSON.parse dibungkus guard. Sebelumnya satu baris
 * gallery_json/amenities_json yang rusak membuat seluruh endpoint villa 500.
 */
export function parseJsonStringArray(value: string | null | undefined): string[] {
  if (!value) return []
  try {
    const parsed: unknown = JSON.parse(value)
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === 'string')
      : []
  } catch {
    return []
  }
}

// ======================================
// 1. DATABASE ROW TYPE
// ======================================

export interface VillaRow {
  id: number
  slug: string
  name: string
  pricePerNight: number
  capacity: number
  bedrooms: number
  bathrooms: number
  location: string
  description: string
  imageUrl: string
  galleryJson: string
  amenitiesJson: string
  isActive: number
  timezone?: string // [PERBAIKAN AGEN DASHBOARD VILLA] opsional untuk row lama/test
}

// ======================================
// 2. SQL COLUMN SELECTION
// ======================================

export const VILLA_SELECT_COLUMNS = `
  id,
  slug,
  name,
  price_per_night AS pricePerNight,
  capacity,
  bedrooms,
  bathrooms,
  location,
  description,
  image_url AS imageUrl,
  gallery_json AS galleryJson,
  amenities_json AS amenitiesJson,
  is_active AS isActive,
  timezone /* [PERBAIKAN AGEN DASHBOARD VILLA] dari migrasi 0007 */
`

// ======================================
// 3. MAPPING SQLITE ROW
// ======================================

export function mapVillaRow(row: VillaRow): VillaRecord {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    pricePerNight: row.pricePerNight,
    capacity: row.capacity,
    bedrooms: row.bedrooms,
    bathrooms: row.bathrooms,
    location: row.location,
    description: row.description,
    imageUrl: row.imageUrl,
    gallery: parseJsonStringArray(row.galleryJson),
    amenities: parseJsonStringArray(row.amenitiesJson),
    isActive: row.isActive === 1,
    timezone: row.timezone || DEFAULT_VILLA_TIMEZONE // [PERBAIKAN AGEN DASHBOARD VILLA]
  }
}
