import { createError, getRouterParam, readBody, defineEventHandler } from 'h3'
import { getD1 } from '../../../utils/d1'
import { requireAdmin } from '../../../utils/admin-session-auth'
import type { BookingStatus, BookingStatusUpdateRequest } from '#shared/types/booking'

// ✅ PERUBAHAN PR #7: Aturan Transisi Status (State Machine)
// Key: Status saat ini, Value: Array status yang diizinkan untuk dituju
const ALLOWED_TRANSITIONS: Record<BookingStatus, BookingStatus[]> = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['completed', 'cancelled'],
  cancelled: [], // Status final, tidak bisa berubah
  completed: []  // Status final, tidak bisa berubah
}

export default defineEventHandler(async (event) => {
  // 1. ✅ PERUBAHAN PR #7: Auth check
  await requireAdmin(event)

  const db = getD1(event)

  // 2. ✅ PERUBAHAN PR #7: Ambil & Validasi ID
  const idParam = getRouterParam(event, 'id')
  const id = Number(idParam)

  if (!idParam || isNaN(id) || id <= 0) {
    throw createError({
      statusCode: 400,
      statusMessage: 'ID booking tidak valid. Harus berupa angka positif.'
    })
  }

  // 3. ✅ PERUBAHAN PR #7 + TUGAS 2: Baca body request (tambah currentStatus)
  const body = await readBody<BookingStatusUpdateRequest>(event)
  const newStatus = body?.status
  const clientCurrentStatus = body?.currentStatus

  // Validasi input status
  const validStatuses: BookingStatus[] = ['pending', 'confirmed', 'cancelled', 'completed']
  if (!newStatus || !validStatuses.includes(newStatus)) {
    throw createError({
      statusCode: 400,
      statusMessage: `Status tujuan tidak valid. Harus salah satu dari: ${validStatuses.join(', ')}`
    })
  }

  // ✅ PERUBAHAN TUGAS 2: currentStatus wajib dikirim (untuk Optimistic Locking)
  if (!clientCurrentStatus || !validStatuses.includes(clientCurrentStatus)) {
    throw createError({
      statusCode: 400,
      statusMessage: `Field 'currentStatus' wajib diisi dan harus status yang valid.`
    })
  }

  // 4. ✅ PERUBAHAN PR #7: Cek status saat ini di database
  const currentBooking = await db.prepare(`
    SELECT status FROM bookings WHERE id = ?
  `).bind(id).first<{ status: BookingStatus }>()

  if (!currentBooking) {
    throw createError({
      statusCode: 404,
      statusMessage: `Booking dengan ID ${id} tidak ditemukan.`
    })
  }

  const currentStatus = currentBooking.status

  // ✅ PERUBAHAN TUGAS 2: OPTIMISTIC LOCKING CHECK
  // Jika status di DB sudah berubah dari yang dilihat admin, berarti ada
  // admin lain yang mengubahnya lebih dulu. Tolak dengan 409 Conflict.
  if (currentStatus !== clientCurrentStatus) {
    throw createError({
      statusCode: 409,
      statusMessage: `Konflik: status booking sudah berubah menjadi '${currentStatus}' oleh admin lain. Data akan diperbarui otomatis.`
    })
  }


  // ✅ PERUBAHAN TUGAS 2: OPTIMISTIC LOCKING CHECK
  // Jika status di DB sudah berubah dari yang dilihat admin, berarti ada
  // admin lain yang mengubahnya lebih dulu. Tolak dengan 409 Conflict.
  if (currentStatus !== clientCurrentStatus) {
    throw createError({
      statusCode: 409,
      statusMessage: `Konflik: status booking sudah berubah menjadi '${currentStatus}' oleh admin lain. Data akan diperbarui otomatis.`
    })
  }

  // 5. ✅ PERUBAHAN PR #7: Validasi Transisi (Inti Logic)
  const allowedNextStatuses = ALLOWED_TRANSITIONS[currentStatus]

  if (!allowedNextStatuses.includes(newStatus)) {
    throw createError({
      statusCode: 400,
      statusMessage: `Transisi status dari '${currentStatus}' ke '${newStatus}' tidak diizinkan.`
    })
  }

  // 6. ✅ PERUBAHAN PR #7: Update Database
  const now = new Date().toISOString()
  await db.prepare(`
    UPDATE bookings 
    SET status = ?, updated_at = ? 
    WHERE id = ?
  `).bind(newStatus, now, id).run()

  return {
    success: true,
    message: `Status booking berhasil diubah dari '${currentStatus}' menjadi '${newStatus}'.`,
    data: {
      id,
      oldStatus: currentStatus,
      newStatus,
      updatedAt: now
    }
  }
})