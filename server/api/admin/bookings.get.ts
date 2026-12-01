import { getD1 } from '../../utils/d1'
import { requireAdmin } from '../../utils/admin-session-auth'
import type { AdminBooking } from '#shared/types/admin-booking'
import type { BookingStatus } from '#shared/types/booking'

interface BookingRow {
  id: number
  booking_code: string
  villa_id: number
  villa_name: string
  guest_name: string
  guest_email: string
  guest_phone: string
  check_in: string
  check_out: string
  guest_count: number
  special_request: string | null
  total_price: number
  quoted_price_per_night: number
  status: BookingStatus
  created_at: string
  updated_at: string
}

export default defineEventHandler(async (event) => {
  await requireAdmin(event)

  const db = getD1(event)
  const query = getQuery(event)
  const statusFilter = query.status as BookingStatus | undefined

  let sql = `
    SELECT 
      b.id,
      b.booking_code,
      b.villa_id,
      v.name AS villa_name,
      b.guest_name,
      b.guest_email,
      b.guest_phone,
      b.check_in,
      b.check_out,
      b.guest_count,
      b.special_request,
      b.total_price,
      b.quoted_price_per_night,
      b.status,
      b.created_at,
      b.updated_at
    FROM bookings b
    JOIN villas v ON b.villa_id = v.id
  `

  const params: unknown[] = []

  if (statusFilter) {
    sql += ` WHERE b.status = ?`
    params.push(statusFilter)
  }

  sql += ` ORDER BY b.created_at DESC`

  const result = await db.prepare(sql)
    .bind(...params)
    .all<BookingRow>()

  // ✅ PERUBAHAN: Map ke AdminBooking (import dari shared)
  const data: AdminBooking[] = result.results.map((row: BookingRow) => ({
    id: row.id,
    bookingCode: row.booking_code,
    villaId: row.villa_id,
    villaName: row.villa_name,
    guestName: row.guest_name,
    guestEmail: row.guest_email,
    guestPhone: row.guest_phone,
    checkIn: row.check_in,
    checkOut: row.check_out,
    guestCount: row.guest_count,
    specialRequest: row.special_request,
    totalPrice: row.total_price,
    quotedPricePerNight: row.quoted_price_per_night,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  }))

  return {
    success: true,
    count: data.length,
    data
  }
})