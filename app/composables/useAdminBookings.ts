import type {
  AdminBooking,
  AdminBookingsResponse,
  BookingFilter
} from '#shared/types/admin-booking'

export function useAdminBookings() {
  const bookings = ref<AdminBooking[]>([])
  const isLoading = ref(false)
  const error = ref<string | null>(null)
  // ✅ PERUBAHAN TUGAS 3: AbortController untuk cegah race condition di filter.
  // Setiap kali fetchBaru dipanggil, controller lama di-abort agar response
  // lama tidak menimpa data terbaru (sesuai arahan senior dev).
  let abortController: AbortController | null = null

  const fetchBookings = async (filter?: BookingFilter) => {
    // ✅ PERUBAHAN TUGAS 3: Batalkan request sebelumnya (jika ada)
    // agar response lama tidak menimpa data terbaru
    if (abortController) {
      abortController.abort()
    }
    // Buat controller baru untuk request ini
    abortController = new AbortController()

    isLoading.value = true
    error.value = null

    try {
      const url = filter?.status && filter.status !== 'all'
        ? `/api/admin/bookings?status=${filter.status}`
        : '/api/admin/bookings'

      // ✅ PERUBAHAN TUGAS 3: Pass signal dari AbortController ke $fetch
      // Agar request bisa dibatalkan dari luar
      const response = await $fetch<AdminBookingsResponse>(url, {
        signal: abortController.signal
      })
      bookings.value = response.data
    } catch (err: unknown) {
      // ✅ PERUBAHAN TUGAS 3 FIX: Bedakan AbortError dengan error sungguhan
      // ofetch (Nuxt) membungkus AbortError menjadi FetchError dengan property
      // 'cause' yang berisi AbortError asli. Kita cek kedua kemungkinan:
      // 1. DOMException langsung (native fetch)
      // 2. FetchError dari ofetch yang cause-nya AbortError
      const isAbortError = 
        (err instanceof DOMException && err.name === 'AbortError') ||
        (err && typeof err === 'object' && 'cause' in err && 
         (err as any).cause?.name === 'AbortError') ||
        (err && typeof err === 'object' && 'message' in err && 
         String((err as any).message).includes('signal is aborted'))

      if (isAbortError) {
        console.log('Fetch dibatalkan oleh request baru')
        return // Keluar tanpa set error
      }

      console.error('Failed to fetch bookings:', err)
      error.value = 'Gagal memuat data booking. Silakan refresh halaman.'
    } finally {
      isLoading.value = false
    }
  }

  return {
    bookings,
    isLoading,
    error,
    fetchBookings
  }
}