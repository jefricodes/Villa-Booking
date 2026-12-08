import { createError, defineEventHandler, getQuery, getRouterParam } from 'h3'
import { getD1 } from '../../../utils/d1'
import { requireAdmin } from '../../../utils/admin-session-auth'
import { requireSameOrigin } from '../../../utils/admin-security'
import { parseBookingId } from '../../../utils/admin-booking-validation'
import type { BookingStatus } from '#shared/types/booking'

/**
 * [PERBAIKAN AGEN] Endpoint BARU: hapus booking (CRUD - Delete).
 * - booking pending/cancelled boleh dihapus langsung;
 * - booking confirmed/completed butuh ?force=1;
 * - [PERBAIKAN AGEN PRODUKSI] guard status dibuat ATOMIK di clause DELETE
 *   (payment bisa mengubah pending → confirmed di antara SELECT & DELETE).
 */
export default defineEventHandler(async (event) => {
  requireSameOrigin(event)
  await requireAdmin(event)

  const db = getD1(event)
  const id = parseBookingId(getRouterParam(event, 'id'))

  const query = getQuery(event)
  const force = query.force === '1' || query.force === 'true'

  const result = await db.prepare(`
    DELETE FROM bookings
    WHERE id = ? AND (? = 1 OR status IN ('pending', 'cancelled'))
  `).bind(id, force ? 1 : 0).run()

  if (result.meta.changes !== 1) {
    const latest = await db.prepare(`
      SELECT booking_code, status FROM bookings WHERE id = ? LIMIT 1
    `).bind(id).first<{ booking_code: string; status: BookingStatus }>()

    if (!latest) {
      throw createError({ statusCode: 404, statusMessage: `Booking dengan ID ${id} tidak ditemukan.` })
    }

    throw createError({
      statusCode: 409,
      statusMessage: `Booking ${latest.booking_code} berstatus '${latest.status}'. Batalkan dulu atau kirim force=1 untuk menghapus.`,
      data: { suggestion: 'PATCH status ke cancelled, lalu DELETE.' }
    })
  }

  return {
    success: true,
    message: `Booking ${id} berhasil dihapus.`,
    data: { id }
  }
})
