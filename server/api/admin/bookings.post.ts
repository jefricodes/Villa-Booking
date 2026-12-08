import { createError, defineEventHandler, readBody } from 'h3'
import { getD1 } from '../../utils/d1'
import { requireAdmin } from '../../utils/admin-session-auth'
import { requireSameOrigin } from '../../utils/admin-security'
import {
  adminBookingCreateSchema
} from '../../utils/admin-booking-validation'
import { getAdminBookingDetail } from '../../utils/admin-booking-mapper'
import {
  calculateNights,
  validateBookingDates
} from '../../utils/booking-validation'
import { isValidBookingStatus } from '#shared/types/booking'

interface VillaPricingRow {
  id: number
  name: string
  price_per_night: number
  capacity: number
  is_active: number
  timezone: string
}

/**
 * [PERBAIKAN AGEN] Endpoint BARU: admin membuat booking manual (CRUD - Create).
 * - harga default diambil dari DB, bisa dioverride lewat quotedPricePerNight;
 * - status default 'pending', tunduk pada schema booking yang ada;
 * - bentrok tanggal ditolak kecuali allowOverlap=true.
 */
export default defineEventHandler(async (event) => {
  requireSameOrigin(event)
  const admin = await requireAdmin(event)

  const rawBody = await readBody(event)
  const parsed = adminBookingCreateSchema.safeParse(rawBody)
  if (!parsed.success) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Data booking tidak valid.',
      data: { fieldErrors: parsed.error.flatten().fieldErrors }
    })
  }

  const input = parsed.data
  const db = getD1(event)

  const villa = await db.prepare(`
    SELECT id, name, price_per_night, capacity, is_active, timezone
    FROM villas WHERE id = ? LIMIT 1
  `).bind(input.villaId).first<VillaPricingRow>()

  if (!villa || villa.is_active !== 1) {
    throw createError({ statusCode: 404, statusMessage: 'Villa tidak ditemukan atau tidak aktif.' })
  }

  const dateValidation = validateBookingDates(input.checkIn, input.checkOut, villa.timezone)
  if (!dateValidation.valid) {
    throw createError({
      statusCode: 400,
      statusMessage: dateValidation.error || 'Tanggal reservasi tidak valid.'
    })
  }

  const nights = calculateNights(input.checkIn, input.checkOut)
  if (nights < 1) {
    throw createError({ statusCode: 400, statusMessage: 'Check-out harus setelah check-in.' })
  }

  if (input.guestCount > villa.capacity) {
    throw createError({
      statusCode: 400,
      statusMessage: `Kapasitas villa maksimal ${villa.capacity} orang.`
    })
  }

  const status = input.status ?? 'pending'
  if (!isValidBookingStatus(status)) {
    throw createError({ statusCode: 400, statusMessage: 'Status booking tidak valid.' })
  }

  const quotedPricePerNight = input.quotedPricePerNight ?? villa.price_per_night
  const totalPrice = quotedPricePerNight * nights

  // [PERBAIKAN AGEN PRODUKSI] Cek bentrok + INSERT dibuat ATOMIK dalam satu
  // statement (sebelumnya SELECT lalu INSERT → race condition saat dua admin
  // membuat booking bersamaan pada tanggal yang sama).
  const skipOverlap = input.allowOverlap || !['pending', 'confirmed'].includes(status) ? 1 : 0
  // [PERBAIKAN AGEN] Samakan entropi kode booking (80 bit) dengan endpoint publik.
  const bookingCode = `VILLA-${crypto.randomUUID().replaceAll('-', '').slice(0, 20).toUpperCase()}`
  const now = new Date().toISOString()

  const inserted = await db.prepare(`
    WITH overlap_check AS (
      SELECT COUNT(*) AS cnt FROM bookings
      WHERE villa_id = ?
        AND status IN ('pending', 'confirmed')
        AND check_in < ? AND check_out > ?
    )
    INSERT INTO bookings (
      booking_code, villa_id, guest_name, guest_email, guest_phone,
      check_in, check_out, guest_count, special_request,
      total_price, quoted_price_per_night, status, created_at, updated_at
    )
    SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
    FROM overlap_check
    WHERE overlap_check.cnt = 0 OR ? = 1
    RETURNING id
  `).bind(
    villa.id,            // ?1 villa_id (CTE)
    input.checkOut,      // ?2 check_in < check_out
    input.checkIn,       // ?3 check_out > check_in
    bookingCode,         // ?4
    villa.id,            // ?5
    input.guestName,     // ?6
    input.guestEmail ?? null, // ?7
    input.guestPhone,    // ?8
    input.checkIn,       // ?9
    input.checkOut,      // ?10
    input.guestCount,    // ?11
    input.specialRequest ?? null, // ?12
    totalPrice,          // ?13
    quotedPricePerNight, // ?14
    status,              // ?15
    now,                 // ?16
    now,                 // ?17
    skipOverlap          // ?18
  ).first<{ id: number }>()

  if (!inserted) {
    throw createError({
      statusCode: 409,
      statusMessage: 'Villa sudah dipesan pada tanggal tersebut. Kirim allowOverlap=true untuk tetap menyimpan.'
    })
  }

  const data = await getAdminBookingDetail(db, inserted.id)

  return {
    success: true,
    message: `Booking ${bookingCode} berhasil dibuat oleh admin ${admin.email}.`,
    data
  }
})
