import { defineEventHandler, createError, getRouterParam } from 'h3'
import { getD1 } from '../../utils/d1'

export default defineEventHandler(async (event) => {
  // 1. Ambil bookingCode dari URL
  const bookingCode = getRouterParam(event, 'bookingCode')

  if (!bookingCode) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Kode booking tidak valid.'
    })
  }

  const db = getD1(event)

  // 2. Cek apakah booking ada dan statusnya masih 'pending'
  const booking = await db
    .prepare(`SELECT id, status FROM bookings WHERE booking_code = ?`)
    .bind(bookingCode)
    .first<{ id: number; status: string }>()

  if (!booking) {
    throw createError({
      statusCode: 404,
      statusMessage: 'Booking tidak ditemukan.'
    })
  }

  if (booking.status !== 'pending') {
    throw createError({
      statusCode: 400,
      statusMessage: `Booking tidak bisa dibayar. Status saat ini: ${booking.status}`
    })
  }

  // 3. Update status menjadi 'confirmed' (Simulasi Payment Sukses)
  const now = new Date().toISOString()
  const result = await db
    .prepare(
      `UPDATE bookings 
       SET status = 'confirmed', updated_at = ? 
       WHERE id = ? AND status = 'pending'`
    )
    .bind(now, booking.id)
    .run()

  // 4. Validasi apakah update berhasil (mencegah race condition)
  if (result.meta.changes === 0) {
    throw createError({
      statusCode: 409,
      statusMessage: 'Gagal mengupdate status. Booking mungkin sudah diproses.'
    })
  }

  // 5. Return response sukses
  return {
    success: true,
    message: 'Pembayaran berhasil disimulasikan.',
    data: {
      bookingCode,
      newStatus: 'confirmed',
      updatedAt: now
    }
  }
})