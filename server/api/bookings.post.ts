import { createError, defineEventHandler, readBody } from 'h3'
import { bookingCreateSchema, calculateNights, isValidDateOnly, validateBookingDates } from '../utils/booking-validation'
import { getD1 } from '../utils/d1'

interface VillaRow {
  id: number
  name: string
  price_per_night: number
  capacity: number
  is_active: number
  timezone: string
}

interface InsertedBooking {
  id: number
  booking_code: string
}

export default defineEventHandler(async (event) => {
  const body: unknown = await readBody(event)

  // 1. Validasi bentuk dan tipe data.
  const parsed = bookingCreateSchema.safeParse(body)

  if (!parsed.success) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Data reservasi tidak valid.',
      data: {
        fieldErrors: parsed.error.flatten().fieldErrors
      }
    })
  }

  const input = parsed.data
  const db = getD1(event)

  // 2. Ambil data villa dari D1.
  const villa = await db.prepare(`
    SELECT id, name, price_per_night, capacity, is_active, timezone
    FROM villas
    WHERE id = ?
    LIMIT 1
  `)
    .bind(input.villaId)
    .first<VillaRow>()

  if (!villa || villa.is_active !== 1) {
    throw createError({
      statusCode: 404,
      statusMessage: 'Villa tidak ditemukan atau tidak aktif.'
    })
  }

  // 3. Validasi tanggal kalender (pakai shared function & timezone villa).
  const dateValidation = validateBookingDates(input.checkIn, input.checkOut, villa.timezone)
  if (!dateValidation.valid) {
    throw createError({
      statusCode: 400,
      statusMessage: dateValidation.error || 'Tanggal reservasi tidak valid.'
    })
  }

  const nights = calculateNights(input.checkIn, input.checkOut)

  // 4. Pastikan jumlah tamu sesuai kapasitas.
  if (input.guestCount > villa.capacity) {
    throw createError({
      statusCode: 400,
      statusMessage: `Kapasitas villa maksimal ${villa.capacity} orang.`
    })
  }

  // 5. Validasi Quote (Cegah harga berubah saat user mengisi form).
  if (input.quotedPricePerNight !== villa.price_per_night) {
    throw createError({
      statusCode: 409,
      statusMessage: 'Harga villa telah berubah. Silakan periksa kembali ringkasan reservasi.'
    })
  }

  // 6. Harga selalu dihitung dari database.
  const totalPrice = villa.price_per_night * nights

  // 7. Buat kode reservasi unik.
  const bookingCode = `VILLA-${crypto.randomUUID()
    .replaceAll('-', '')
    .slice(0, 12)
    .toUpperCase()}`

  const now = new Date().toISOString()

  // 8. ✅ Query 1: Cek overlap + status aktif + harga cocok (sebelum insert)
  const conflictCheck = await db.prepare(`
    SELECT 
      (SELECT COUNT(*) FROM bookings 
       WHERE villa_id = ? 
         AND status IN ('pending', 'confirmed') 
         AND check_in < ? 
         AND check_out > ?
      ) AS overlap_count,
      (SELECT is_active FROM villas WHERE id = ?) AS is_active,
      (SELECT price_per_night FROM villas WHERE id = ?) AS current_price
  `)
    .bind(
      villa.id,
      input.checkOut,
      input.checkIn,
      villa.id,
      villa.id
    )
    .first<{ overlap_count: number; is_active: number; current_price: number }>()

  // Defensive: jika query gagal return data, tolak booking untuk aman
  if (!conflictCheck) {
    throw createError({
      statusCode: 500,
      statusMessage: 'Gagal memeriksa ketersediaan. Silakan coba kembali.'
    })
  }

  // Jika ada overlap, villa nonaktif, atau harga berubah → tolak
  if (conflictCheck.overlap_count > 0) {
    throw createError({
      statusCode: 409,
      statusMessage: 'Maaf, villa sudah dipesan pada tanggal tersebut. Silakan pilih tanggal lain.'
    })
  }

  if (conflictCheck.is_active !== 1) {
    throw createError({
      statusCode: 404,
      statusMessage: 'Villa tidak lagi aktif. Silakan pilih villa lain.'
    })
  }

  if (conflictCheck.current_price !== villa.price_per_night) {
    throw createError({
      statusCode: 409,
      statusMessage: 'Harga villa telah berubah. Silakan periksa kembali ringkasan reservasi.'
    })
  }

  // 9. ✅ Query 2: Insert booking (sederhana, pasti berhasil jika Query 1 lolos)
  const inserted = await db.prepare(`
    INSERT INTO bookings (
      booking_code,
      villa_id,
      guest_name,
      guest_email,
      guest_phone,
      check_in,
      check_out,
      guest_count,
      special_request,
      total_price,
      quoted_price_per_night,
      status,
      created_at,
      updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?)
    RETURNING id, booking_code
  `)
    .bind(
      bookingCode,
      villa.id,
      input.guestName,
      input.guestEmail,
      input.guestPhone,
      input.checkIn,
      input.checkOut,
      input.guestCount,
      input.specialRequest ?? null,
      totalPrice,
      input.quotedPricePerNight,
      now,
      now
    )
    .first<InsertedBooking>()

  if (!inserted) {
    throw createError({
      statusCode: 500,
      statusMessage: 'Gagal menyimpan reservasi. Silakan coba kembali.'
    })
  }

  // 10. Kembalikan data reservasi.
  return {
    success: true,
    message: 'Reservasi berhasil dibuat.',
    data: {
      id: inserted.id,
      bookingCode: inserted.booking_code,
      villaId: villa.id,
      villaName: villa.name,
      guestName: input.guestName,
      guestEmail: input.guestEmail,
      guestPhone: input.guestPhone,
      checkIn: input.checkIn,
      checkOut: input.checkOut,
      nights,
      guestCount: input.guestCount,
      specialRequest: input.specialRequest ?? null,
      totalPrice,
      status: 'pending',
      createdAt: now
    }
  }
})