import { createError, defineEventHandler, readBody } from 'h3'
import { bookingCreateSchema, calculateNights, validateBookingDates } from '../utils/booking-validation'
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

  // 8. ✅ ATOMIC INSERT: Satu statement untuk cek overlap + villa aktif + harga cocok + insert
  // Menggunakan CTE (WITH clause) untuk menghindari duplikasi parameter
  const inserted = await db.prepare(`
    WITH villa_check AS (
      SELECT id, is_active, price_per_night
      FROM villas
      WHERE id = ?
    ),
    overlap_check AS (
      SELECT COUNT(*) AS cnt
      FROM bookings
      WHERE villa_id = ?
        AND status IN ('pending', 'confirmed')
        AND check_in < ?
        AND check_out > ?
    )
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
    )
    SELECT
      ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?
    FROM villa_check, overlap_check
    WHERE overlap_check.cnt = 0
      AND villa_check.is_active = 1
      AND villa_check.price_per_night = ?
    RETURNING id, booking_code
  `)
    .bind(
      // Parameters untuk CTE villa_check dan overlap_check
      villa.id,              // ?1: villa_id untuk villa_check
      villa.id,              // ?2: villa_id untuk overlap_check
      input.checkOut,        // ?3: check_out untuk overlap (check_in < ?)
      input.checkIn,         // ?4: check_in untuk overlap (check_out > ?)
      // Parameters untuk INSERT SELECT
      bookingCode,           // ?5: booking_code
      villa.id,              // ?6: villa_id
      input.guestName,       // ?7
      input.guestEmail,      // ?8
      input.guestPhone,      // ?9
      input.checkIn,         // ?10: check_in
      input.checkOut,        // ?11: check_out
      input.guestCount,      // ?12
      input.specialRequest ?? null, // ?13
      totalPrice,            // ?14: total_price
      input.quotedPricePerNight,    // ?15: quoted_price_per_night
      now,                   // ?16: created_at
      now,                   // ?17: updated_at
      // Parameter untuk WHERE clause (harga yang diharapkan)
      villa.price_per_night  // ?18: harga untuk validasi
    )
    .first<InsertedBooking>()

  // 9. Jika inserted null, berarti WHERE condition gagal (overlap / villa nonaktif / harga berubah)
  if (!inserted) {
    // Cek ulang untuk kasih error message yang spesifik
    const overlapCheck = await db.prepare(`
      SELECT COUNT(*) AS cnt FROM bookings
      WHERE villa_id = ?
        AND status IN ('pending', 'confirmed')
        AND check_in < ?
        AND check_out > ?
    `)
      .bind(villa.id, input.checkOut, input.checkIn)
      .first<{ cnt: number }>()

    const villaCheck = await db.prepare(`
      SELECT is_active, price_per_night FROM villas WHERE id = ?
    `)
      .bind(villa.id)
      .first<{ is_active: number; price_per_night: number }>()

    if (overlapCheck && overlapCheck.cnt > 0) {
      throw createError({
        statusCode: 409,
        statusMessage: 'Maaf, villa sudah dipesan pada tanggal tersebut. Silakan pilih tanggal lain.'
      })
    }

    if (villaCheck && villaCheck.is_active !== 1) {
      throw createError({
        statusCode: 404,
        statusMessage: 'Villa tidak lagi aktif. Silakan pilih villa lain.'
      })
    }

    if (villaCheck && villaCheck.price_per_night !== villa.price_per_night) {
      throw createError({
        statusCode: 409,
        statusMessage: 'Harga villa telah berubah. Silakan periksa kembali ringkasan reservasi.'
      })
    }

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