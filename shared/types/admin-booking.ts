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
}

export interface AdminBookingsResponse {
  success: true
  count: number
  data: AdminBooking[]
}

// ✅ PERUBAHAN PR #5: Filter untuk list booking
export interface BookingFilter {
  status?: BookingStatus | 'all'
}

// ✅ PERUBAHAN PR #6: Type untuk detail booking (extends AdminBooking)
export interface AdminBookingDetail extends AdminBooking {
  guestEmail: string | null
  specialRequest: string | null
  quotedPricePerNight: number
}

// ✅ PERUBAHAN PR #6: Response untuk endpoint detail
export interface AdminBookingDetailResponse {
  success: true
  data: AdminBookingDetail
}