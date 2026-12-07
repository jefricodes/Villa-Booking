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

  // ✅ PERUBAHAN TUGAS 2: Terima currentStatus (status yang dilihat admin)
  // ID dikirim eksplisit agar URL tidak bergantung pada state booking yang
  // bisa saja belum termuat (null) saat fungsi dipanggil.
  const updateStatus = async (
    id: number,
    newStatus: BookingStatus,
    currentStatus: BookingStatus
  ) => {
    isLoading.value = true
    error.value = null
    successMessage.value = null

    try {
      const response = await $fetch<{ success: true; message: string }>(
        `/api/admin/bookings/${id}`,
        {
          method: 'PATCH',
          // ✅ PERUBAHAN TUGAS 2: Kirim currentStatus untuk Optimistic Locking
          body: { status: newStatus, currentStatus }
        }
      )

      // ✅ PERBAIKAN BUG: Refresh seluruh data dari server setelah sukses update.
      // Ini memastikan updatedAt dan field lain selalu sinkron dengan database.
      // Pesan sukses disimpan di variabel lokal dulu, karena fetchBooking() di bawah
      // akan me-reset successMessage.value di baris pertamanya.
      const message = response.message
      await fetchBooking(id)
      successMessage.value = message

      return message
    } catch (err: unknown) {
      console.error('Failed to update booking status:', err)
      if (err && typeof err === 'object' && 'statusMessage' in err) {
        error.value = (err as any).statusMessage || 'Gagal mengubah status booking.'
      } else {
        error.value = 'Gagal mengubah status booking.'
      }
      // ✅ PERUBAHAN TUGAS 2: Re-throw agar component bisa tangani 409 (auto-refresh)
      // error.value tetap diisi sebagai fallback pesan, tapi component yang
      // memutuskan apakah perlu refresh (hanya untuk 409).
      throw err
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