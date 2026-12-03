import type { AdminBookingDetail } from '#shared/types/admin-booking'
import type { BookingStatus } from '#shared/types/booking'

export function useAdminBookingDetail() {
  const booking = ref<AdminBookingDetail | null>(null)
  const isLoading = ref(false)
  const error = ref<string | null>(null)
  const successMessage = ref<string | null>(null)

  const fetchBooking = async (id: number) => {
    isLoading.value = true
    error.value = null
    successMessage.value = null
    booking.value = null

    try {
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

  const updateStatus = async (newStatus: BookingStatus) => {
    isLoading.value = true
    error.value = null
    successMessage.value = null

    try {
      const response = await $fetch<{ success: true; message: string }>(
        `/api/admin/bookings/${booking.value?.id}`,
        {
          method: 'PATCH',
          body: { status: newStatus }
        }
      )

      if (booking.value) {
        booking.value.status = newStatus
      }

      successMessage.value = response.message
      return response.message
    } catch (err: unknown) {
      console.error('Failed to update booking status:', err)
      if (err && typeof err === 'object' && 'statusMessage' in err) {
        error.value = (err as any).statusMessage || 'Gagal mengubah status booking.'
      } else {
        error.value = 'Gagal mengubah status booking.'
      }
      return null
    } finally {
      isLoading.value = false
    }
  }

  return {
    booking,
    isLoading,
    error,
    successMessage,
    fetchBooking,
    updateStatus
  }
}