import type {
  AdminBooking,
  AdminBookingsResponse,
  BookingFilter
} from '#shared/types/admin-booking'

export function useAdminBookings() {
  const bookings = ref<AdminBooking[]>([])
  const isLoading = ref(false)
  const error = ref<string | null>(null)

  const fetchBookings = async (filter?: BookingFilter) => {
    isLoading.value = true
    error.value = null

    try {
      const url = filter?.status && filter.status !== 'all'
        ? `/api/admin/bookings?status=${filter.status}`
        : '/api/admin/bookings'

      const response = await $fetch<AdminBookingsResponse>(url)
      bookings.value = response.data
    } catch (err: unknown) {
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