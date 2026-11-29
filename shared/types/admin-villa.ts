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
}