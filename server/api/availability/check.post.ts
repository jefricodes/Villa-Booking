import { z } from 'zod'
import { defineEventHandler, readBody, createError } from 'h3'
import { getD1 } from '../../utils/d1'
import { validateBookingDates } from '../../utils/booking-validation'
// [PERBAIKAN AGEN] rate limit endpoint publik
import { enforceRateLimit } from '../../utils/public-rate-limit'
// [PERBAIKAN AGEN #3] Bersihkan booking pending kedaluwarsa sebelum cek overlap.
import { expireStalePendingBookings } from '../../utils/booking-expiry'

// ======================================
// 1. VALIDASI TANGGAL (Format YYYY-MM-DD)
// ======================================
function isValidDateOnly(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false
  }
  const [year = 0, month = 1, day = 1] = value.split('-').map(Number)
  const date = new Date(Date.UTC(year, month - 1, day))
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  )
}

// ======================================
// 2. VALIDASI REQUEST BODY
// ======================================
const availabilitySchema = z.strictObject({
  villaId: z.number().int().positive(),
  checkIn: z.string().refine(isValidDateOnly, 'Tanggal check-in tidak valid.'),
  checkOut: z.string().refine(isValidDateOnly, 'Tanggal check-out tidak valid.')
})

// ======================================
// 3. TIPE DATA DATABASE
// ======================================
interface VillaPriceRow {
  id: number
  name: string
  capacity: number
  pricePerNight: number
  timezone: string // ✅ PERUBAHAN: Tambahkan timezone
}

// ======================================
// 4. API HANDLER
// ======================================
export default defineEventHandler(async (event) => {
  const body = await readBody<unknown>(event)
  const parsed = availabilitySchema.safeParse(body)

  if (!parsed.success) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Data reservasi tidak valid.',
      data: { issues: parsed.error.issues }
    })
  }

  // ✅ PENTING: Destructure di sini agar bisa dipakai di seluruh fungsi
  const { villaId, checkIn, checkOut } = parsed.data
  const db = getD1(event)

  // [PERBAIKAN AGEN] Cegah scraping/enumerasi berlebihan: 60 / menit / IP.
  await enforceRateLimit(event, db, 'availability', 60, 60)

  // ==================================
  // 5. MENCARI VILLA
  // ==================================
  const villa = await db
    .prepare(`
      SELECT id, name, capacity, price_per_night AS pricePerNight, timezone
      FROM villas
      WHERE id = ? AND is_active = 1
    `)
    .bind(villaId)
    .first<VillaPriceRow>()

  if (!villa) {
    throw createError({
      statusCode: 404,
      statusMessage: 'Villa tidak ditemukan atau tidak aktif.'
    })
  }

  // ✅ PERUBAHAN: Validasi tanggal pakai shared function (timezone-aware)
  const dateValidation = validateBookingDates(checkIn, checkOut, villa.timezone)
  if (!dateValidation.valid) {
    throw createError({
      statusCode: 400,
      statusMessage: dateValidation.error || 'Tanggal tidak valid.'
    })
  }

  // ==================================
  // 6. MEMERIKSA BENTROK D1
  // ==================================
  // [PERBAIKAN AGEN #3] Pending lama tidak boleh dihitung sebagai bentrok.
  await expireStalePendingBookings(db)

  const conflict = await db
    .prepare(`
      SELECT id FROM bookings
      WHERE villa_id = ?
        AND status IN ('pending', 'confirmed')
        AND check_in < ?
        AND check_out > ?
      LIMIT 1
    `)
    .bind(villaId, checkOut, checkIn)
    .first<{ id: number }>()

  // ==================================
  // 7. MENGHITUNG JUMLAH MALAM & HARGA
  // ==================================
  const start = Date.parse(`${checkIn}T00:00:00.000Z`)
  const end = Date.parse(`${checkOut}T00:00:00.000Z`)
  const nights = (end - start) / 86400000
  const totalPrice = nights * villa.pricePerNight

  // ==================================
  // 8. RESPONSE
  // ==================================
  const available = !conflict

  return {
    success: true,
    available,
    message: available
      ? 'Tanggal tersedia berdasarkan data database.'
      : 'Tanggal bertabrakan dengan reservasi lain.',
    villa: {
      id: villa.id,
      name: villa.name,
      capacity: villa.capacity,
      timezone: villa.timezone // ✅ PERUBAHAN
    },
    stay: {
      checkIn,
      checkOut,
      nights
    },
    price: {
      perNight: villa.pricePerNight,
      totalPrice,
      quotedPricePerNight: villa.pricePerNight // ✅ PERUBAHAN
    }
  }
})