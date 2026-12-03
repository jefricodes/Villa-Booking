import { createError, getRouterParam, defineEventHandler } from 'h3'
import { getD1 } from '../../../utils/d1'
import { requireAdmin } from '../../../utils/admin-session-auth'
import type { AdminBookingDetail } from '#shared/types/admin-booking'
import type { BookingStatus } from '#shared/types/booking'

// ✅ PERUBAHAN PR #6: Interface untuk row database (termasuk field detail)
interface BookingDetailRow {
  id: number
  booking_code: string
  villa_id: number
  villa_name: string
  guest_name: string
  guest_email: string | null
  guest_phone: string
  special_request: string | null
  check_in: string
  check_out: string
  guest_count: number
  total_price: number
  quoted_price_per_night: number
  status: BookingStatus
  created_at: string
  updated_at: string
}

export default defineEventHandler(async (event) => {
  // 1. ✅ PERUBAHAN PR #6: Session check (sama pattern dengan bookings.get.ts)
  await requireAdmin(event)

  const db = getD1(event)

  // 2. ✅ PERUBAHAN PR #6: Ambil ID dari URL (dynamic route)
  const idParam = getRouterParam(event, 'id')

  // 3. ✅ PERUBAHAN PR #6: Validasi ID harus angka
  const id = Number(idParam)
  if (!idParam || isNaN(id) || id <= 0) {
    throw createError({
      statusCode: 400,
      statusMessage: 'ID booking tidak valid. Harus berupa angka positif.'
    })
  }

  // 4. ✅ PERUBAHAN PR #6: Query dengan JOIN + semua field detail
  const row = await db.prepare(`
    SELECT 
      b.id,
      b.booking_code,
      b.villa_id,
      v.name AS villa_name,
      b.guest_name,
      b.guest_email,
      b.guest_phone,
      b.special_request,
      b.check_in,
      b.check_out,
      b.guest_count,
      b.total_price,
      b.quoted_price_per_night,
      b.status,
      b.created_at,
      b.updated_at
    FROM bookings b
    JOIN villas v ON b.villa_id = v.id
    WHERE b.id = ?
    LIMIT 1
  `)
    .bind(id)
    .first<BookingDetailRow>()

  // 5. ✅ PERUBAHAN PR #6: Handle 404 jika booking tidak ditemukan
  if (!row) {
    throw createError({
      statusCode: 404,
      statusMessage: `Booking dengan ID ${id} tidak ditemukan.`
    })
  }

  // 6. ✅ PERUBAHAN PR #6: Mapping snake_case → camelCase (sama pattern dengan bookings.get.ts)
  const data: AdminBookingDetail = {
    id: row.id,
    bookingCode: row.booking_code,
    villaId: row.villa_id,
    villaName: row.villa_name,
    guestName: row.guest_name,
    guestEmail: row.guest_email,
    guestPhone: row.guest_phone,
    specialRequest: row.special_request,
    checkIn: row.check_in,
    checkOut: row.check_out,
    guestCount: row.guest_count,
    totalPrice: row.total_price,
    quotedPricePerNight: row.quoted_price_per_night,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  }

  return {
    success: true,
    data
  }
})