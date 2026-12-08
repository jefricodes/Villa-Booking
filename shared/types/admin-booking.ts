import type { BookingStatus } from './booking'

export interface AdminBooking {
  id: number
  bookingCode: string
  villaId: number
  villaName: string
  guestName: string
  guestPhone: string
  checkIn: string
  checkOut: string
  guestCount: number
  totalPrice: number
  status: BookingStatus
  createdAt: string
  updatedAt: string
  // [PERBAIKAN AGEN] ditampilkan di daftar agar admin bisa melihat quote tamu
  quotedPricePerNight?: number
}

export interface AdminBookingsResponse {
  success: true
  count: number
  data: AdminBooking[]
  // [PERBAIKAN AGEN] metadata pagination (opsional agar kode lama tetap kompatibel)
  total?: number
  page?: number
  limit?: number
}

// [PERBAIKAN AGEN] Filter list booking: status + pencarian + pagination
export interface BookingFilter {
  status?: BookingStatus | 'all'
  q?: string
  page?: number
  limit?: number
}

export interface AdminBookingDetail extends AdminBooking {
  guestEmail: string | null
  specialRequest: string | null
  quotedPricePerNight: number
}

export interface AdminBookingDetailResponse {
  success: true
  data: AdminBookingDetail
}

// ======================================
// [PERBAIKAN AGEN] Request CRUD booking oleh admin
// ======================================

export interface AdminBookingCreateRequest {
  villaId: number
  guestName: string
  guestEmail?: string | null
  guestPhone: string
  checkIn: string
  checkOut: string
  guestCount: number
  specialRequest?: string | null
  /** Kosongkan untuk memakai harga villa saat ini. */
  quotedPricePerNight?: number
  /** Default: pending. */
  status?: BookingStatus
  /** Izinkan tanggal bentrok (booking offline/manual). */
  allowOverlap?: boolean
}

export interface AdminBookingUpdateRequest {
  /** Status yang sedang dilihat admin — wajib untuk optimistic locking. */
  currentStatus: BookingStatus
  status?: BookingStatus
  guestName?: string
  guestEmail?: string | null
  guestPhone?: string
  checkIn?: string
  checkOut?: string
  guestCount?: number
  specialRequest?: string | null
  quotedPricePerNight?: number
  allowOverlap?: boolean
}

export interface AdminBookingMutationResponse {
  success: true
  message: string
  data: AdminBookingDetail
}

export interface AdminBookingDeleteResponse {
  success: true
  message: string
  data: { id: number; bookingCode: string }
}
