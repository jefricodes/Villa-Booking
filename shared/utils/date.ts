/**
 * [PERBAIKAN AGEN] Helper tanggal bersama untuk frontend & server.
 * Memakai formatToParts agar selalu menghasilkan YYYY-MM-DD di semua
 * runtime ICU (en-CA tidak selalu konsisten di Worker/browser).
 */
export function getTodayInTimezone(timezone: string): string {
  const now = new Date()

  // [PERBAIKAN AGEN] Timezone bisa berasal dari input admin. Timezone IANA
  // yang tidak valid membuat Intl melempar RangeError → endpoint 500.
  // Validasi dulu, fallback ke UTC.
  const safeTimezone = isValidTimeZone(timezone) ? timezone : 'UTC'

  const parts = new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    timeZone: safeTimezone
  }).formatToParts(now)

  const getPart = (type: Intl.DateTimeFormatPartTypes): string =>
    parts.find((part) => part.type === type)?.value ?? ''

  return `${getPart('year')}-${getPart('month')}-${getPart('day')}`
}

/**
 * [PERBAIKAN AGEN] Cek apakah string adalah timezone IANA yang dikenali runtime.
 */
export function isValidTimeZone(timezone: string | null | undefined): boolean {
  if (!timezone || typeof timezone !== 'string' || timezone.length > 64) {
    return false
  }

  try {
    new Intl.DateTimeFormat('en-US', { timeZone: timezone })
    return true
  } catch {
    return false
  }
}

/** Timezone default villa (WITA). Bisa diganti bila ada villa di zona lain. */
export const DEFAULT_VILLA_TIMEZONE = 'Asia/Makassar'
