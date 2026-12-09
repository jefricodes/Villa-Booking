import { defineEventHandler, createError, getRouterParam } from 'h3'
import { getD1 } from '../../utils/d1'
// [PERBAIKAN AGEN] rate limit endpoint publik
import { enforceRateLimit } from '../../utils/public-rate-limit'
// [PERBAIKAN AGEN #3] Pending kedaluwarsa tidak bisa dibayar lagi.
import { expireStalePendingBookings } from '../../utils/booking-expiry'
import {
  sendTelegramNotification,
  runInBackground,
  escapeTelegramHtml
} from '../../utils/telegram'

interface BookingDetail {
  id: number
  status: string
  guest_name: string
  guest_email: string
  guest_phone: string
  total_price: number
  check_in: string
  check_out: string
  villa_id: number
}

interface VillaInfo {
  name: string
}

export default defineEventHandler(async (event) => {
  // 1. Ambil bookingCode dari URL
  const bookingCode = getRouterParam(event, 'bookingCode')

  if (!bookingCode) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Kode booking tidak valid.'
    })
  }

  const db = getD1(event)

  // [PERBAIKAN AGEN] Batasi brute-force kode booking: 15 / 10 menit / IP.
  await enforceRateLimit(event, db, 'payment', 15, 600)

  // [PERBAIKAN AGEN #3] Tandai pending lama sebagai expired sebelum pengecekan.
  await expireStalePendingBookings(db)

  // 2. Cek apakah booking ada, status 'pending', dan ambil data lengkap untuk notifikasi
  const booking = await db
    .prepare(`
      SELECT id, status, guest_name, guest_email, guest_phone, 
             total_price, check_in, check_out, villa_id
      FROM bookings 
      WHERE booking_code = ?
    `)
    .bind(bookingCode)
    .first<BookingDetail>()

  if (!booking) {
    throw createError({
      statusCode: 404,
      statusMessage: 'Booking tidak ditemukan.'
    })
  }

  if (booking.status !== 'pending') {
    throw createError({
      statusCode: 400,
      // [PERBAIKAN AGEN #12] Jangan mengonfirmasi bahwa kode valid atau
    // membocorkan status booking kepada pemanggil tanpa autentikasi.
    statusMessage: 'Booking tidak bisa dibayar.'
    })
  }

  // 3. Ambil nama villa untuk notifikasi
  const villa = await db
    .prepare(`SELECT name FROM villas WHERE id = ?`)
    .bind(booking.villa_id)
    .first<VillaInfo>()

  const villaName = villa?.name ?? 'Villa Tidak Diketahui'

  // 4. Update status menjadi 'confirmed' (Simulasi Payment Sukses)
  // [PERBAIKAN AGEN] Guard bentrok tanggal ikut dicek ATOMIK saat update:
  // dua booking pending yang overlap tidak bisa sama-sama menjadi confirmed.
  const now = new Date().toISOString()
  const result = await db
    .prepare(
      `UPDATE bookings 
       SET status = 'confirmed', updated_at = ? 
       WHERE id = ? AND status = 'pending'
         AND NOT EXISTS (
           SELECT 1 FROM bookings b2
           WHERE b2.villa_id = ?
             AND b2.id <> ?
             AND b2.status = 'confirmed'
             AND b2.check_in < ?
             AND b2.check_out > ?
         )`
    )
    .bind(
      now,
      booking.id,
      booking.villa_id,
      booking.id,
      booking.check_out,
      booking.check_in
    )
    .run()

  // 5. Validasi apakah update berhasil (mencegah race condition)
  if (result.meta.changes === 0) {
    // [PERBAIKAN AGEN] Bedakan pesan: bentrok tanggal vs sudah diproses.
    const overlap = await db
      .prepare(`
        SELECT id FROM bookings
        WHERE villa_id = ? AND id <> ?
          AND status = 'confirmed'
          AND check_in < ? AND check_out > ?
        LIMIT 1
      `)
      .bind(booking.villa_id, booking.id, booking.check_out, booking.check_in)
      .first<{ id: number }>()

    if (overlap) {
      throw createError({
        statusCode: 409,
        statusMessage:
          'Tanggal menginap untuk villa ini sudah dikonfirmasi untuk booking lain. Silakan hubungi admin.'
      })
    }

    throw createError({
      statusCode: 409,
      statusMessage: 'Gagal mengupdate status. Booking mungkin sudah diproses.'
    })
  }

  // 6. ✅ KIRIM NOTIFIKASI TELEGRAM - PEMBAYARAN SUKSES
  // [PERBAIKAN AGEN] escape nilai dinamis + jalankan via waitUntil.
  const paymentMessage = `
💰 <b>PEMBAYARAN SUKSES</b>

📋 <b>Kode Booking:</b> ${escapeTelegramHtml(bookingCode)}
🏠 <b>Villa:</b> ${escapeTelegramHtml(villaName)}
👤 <b>Nama Tamu:</b> ${escapeTelegramHtml(booking.guest_name)}
📞 <b>Telepon:</b> ${escapeTelegramHtml(booking.guest_phone)}
📧 <b>Email:</b> ${escapeTelegramHtml(booking.guest_email || '-')}

📅 <b>Check-in:</b> ${escapeTelegramHtml(booking.check_in)}
📅 <b>Check-out:</b> ${escapeTelegramHtml(booking.check_out)}

💵 <b>Total Dibayar:</b> Rp ${booking.total_price.toLocaleString('id-ID')}
💳 <b>Metode:</b> Transfer Bank (Simulasi)

✅ <b>Status Booking:</b> CONFIRMED
⏰ <b>Waktu Bayar:</b> ${escapeTelegramHtml(new Date(now).toLocaleString('id-ID', { timeZone: 'Asia/Makassar' }))}
  `.trim()

  runInBackground(event, sendTelegramNotification(event, paymentMessage))

  // 7. Return response sukses
  return {
    success: true,
    message: 'Pembayaran berhasil disimulasikan.',
    data: {
      bookingCode,
      newStatus: 'confirmed',
      updatedAt: now
    }
  }
})