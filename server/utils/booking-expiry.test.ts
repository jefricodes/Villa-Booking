// [PERBAIKAN AGEN #3] Test untuk auto-expire booking pending.
/// <reference types="@cloudflare/vitest-plugin/types" />
import { describe, it, expect } from 'vitest'
import { env } from 'cloudflare:test'
import { expireStalePendingBookings } from './booking-expiry'

describe('expireStalePendingBookings', () => {
  it('menandai pending lama sebagai expired dan membiarkan yang baru', async () => {
    const prefix = `test-expiry-${crypto.randomUUID()}`
    const villa = await env.DB.prepare('SELECT id FROM villas LIMIT 1').first<{ id: number }>()
    expect(villa).not.toBeNull()

    const oldCode = `${prefix}-OLD`
    const newCode = `${prefix}-NEW`

    await env.DB.prepare(`
      INSERT INTO bookings (
        booking_code, villa_id, guest_name, guest_email, guest_phone,
        check_in, check_out, guest_count, quoted_price_per_night, total_price, status,
        created_at, updated_at
      ) VALUES (?, ?, 'Tamu Lama', ?, '081234567890', '2099-01-01', '2099-01-02', 1, 100000, 100000, 'pending',
        datetime('now', '-2 hours'), datetime('now', '-2 hours'))
    `).bind(oldCode, villa!.id, `${prefix}@example.com`).run()

    await env.DB.prepare(`
      INSERT INTO bookings (
        booking_code, villa_id, guest_name, guest_email, guest_phone,
        check_in, check_out, guest_count, quoted_price_per_night, total_price, status,
        created_at, updated_at
      ) VALUES (?, ?, 'Tamu Baru', ?, '081234567891', '2099-02-01', '2099-02-02', 1, 100000, 100000, 'pending',
        datetime('now'), datetime('now'))
    `).bind(newCode, villa!.id, `${prefix}-new@example.com`).run()

    const changed = await expireStalePendingBookings(env.DB)
    expect(changed).toBeGreaterThanOrEqual(1)

    const oldRow = await env.DB.prepare('SELECT status FROM bookings WHERE booking_code = ?')
      .bind(oldCode).first<{ status: string }>()
    const newRow = await env.DB.prepare('SELECT status FROM bookings WHERE booking_code = ?')
      .bind(newCode).first<{ status: string }>()

    expect(oldRow?.status).toBe('expired')
    expect(newRow?.status).toBe('pending')

    // Bersihkan data uji.
    await env.DB.prepare('DELETE FROM bookings WHERE booking_code IN (?, ?)')
      .bind(oldCode, newCode).run()
  })
})
