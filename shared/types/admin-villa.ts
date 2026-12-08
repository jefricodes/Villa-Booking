// shared/types/admin-villa.ts
export interface AdminVilla {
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
  isActive: number // 0/1
  // [PERBAIKAN AGEN DASHBOARD VILLA] opsional (kolom DB sudah ada di 0007)
  timezone?: string
}

// [PERBAIKAN AGEN DASHBOARD VILLA] Payload untuk Create/Update villa oleh admin.
// Create mengikuti zod schema `createVillaSchema` di server (semua field wajib
// kecuali gallery/amenities/isActive); Update bersifat partial.
export interface AdminVillaCreatePayload {
  slug: string
  name: string
  pricePerNight: number
  capacity: number
  bedrooms: number
  bathrooms: number
  location: string
  description: string
  imageUrl: string
  gallery?: string[]
  amenities?: string[]
  isActive?: boolean
}

export interface AdminVillaUpdatePayload {
  slug?: string
  name?: string
  location?: string
  description?: string
  pricePerNight?: number
  capacity?: number
  bedrooms?: number
  bathrooms?: number
  amenities?: string[]
  imageUrl?: string
  gallery?: string[]
  isActive?: number
  timezone?: string
}

export interface AdminVillaStats {
  total: number
  active: number
  inactive: number
  totalCapacity: number
  averagePrice: number
}