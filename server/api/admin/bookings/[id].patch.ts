import { createError, defineEventHandler, getRouterParam, readBody } from 'h3'
import { getD1 } from '../../../utils/d1'
import { requireAdmin } from '../../../utils/admin-session-auth'
import { requireSameOrigin } from '../../../utils/admin-security'
import {
  adminBookingUpdateSchema,
  parseBookingId
} from '../../../utils/admin-booking-validation'
import { getAdminBookingDetail } from '../../../utils/admin-booking-mapper'
import { calculateNights, validateBookingDates } from '../../../utils/booking-validation'
import {
  ALLOWED_STATUS_TRANSITIONS,
  isValidBookingStatus
} from '#shared/types/booking'

interface VillaPricingRow {
  id: number
  name: string
  capacity: number
  is_active: number
  timezone: string
  price_per_night: number
}

/**
 * [PERBAIKAN AGEN] PATCH booking admin:
 * - bisa mengubah status DAN data tamu/tanggal/harga/catatan;
 * - optimistic locking dibuat ATOMIK lewat `UPDATE ... WHERE id=? AND status=?`
 *   (sebelumnya SELECT lalu UPDATE tanpa syarat → race condition);
 * - status tunduk pada state machine bersama di #shared/types/booking.
 */
export default defineEventHandler(async (event) => {
  requireSameOrigin(event)
  await requireAdmin(event)

  const db = getD1(event)
  const id = parseBookingId(getRouterParam(event, 'id'))

  const rawBody = await readBody(event)
  const parsed = adminBookingUpdateSchema.safeParse(rawBody)
  if (!parsed.success) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Data update booking tidak valid.',
      data: { fieldErrors: parsed.error.flatten().fieldErrors }
    })
  }

  const input = parsed.data

  const current = await getAdminBookingDetail(db, id)
  if (!current) {
    throw createError({
      statusCode: 404,
      statusMessage: `Booking dengan ID ${id} tidak ditemukan.`
    })
  }

  // Optimistic locking (dicek dulu agar pesan 409 tetap informatif;
  // jaminan atomiknya ada di UPDATE bersyarat di bawah).
  if (current.status !== input.currentStatus) {
    throw createError({
      statusCode: 409,
      statusMessage: `Konflik: status booking sudah berubah menjadi '${current.status}' (bisa oleh admin lain atau pembayaran tamu). Data akan diperbarui otomatis.`
    })
  }

  // Validasi transisi status
  const newStatus = input.status ?? current.status
  if (!isValidBookingStatus(newStatus)) {
    throw createError({ statusCode: 400, statusMessage: 'Status tujuan tidak valid.' })
  }
  if (input.status !== undefined && !ALLOWED_STATUS_TRANSITIONS[current.status].includes(newStatus)) {
    throw createError({
      statusCode: 400,
      statusMessage: `Transisi status dari '${current.status}' ke '${newStatus}' tidak diizinkan.`
    })
  }

  const villa = await db.prepare(`
    SELECT id, name, capacity, is_active, timezone, price_per_night
    FROM villas WHERE id = ? LIMIT 1
  `).bind(current.villaId).first<VillaPricingRow>()

  if (!villa) {
    throw createError({ statusCode: 404, statusMessage: 'Villa terkait tidak ditemukan.' })
  }

  const checkIn = input.checkIn ?? current.checkIn
  const checkOut = input.checkOut ?? current.checkOut
  const guestCount = input.guestCount ?? current.guestCount
  const quotedPricePerNight = input.quotedPricePerNight ?? current.quotedPricePerNight

  if (input.checkIn !== undefined || input.checkOut !== undefined) {
    const dateValidation = validateBookingDates(checkIn, checkOut, villa.timezone)
    if (!dateValidation.valid) {
      throw createError({
        statusCode: 400,
        statusMessage: dateValidation.error || 'Tanggal reservasi tidak valid.'
      })
    }
  }

  if (guestCount > villa.capacity) {
    throw createError({
      statusCode: 400,
      statusMessage: `Kapasitas villa maksimal ${villa.capacity} orang.`
    })
  }

  const nights = calculateNights(checkIn, checkOut)
  if (nights < 1) {
    throw createError({ statusCode: 400, statusMessage: 'Check-out harus setelah check-in.' })
  }

  // Cek bentrok hanya jika tanggal/status berubah dan booking aktif
  if (
    !input.allowOverlap &&
    (input.checkIn !== undefined || input.checkOut !== undefined || input.status !== undefined) &&
    ['pending', 'confirmed'].includes(newStatus)
  ) {
    const overlap = await db.prepare(`
      SELECT COUNT(*) AS cnt FROM bookings
      WHERE villa_id = ? AND id <> ?
        AND status IN ('pending', 'confirmed')
        AND check_in < ? AND check_out > ?
    `).bind(current.villaId, id, checkOut, checkIn).first<{ cnt: number }>()

    if ((overlap?.cnt ?? 0) > 0) {
      throw createError({
        statusCode: 409,
        statusMessage: 'Villa sudah dipesan pada tanggal tersebut. Ubah tanggal atau kirim allowOverlap=true.'
      })
    }
  }

  // [PERBAIKAN AGEN] Susun UPDATE dinamis dengan TOTAL price yang dihitung ulang
  const now = new Date().toISOString()
  const updates: string[] = ['updated_at = ?']
  const bindings: (string | number | null)[] = [now]

  const set = (column: string, value: string | number | null) => {
    updates.push(`${column} = ?`)
    bindings.push(value)
  }

  if (input.status !== undefined) set('status', newStatus)
  if (input.guestName !== undefined) set('guest_name', input.guestName)
  if (input.guestEmail !== undefined) set('guest_email', input.guestEmail)
  if (input.guestPhone !== undefined) set('guest_phone', input.guestPhone)
  if (input.checkIn !== undefined) set('check_in', checkIn)
  if (input.checkOut !== undefined) set('check_out', checkOut)
  if (input.guestCount !== undefined) set('guest_count', guestCount)
  if (input.specialRequest !== undefined) set('special_request', input.specialRequest)

  // [PERBAIKAN AGEN PRODUKSI] Jangan pernah menimpa total_price booking lama
  // hanya karena admin mengubah status/data tamu. Data lama punya
  // quoted_price_per_night = 0 (DEFAULT migrasi 0007 tanpa backfill), sehingga
  // perhitungan lama 0 * nights = 0 akan merusak total permanently.
  const priceChanged = input.quotedPricePerNight !== undefined
  const datesChanged = input.checkIn !== undefined || input.checkOut !== undefined

  if (priceChanged || datesChanged) {
    const oldNights = Math.max(1, calculateNights(current.checkIn, current.checkOut))
    const effectivePrice =
      quotedPricePerNight > 0
        ? quotedPricePerNight
        : current.totalPrice > 0
          ? Math.round(current.totalPrice / oldNights)
          : villa.price_per_night

    set('quoted_price_per_night', effectivePrice)
    set('total_price', effectivePrice * nights)
  }

  // [PERBAIKAN AGEN] Atomic optimistic locking: gagal jika status berubah
  // antara pembacaan dan penulisan (menutup celah TOCTOU).
  bindings.push(id, input.currentStatus)

  // [PERBAIKAN AGEN #4] Cek bentrok di atas bersifat non-atomik. Tambahkan
  // guard NOT EXISTS di statement UPDATE yang sama agar dua PATCH bersamaan
  // tidak bisa sama-sama menulis tanggal yang saling bertabrakan.
  const shouldGuardOverlap =
    !input.allowOverlap &&
    (input.checkIn !== undefined || input.checkOut !== undefined || input.status !== undefined) &&
    ['pending', 'confirmed'].includes(newStatus)

  const overlapGuard = shouldGuardOverlap
    ? `AND NOT EXISTS (
         SELECT 1 FROM bookings b2
         WHERE b2.villa_id = ?
           AND b2.id <> ?
           AND b2.status IN ('pending', 'confirmed')
           AND b2.check_in < ?
           AND b2.check_out > ?
       )`
    : ''

  const overlapBindings = shouldGuardOverlap
    ? [current.villaId, id, checkOut, checkIn]
    : []

  const result = await db.prepare(`
    UPDATE bookings
    SET ${updates.join(', ')}
    WHERE id = ? AND status = ? ${overlapGuard}
  `).bind(...bindings, ...overlapBindings).run()

  if (result.meta.changes === 0) {
    const latest = await db.prepare('SELECT status FROM bookings WHERE id = ?')
      .bind(id).first<{ status: typeof current.status }>()

    if (!latest) {
      throw createError({ statusCode: 404, statusMessage: `Booking dengan ID ${id} tidak ditemukan.` })
    }

    // [PERBAIKAN AGEN #4] Bisa gagal karena status berubah ATAU karena
    // guard overlap baru menolak bentrok yang muncul di antara pembacaan.
    throw createError({
      statusCode: 409,
      statusMessage: shouldGuardOverlap
        ? 'Konflik: villa sudah dipesan pada tanggal tersebut atau status booking berubah. Silakan muat ulang.'
        : `Konflik: status booking sudah berubah menjadi '${latest.status}'. Data akan diperbarui otomatis.`
    })
  }

  const updated = await getAdminBookingDetail(db, id)

  return {
    success: true,
    message: input.status !== undefined
      ? `Status booking berhasil diubah dari '${current.status}' menjadi '${newStatus}'.`
      : 'Data booking berhasil diperbarui.',
    // [PERBAIKAN AGEN] data lengkap + field lama (oldStatus/newStatus/updatedAt)
    // agar konsumen/tests yang sudah mengharapkan bentuk lama tetap bekerja.
    data: {
      ...(updated ?? {}),
      oldStatus: current.status,
      newStatus,
      updatedAt: updated?.updatedAt ?? now
    }
  }
})
