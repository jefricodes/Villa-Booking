// [PERBAIKAN AGEN #3] Booking 'pending' yang tidak dibayar tidak boleh
// memblokir tanggal villa selamanya. Util ini menandai booking pending yang
// sudah melewati TTL menjadi 'expired' sebelum logika overlap dijalankan.

/** Masa berlaku booking pending (menit) sampai otomatis kedaluwarsa. */
export const PENDING_BOOKING_TTL_MINUTES = 30

/**
 * Tandai booking pending yang sudah lewat TTL sebagai 'expired'.
 * Mengembalikan jumlah baris yang diubah (best-effort untuk cleanup).
 */
export async function expireStalePendingBookings(db: D1Database): Promise<number> {
  const result = await db
    .prepare(`
      UPDATE bookings
      SET status = 'expired', updated_at = CURRENT_TIMESTAMP
      WHERE status = 'pending'
        AND datetime(created_at) < datetime('now', ?)
    `)
    .bind(`-${PENDING_BOOKING_TTL_MINUTES} minutes`)
    .run()

  return result.meta.changes
}
