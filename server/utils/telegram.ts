import type { H3Event } from 'h3'

/**
 * Mengirim pesan notifikasi ke Telegram Admin.
 *
 * [PERBAIKAN AGEN] Beberapa bug produksi diperbaiki di sini:
 * 1. Secret dibaca dari Cloudflare env (`event.context.cloudflare.env`),
 *    BUKAN `process.env`. Di Cloudflare Workers `process.env` tidak berisi
 *    secrets/vars sehingga notifikasi selalu dilewati (atau undefined).
 * 2. Disediakan `escapeTelegramHtml` karena `parse_mode: 'HTML'` membuat
 *    input tamu (nama, catatan) bisa menyuntikkan tag/merusak pesan.
 * 3. Request diberi timeout agar tidak menggantung.
 * 4. Disediakan `runInBackground` yang memakai `waitUntil` milik Cloudflare
 *    supaya pengiriman tidak terpotong setelah response dikirim.
 *
 * Fungsi ini tetap menangkap semua error: kegagalan Telegram tidak boleh
 * menggagalkan proses booking/payment.
 */

interface TelegramConfig {
  token?: string
  chatId?: string
}

function getTelegramConfig(event: H3Event): TelegramConfig {
  const env = (event.context.cloudflare?.env ?? {}) as Record<string, unknown>

  return {
    token: typeof env.TELEGRAM_BOT_TOKEN === 'string' ? env.TELEGRAM_BOT_TOKEN : undefined,
    chatId: typeof env.TELEGRAM_CHAT_ID === 'string' ? env.TELEGRAM_CHAT_ID : undefined
  }
}

/** Escape nilai dinamis agar aman dipakai di pesan ber-parse_mode HTML. */
export function escapeTelegramHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

/** Batas panjang pesan Telegram. */
const MAX_MESSAGE_LENGTH = 4000
const REQUEST_TIMEOUT_MS = 5000

/**
 * Jalankan task setelah response dikirim tanpa memblokir response.
 * Memakai `waitUntil` Cloudflare bila tersedia; jika tidak (dev/test),
 * task tetap dijalankan dan error-nya ditangkap agar tidak unhandled.
 */
export function runInBackground(event: H3Event, task: Promise<unknown>): void {
  const safeTask = task.catch((error) => {
    console.error('[Background] Task gagal:', error)
  })

  const waitUntil = event.context.waitUntil
  if (typeof waitUntil === 'function') {
    waitUntil(safeTask)
    return
  }

  void safeTask
}

export async function sendTelegramNotification(
  event: H3Event,
  message: string
): Promise<void> {
  const { token, chatId } = getTelegramConfig(event)

  // Guard clause: jika secret belum diset, lewati (dev/test tanpa .env).
  if (!token || !chatId) {
    console.warn('[Telegram] TELEGRAM_BOT_TOKEN atau TELEGRAM_CHAT_ID belum diset. Notifikasi dilewati.')
    return
  }

  const url = `https://api.telegram.org/bot${token}/sendMessage`

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text: message.slice(0, MAX_MESSAGE_LENGTH),
        parse_mode: 'HTML',
        disable_web_page_preview: true
      }),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
    })

    if (!response.ok) {
      const errorData = await response.text()
      console.error('[Telegram] API Error:', response.status, errorData)
    }
  } catch (error) {
    // Tangkap error network (DNS, timeout, abort) agar tidak crash.
    console.error('[Telegram] Network error saat mengirim notifikasi:', error)
  }
}
