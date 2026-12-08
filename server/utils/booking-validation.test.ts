import { describe, it, expect } from 'vitest'

import {
  bookingCreateSchema,
  isValidDateOnly,
  calculateNights,
  validateBookingDates
} from './booking-validation'
// [PERBAIKAN AGEN] helper tanggal kini berada di shared/utils/date
import { getTodayInTimezone } from '#shared/utils/date'

const validBooking = {
  villaId: 1,
  guestName: 'Budi Santoso',
  guestEmail: 'budi@example.com',
  guestPhone: '081234567890',
  checkIn: '2026-12-10',
  checkOut: '2026-12-13',
  guestCount: 2,
  quotedPricePerNight: 1000000 // ✅ PERUBAHAN: Tambahkan field baru
}

describe('bookingCreateSchema', () => {
  it('menerima data booking yang valid', () => {
    const result = bookingCreateSchema.safeParse(validBooking)

    expect(result.success).toBe(true)
  })

  it('menolak nama yang terlalu pendek', () => {
    const result = bookingCreateSchema.safeParse({
      ...validBooking,
      guestName: 'B'
    })

    expect(result.success).toBe(false)
  })

  it('menolak format email yang salah', () => {
    const result = bookingCreateSchema.safeParse({
      ...validBooking,
      guestEmail: 'email-salah'
    })

    expect(result.success).toBe(false)
  })

  it('menerima email kosong', () => {
    const result = bookingCreateSchema.safeParse({
      ...validBooking,
      guestEmail: ''
    })

    expect(result.success).toBe(true)
  })

  it('menolak data dengan properti tambahan', () => {
    const result = bookingCreateSchema.safeParse({
      ...validBooking,
      unknownField: 'tidak diizinkan'
    })

    expect(result.success).toBe(false)
  })

  it('menolak jika quotedPricePerNight tidak ada', () => {
    const { quotedPricePerNight, ...withoutQuote } = validBooking
    const result = bookingCreateSchema.safeParse(withoutQuote)

    expect(result.success).toBe(false)
  })

  it('menolak jika quotedPricePerNight negatif', () => {
    const result = bookingCreateSchema.safeParse({
      ...validBooking,
      quotedPricePerNight: -1000
    })

    expect(result.success).toBe(false)
  })
})

describe('isValidDateOnly', () => {
  it('menerima tanggal yang valid', () => {
    expect(isValidDateOnly('2026-12-10')).toBe(true)
  })

  it('menolak tanggal yang tidak ada di kalender', () => {
    expect(isValidDateOnly('2026-02-30')).toBe(false)
  })

  it('menolak format tanggal yang salah', () => {
    expect(isValidDateOnly('10-12-2026')).toBe(false)
  })
})

describe('calculateNights', () => {
  it('menghitung jumlah malam dengan benar', () => {
    expect(
      calculateNights('2026-12-10', '2026-12-13')
    ).toBe(3)
  })

  it('menghasilkan nol jika tanggal sama', () => {
    expect(
      calculateNights('2026-12-10', '2026-12-10')
    ).toBe(0)
  })
})

// ✅ PERUBAHAN: Test untuk fungsi baru (timezone-aware)
describe('getTodayInTimezone', () => {
  it('mengembalikan format YYYY-MM-DD untuk Asia/Makassar', () => {
    const today = getTodayInTimezone('Asia/Makassar')
    expect(today).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })

  it('mengembalikan format YYYY-MM-DD untuk UTC', () => {
    const today = getTodayInTimezone('UTC')
    expect(today).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })

  it('mengembalikan format YYYY-MM-DD untuk Asia/Jakarta', () => {
    const today = getTodayInTimezone('Asia/Jakarta')
    expect(today).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })
})

// ✅ PERUBAHAN: Test untuk fungsi validasi booking dengan timezone
describe('validateBookingDates', () => {
  const timezone = 'Asia/Makassar'

  it('menerima tanggal check-in di masa depan', () => {
    const today = getTodayInTimezone(timezone)
    const tomorrow = new Date(`${today}T00:00:00`)
    tomorrow.setDate(tomorrow.getDate() + 1)
    const dayAfter = new Date(`${today}T00:00:00`)
    dayAfter.setDate(dayAfter.getDate() + 2)

    const result = validateBookingDates(
      tomorrow.toISOString().split('T')[0]!,
      dayAfter.toISOString().split('T')[0]!,
      timezone
    )

    expect(result.valid).toBe(true)
  })

  it('menolak tanggal check-in di masa lalu', () => {
    const today = getTodayInTimezone(timezone)
    const yesterday = new Date(`${today}T00:00:00`)
    yesterday.setDate(yesterday.getDate() - 1)

    const result = validateBookingDates(
      yesterday.toISOString().split('T')[0]!,
      today,
      timezone
    )

    expect(result.valid).toBe(false)
    expect(result.error).toContain('masa lalu')
  })

  it('menolak check-out sebelum check-in', () => {
    const today = getTodayInTimezone(timezone)
    const tomorrow = new Date(`${today}T00:00:00`)
    tomorrow.setDate(tomorrow.getDate() + 1)

    const result = validateBookingDates(
      tomorrow.toISOString().split('T')[0]!,
      today,
      timezone
    )

    expect(result.valid).toBe(false)
    expect(result.error).toContain('Check-Out harus setelah check-In')
  })

  it('menolak check-in dan check-out di tanggal yang sama', () => {
    const today = getTodayInTimezone(timezone)
    const tomorrow = new Date(`${today}T00:00:00`)
    tomorrow.setDate(tomorrow.getDate() + 1)
    const tomorrowStr = tomorrow.toISOString().split('T')[0]!

    const result = validateBookingDates(tomorrowStr, tomorrowStr, timezone)

    expect(result.valid).toBe(false)
  })
})

// Test-level (bukan di dalam describe)
it('menolak tanggal check-in yang tidak valid', () => {
  const result = bookingCreateSchema.safeParse({
    ...validBooking,
    checkIn: '2026-02-30'
  })

  expect(result.success).toBe(false)
})

it('menolak check-out sebelum check-in', () => {
  const result = bookingCreateSchema.safeParse({
    ...validBooking,
    checkOut: '2026-12-09'
  })

  expect(result.success).toBe(false)
})

it('menolak check-in dan check-out pada tanggal yang sama', () => {
  const result = bookingCreateSchema.safeParse({
    ...validBooking,
    checkOut: validBooking.checkIn
  })

  expect(result.success).toBe(false)
})