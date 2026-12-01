import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { env } from 'cloudflare:test'

const EMAIL_PREFIX = 'test-atomic-'
const VILLA_ID = 1

describe('Booking Atomic Insert Integration Tests', () => {
  // ✅ Fetch harga villa dari DB (dynamic, tidak hardcode)
  let VILLA_PRICE: number

  beforeAll(async () => {
    const villa = await env.DB.prepare(`
      SELECT price_per_night FROM villas WHERE id = ?
    `).bind(VILLA_ID).first<{ price_per_night: number }>()

    if (!villa) {
      throw new Error(`Villa id=${VILLA_ID} tidak ditemukan di local D1`)
    }

    VILLA_PRICE = villa.price_per_night
    console.log(`✅ Test setup: Villa Nusa price = ${VILLA_PRICE}`)

    // Cleanup test data
    await env.DB.prepare(`DELETE FROM bookings WHERE guest_email LIKE '${EMAIL_PREFIX}%'`).run()
  })

  afterAll(async () => {
    await env.DB.prepare(`DELETE FROM bookings WHERE guest_email LIKE '${EMAIL_PREFIX}%'`).run()
  })

  describe('Test 1: Overlap Check (Atomic Insert)', () => {
    it('hanya 1 booking yang tersimpan ketika 2 request overlap dikirim bersamaan', async () => {
      const checkIn = '2028-01-15'
      const checkOut = '2028-01-17'
      const nights = 2
      const totalPrice = VILLA_PRICE * nights
      const now = new Date().toISOString()

      // Helper function untuk atomic insert (DRY)
      const atomicInsert = (code: string, name: string, email: string, phone: string) =>
        env.DB.prepare(`
          WITH villa_check AS (
            SELECT id, is_active, price_per_night FROM villas WHERE id = ?
          ),
          overlap_check AS (
            SELECT COUNT(*) AS cnt FROM bookings
            WHERE villa_id = ?
              AND status IN ('pending', 'confirmed')
              AND check_in < ?
              AND check_out > ?
          )
          INSERT INTO bookings (
            booking_code, villa_id, guest_name, guest_email, guest_phone,
            check_in, check_out, guest_count, special_request,
            total_price, quoted_price_per_night, status, created_at, updated_at
          )
          SELECT
            ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?, 'pending', ?, ?
          FROM villa_check, overlap_check
          WHERE overlap_check.cnt = 0
            AND villa_check.is_active = 1
            AND villa_check.price_per_night = ?
          RETURNING id, booking_code
        `).bind(
          VILLA_ID, VILLA_ID, checkOut, checkIn,
          code, VILLA_ID, name, email, phone,
          checkIn, checkOut, 2, totalPrice, VILLA_PRICE,
          now, now,
          VILLA_PRICE
        ).first()

      // Kirim 2 request secara paralel (simulasi race condition)
      const [result1, result2] = await Promise.allSettled([
        atomicInsert(`VILLA-TEST1-${Date.now()}`, 'Test Atomic 1', `${EMAIL_PREFIX}1@example.com`, '081234567890'),
        atomicInsert(`VILLA-TEST2-${Date.now()}`, 'Test Atomic 2', `${EMAIL_PREFIX}2@example.com`, '081234567891'),
      ])

      // ✅ Salah satu harus sukses, salah satu harus null (gagal insert)
      const successCount = [result1, result2].filter(
        r => r.status === 'fulfilled' && r.value !== null
      ).length

      expect(successCount).toBe(1)

      // ✅ Verifikasi hanya 1 row yang tersimpan di database
      const countResult = await env.DB.prepare(`
        SELECT COUNT(*) AS cnt FROM bookings
        WHERE villa_id = ? AND check_in = ? AND check_out = ?
      `).bind(VILLA_ID, checkIn, checkOut).first<{ cnt: number }>()

      expect(countResult?.cnt).toBe(1)
    })
  })

  describe('Test 2: Back-to-Back Booking', () => {
    it('check-out Tamu A = check-in Tamu B → 2-duanya sukses', async () => {
      const checkInA = '2028-02-01'
      const checkOutA = '2028-02-05'
      const checkInB = '2028-02-05' // ✅ Sama dengan check-out A (back-to-back)
      const checkOutB = '2028-02-08'
      const now = new Date().toISOString()

      const atomicInsert = (code: string, name: string, email: string, phone: string, ci: string, co: string, nights: number) =>
        env.DB.prepare(`
          WITH villa_check AS (
            SELECT id, is_active, price_per_night FROM villas WHERE id = ?
          ),
          overlap_check AS (
            SELECT COUNT(*) AS cnt FROM bookings
            WHERE villa_id = ? AND status IN ('pending', 'confirmed')
              AND check_in < ? AND check_out > ?
          )
          INSERT INTO bookings (
            booking_code, villa_id, guest_name, guest_email, guest_phone,
            check_in, check_out, guest_count, special_request,
            total_price, quoted_price_per_night, status, created_at, updated_at
          )
          SELECT ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?, 'pending', ?, ?
          FROM villa_check, overlap_check
          WHERE overlap_check.cnt = 0 AND villa_check.is_active = 1 AND villa_check.price_per_night = ?
          RETURNING id
        `).bind(
          VILLA_ID, VILLA_ID, co, ci,
          code, VILLA_ID, name, email, phone,
          ci, co, 2, VILLA_PRICE * nights, VILLA_PRICE,
          now, now,
          VILLA_PRICE
        ).first()

      // Insert booking A (4 malam)
      const resultA = await atomicInsert(
        `VILLA-BACK1-${Date.now()}`, 'Test Back 1', `${EMAIL_PREFIX}back1@example.com`, '081234567890',
        checkInA, checkOutA, 4
      )

      expect(resultA).not.toBeNull()

      // Insert booking B (3 malam) — check-in B = check-out A
      const resultB = await atomicInsert(
        `VILLA-BACK2-${Date.now()}`, 'Test Back 2', `${EMAIL_PREFIX}back2@example.com`, '081234567891',
        checkInB, checkOutB, 3
      )

      expect(resultB).not.toBeNull()

      // ✅ Verifikasi 2 row tersimpan
      const countResult = await env.DB.prepare(`
        SELECT COUNT(*) AS cnt FROM bookings
        WHERE villa_id = ? AND guest_email LIKE '${EMAIL_PREFIX}back%'
      `).bind(VILLA_ID).first<{ cnt: number }>()

      expect(countResult?.cnt).toBe(2)
    })
  })

  describe('Test 3: Harga Berubah Sebelum Insert', () => {
    it('booking ditolak jika harga villa berubah setelah quote', async () => {
      const checkIn = '2028-03-01'
      const checkOut = '2028-03-03'
      const newPrice = VILLA_PRICE + 500000 // ✅ Harga baru lebih tinggi
      const now = new Date().toISOString()

      try {
        // Simulasi: User dapat quote dengan harga lama (VILLA_PRICE)
        // Tapi sebelum insert, admin ubah harga villa
        await env.DB.prepare(`
          UPDATE villas SET price_per_night = ? WHERE id = ?
        `).bind(newPrice, VILLA_ID).run()

        // Coba insert dengan harga lama (quote lama)
        const result = await env.DB.prepare(`
          WITH villa_check AS (
            SELECT id, is_active, price_per_night FROM villas WHERE id = ?
          ),
          overlap_check AS (
            SELECT COUNT(*) AS cnt FROM bookings
            WHERE villa_id = ? AND status IN ('pending', 'confirmed')
              AND check_in < ? AND check_out > ?
          )
          INSERT INTO bookings (
            booking_code, villa_id, guest_name, guest_email, guest_phone,
            check_in, check_out, guest_count, special_request,
            total_price, quoted_price_per_night, status, created_at, updated_at
          )
          SELECT ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?, 'pending', ?, ?
          FROM villa_check, overlap_check
          WHERE overlap_check.cnt = 0 AND villa_check.is_active = 1 AND villa_check.price_per_night = ?
          RETURNING id
        `).bind(
          VILLA_ID, VILLA_ID, checkOut, checkIn,
          `VILLA-PRICE-${Date.now()}`, VILLA_ID, 'Test Price', `${EMAIL_PREFIX}price@example.com`, '081234567890',
          checkIn, checkOut, 2, VILLA_PRICE * 2, VILLA_PRICE,
          now, now,
          VILLA_PRICE // ✅ Quote lama (tidak cocok dengan harga baru)
        ).first()

        // ✅ Insert harus gagal (return null) karena harga tidak cocok
        expect(result).toBeNull()
      } finally {
        // ✅ Restore harga villa ke semula (selalu jalankan, bahkan jika test gagal)
        await env.DB.prepare(`
          UPDATE villas SET price_per_night = ? WHERE id = ?
        `).bind(VILLA_PRICE, VILLA_ID).run()
      }
    })
  })
})