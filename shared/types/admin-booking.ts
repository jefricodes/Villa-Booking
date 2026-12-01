// ✅ PERUBAHAN: Import BookingStatus dari booking.ts (JANGAN redefine!)
import type { BookingStatus } from './booking'

export interface AdminBooking {
  id: number
  bookingCode: string
  villaId: number
  villaName: string
  guestName: string
  guestEmail: string
  guestPhone: string
  checkIn: string
  checkOut: string
  guestCount: number
  specialRequest: string | null
  totalPrice: number
  quotedPricePerNight: number
  status: BookingStatus
  createdAt: string
  updatedAt: string
}

export interface AdminBookingsResponse {
  success: true
  count: number
  data: AdminBooking[]
}

export interface BookingFilter {
  status?: BookingStatus | 'all'
}