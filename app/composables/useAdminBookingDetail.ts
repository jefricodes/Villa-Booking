import type { AdminBookingDetail } from '#shared/types/admin-booking'

export function useAdminBookingDetail() {
  const booking = ref<AdminBookingDetail | null>(null)
  const isLoading = ref(false)
  const error = ref<string | null>(null)

  const fetchBooking = async (id: number) => {
    isLoading.value = true
    error.value = null
    booking.value = null

    try {
      // ✅ PERUBAHAN PR #6: Fetch ke endpoint detail
      const response = await $fetch<{ success: true; data: AdminBookingDetail }>(
        `/api/admin/bookings/${id}`
      )
      booking.value = response.data
    } catch (err: unknown) {
      console.error('Failed to fetch booking detail:', err)
      error.value = 'Gagal memuat detail booking. Silakan refresh halaman.'
    } finally {
      isLoading.value = false
    }
  }

  return {
    booking,
    isLoading,
    error,
    fetchBooking
  }
}