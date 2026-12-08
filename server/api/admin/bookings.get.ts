import { createError, getQuery, defineEventHandler } from 'h3'
import { getD1 } from '../../utils/d1'
import { requireAdmin } from '../../utils/admin-session-auth'
import type { AdminBooking } from '#shared/types/admin-booking'
import { isValidBookingStatus } from '#shared/types/booking'

interface BookingRow {
  id: number
  booking_code: string
  villa_id: number
  villa_name: string
  guest_name: string
  guest_phone: string
  check_in: string
  check_out: string
  guest_count: number
  total_price: number
  quoted_price_per_night: number
  status: AdminBooking['status']
  created_at: string
  updated_at: string
}

/**
 * [PERBAIKAN AGEN] List booking admin:
 * - [BARU] pencarian (q) dan pagination (page/limit);
 * - [BARU] menyertakan quoted_price_per_night agar quote tamu terlihat;
 * - filter status tetap ketat seperti sebelumnya.
 */
export default defineEventHandler(async (event) => {
  await requireAdmin(event)

  const db = getD1(event)
  const query = getQuery(event)

  const statusFilter = typeof query.status === 'string' ? query.status : undefined
  if (statusFilter && !isValidBookingStatus(statusFilter)) {
    throw createError({
      statusCode: 400,
      statusMessage: `Status filter tidak valid. Harus salah satu dari: pending, confirmed, cancelled, completed`
    })
  }

  const search = typeof query.q === 'string' ? query.q.trim().slice(0, 100) : ''
  const page = Math.max(1, Number.parseInt(String(query.page ?? '1'), 10) || 1)
  const limit = Math.min(100, Math.max(1, Number.parseInt(String(query.limit ?? '20'), 10) || 20))
  const offset = (page - 1) * limit

  const where: string[] = []
  const params: (string | number)[] = []

  if (statusFilter) {
    where.push('b.status = ?')
    params.push(statusFilter)
  }

  if (search) {
    // [PERBAIKAN AGEN PRODUKSI] Escape wildcard LIKE agar mencari "%"/"_"
    // literal tidak mengembalikan seluruh baris.
    const like = `%${search.replace(/[\\%_]/g, '\\$&')}%`
    where.push([
      '(b.booking_code LIKE ? ESCAPE \'\\\'',
      'b.guest_name LIKE ? ESCAPE \'\\\'',
      'b.guest_phone LIKE ? ESCAPE \'\\\'',
      'v.name LIKE ? ESCAPE \'\\\')'
    ].join(' OR '))
    params.push(like, like, like, like)
  }

  const whereSql = where.length > 0 ? `WHERE ${where.join(' AND ')}` : ''

  const countRow = await db.prepare(`
    SELECT COUNT(*) AS total
    FROM bookings b
    JOIN villas v ON b.villa_id = v.id
    ${whereSql}
  `).bind(...params).first<{ total: number }>()

  const result = await db.prepare(`
    SELECT
      b.id,
      b.booking_code,
      b.villa_id,
      v.name AS villa_name,
      b.guest_name,
      b.guest_phone,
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
    ${whereSql}
    ORDER BY b.created_at DESC
    LIMIT ? OFFSET ?
  `).bind(...params, limit, offset).all<BookingRow>()

  const data: AdminBooking[] = result.results.map((row) => ({
    id: row.id,
    bookingCode: row.booking_code,
    villaId: row.villa_id,
    villaName: row.villa_name,
    guestName: row.guest_name,
    guestPhone: row.guest_phone,
    checkIn: row.check_in,
    checkOut: row.check_out,
    guestCount: row.guest_count,
    totalPrice: row.total_price,
    quotedPricePerNight: row.quoted_price_per_night,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  }))

  return {
    success: true,
    count: data.length,
    total: countRow?.total ?? 0,
    page,
    limit,
    data
  }
})
