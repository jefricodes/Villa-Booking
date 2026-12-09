import { defineEventHandler, createError, getRouterParam } from 'h3'
import { getD1 } from '../../utils/d1'
// [PERBAIKAN AGEN #11] Samakan pertahanan dengan POST: GET publik juga
// mengembalikan data tamu/villa, jadi beri rate limit lookup.
import { enforceRateLimit } from '../../utils/public-rate-limit'
import type { PaymentBookingResponse } from '#shared/types/booking'

export default defineEventHandler(async (event): Promise<PaymentBookingResponse> => {
  // 1. Ambil bookingCode dari URL
  const bookingCode = getRouterParam(event, 'bookingCode')

  if (!bookingCode) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Kode booking tidak valid.'
    })
  }

  const db = getD1(event)

  // [PERBAIKAN AGEN #11] Batasi brute-force kode booking pada endpoint GET.
  await enforceRateLimit(event, db, 'payment-lookup', 30, 600)

  // 2. Ambil data booking + nama villa
  // ✅ FIX: Kolom `nights` TIDAK ada di tabel bookings (cek migration #0001)
  // nights akan dihitung di JavaScript, konsisten dengan BookingForm.vue
  const booking = await db
    .prepare(`
      SELECT 
        b.booking_code,
        b.guest_name,
        b.total_price,
        b.status,
        b.check_in,
        b.check_out,
        v.name AS villa_name
      FROM bookings b
      JOIN villas v ON b.villa_id = v.id
      WHERE b.booking_code = ?
    `)
    .bind(bookingCode)
    .first<{
      booking_code: string
      guest_name: string
      total_price: number
      status: string
      check_in: string
      check_out: string
      villa_name: string
    }>()

  if (!booking) {
    throw createError({
      statusCode: 404,
      statusMessage: 'Booking tidak ditemukan.'
    })
  }

  // 3. Hitung nights dari check_in & check_out
  // ✅ Konsisten dengan BookingForm.vue (pakai UTC, bukan timezone lokal)
  const start = Date.parse(`${booking.check_in}T00:00:00Z`)
  const end = Date.parse(`${booking.check_out}T00:00:00Z`)
  const nights = (end - start) / 86400000

  // 4. Return response (sesuai interface PaymentBookingResponse)
  return {
    success: true,
    data: {
      bookingCode: booking.booking_code,
      guestName: booking.guest_name,
      villaName: booking.villa_name,
      checkIn: booking.check_in,
      checkOut: booking.check_out,
      nights,
      totalPrice: booking.total_price,
      status: booking.status as PaymentBookingResponse['data']['status']
    }
  }
})