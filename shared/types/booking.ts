

// Status reservasi yang digunakan aplikasi.
export type BookingStatus =
  | 'pending'
  | 'confirmed'
  | 'cancelled'
  | 'completed'
  // [PERBAIKAN AGEN #3] Status otomatis untuk pending yang tidak dibayar
  // dalam PENDING_BOOKING_TTL_MINUTES.
  | 'expired'

// [PERBAIKAN AGEN] Satu sumber kebenaran state machine status booking.
// Dipakai baik oleh UI admin maupun server agar tidak bisa drift.
export const VALID_BOOKING_STATUSES: readonly BookingStatus[] = [
  'pending',
  'confirmed',
  'cancelled',
  'completed',
  'expired'
]

export const ALLOWED_STATUS_TRANSITIONS: Record<BookingStatus, readonly BookingStatus[]> = {
  // [PERBAIKAN AGEN #3] Pending bisa kedaluwarsa otomatis; expired adalah
  // terminal state (harus dibuat booking baru).
  pending: ['confirmed', 'cancelled', 'expired'],
  confirmed: ['completed', 'cancelled'],
  cancelled: [],
  completed: [],
  expired: []
}

export function isValidBookingStatus(value: unknown): value is BookingStatus {
  return typeof value === 'string' && VALID_BOOKING_STATUSES.includes(value as BookingStatus)
}

// Data yang dikirim frontend ketika pengunjung membuat reservasi.
export interface BookingCreateRequest {
  villaId: number
  guestName: string
  guestEmail: string
  guestPhone: string
  checkIn: string
  checkOut: string
  guestCount: number
  specialRequest?: string | null
  quotedPricePerNight: number
}

// Data reservasi yang dikembalikan backend setelah berhasil disimpan.
export interface BookingRecord {
  id: number
  bookingCode: string
  villaId: number
  villaName: string
  guestName: string
  guestEmail: string
  guestPhone: string
  checkIn: string
  checkOut: string
  nights: number
  guestCount: number
  specialRequest: string | null
  totalPrice: number
  status: BookingStatus
  createdAt: string
}

// Format respons ketika reservasi berhasil dibuat.
export interface BookingCreateResponse {
  success: true
  message: string
  data: BookingRecord
}

// Format respons jika backend menemukan kesalahan.
export interface ApiErrorResponse {
  success: false
  message: string
  fieldErrors?: Record<string, string[]>
}

// ======================================
// ✅ PERUBAHAN PR #7: Type untuk request update status
// ======================================

// Digunakan sebagai body request saat admin mengubah status booking
export interface BookingStatusUpdateRequest {
  status: BookingStatus
  // ✅ PERUBAHAN TUGAS 2: Status yang sedang dilihat admin di layar.
  // Dipakai backend untuk Optimistic Locking: update hanya berhasil jika
  // status di DB masih sama dengan nilai ini.
  currentStatus: BookingStatus
}

// Response dari GET /api/payment/[bookingCode]
export interface PaymentBookingResponse {
  success: boolean
  data: {
    bookingCode: string
    guestName: string
    villaName: string
    checkIn: string
    checkOut: string
    nights: number
    totalPrice: number
    status: BookingStatus
  }
}