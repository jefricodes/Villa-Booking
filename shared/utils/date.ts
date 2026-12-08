/**
 * [PERBAIKAN AGEN] Helper tanggal bersama untuk frontend & server.
 * Memakai formatToParts agar selalu menghasilkan YYYY-MM-DD di semua
 * runtime ICU (en-CA tidak selalu konsisten di Worker/browser).
 */
export function getTodayInTimezone(timezone: string): string {
  const now = new Date()

  const parts = new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    timeZone: timezone || 'UTC'
  }).formatToParts(now)

  const getPart = (type: Intl.DateTimeFormatPartTypes): string =>
    parts.find((part) => part.type === type)?.value ?? ''

  return `${getPart('year')}-${getPart('month')}-${getPart('day')}`
}

/** Timezone default villa (WITA). Bisa diganti bila ada villa di zona lain. */
export const DEFAULT_VILLA_TIMEZONE = 'Asia/Makassar'
