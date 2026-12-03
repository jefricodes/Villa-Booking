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

export interface BookingFilter {
  status?: BookingStatus | 'all'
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