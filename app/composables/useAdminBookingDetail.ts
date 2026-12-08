import type {
  AdminBookingDetail,
  AdminBookingDetailResponse,
  AdminBookingDeleteResponse,
  AdminBookingMutationResponse,
  AdminBookingUpdateRequest
} from '#shared/types/admin-booking'
import type { BookingStatus } from '#shared/types/booking'

/**
 * [PERBAIKAN AGEN] Composable detail booking:
 * - [BARU] isFetching & isSaving dipisah (dulu satu isLoading sehingga
 *   seluruh detail hilang saat admin menyimpan perubahan);
 * - [BARU] updateBooking untuk mengubah seluruh data, updateStatus tetap dipertahankan
 *   sebagai wrapper agar kode lama tidak rusak;
 * - [BARU] deleteBooking.
 */
function getApiMessage(err: unknown, fallback: string): string {
  if (!err || typeof err !== 'object') return fallback
  const e = err as {
    data?: { statusMessage?: string; message?: string }
    statusMessage?: string
    message?: string
  }
  return e.data?.statusMessage ?? e.data?.message ?? e.statusMessage ?? e.message ?? fallback
}

export function useAdminBookingDetail() {
  const booking = ref<AdminBookingDetail | null>(null)
  const isFetching = ref(false)
  const isSaving = ref(false)
  const error = ref<string | null>(null)
  const successMessage = ref<string | null>(null)

  const fetchBooking = async (id: number) => {
    isFetching.value = true
    error.value = null
    successMessage.value = null
    booking.value = null

    try {
      const response = await $fetch<AdminBookingDetailResponse>(
        `/api/admin/bookings/${id}`
      )
      booking.value = response.data
    } catch (err: unknown) {
      error.value = getApiMessage(err, 'Gagal memuat detail booking. Silakan refresh halaman.')
      throw err
    } finally {
      isFetching.value = false
    }
  }

  const updateBooking = async (id: number, payload: AdminBookingUpdateRequest) => {
    isSaving.value = true
    error.value = null
    successMessage.value = null

    try {
      const response = await $fetch<AdminBookingMutationResponse>(
        `/api/admin/bookings/${id}`,
        { method: 'PATCH', body: payload }
      )

      // [PERBAIKAN AGEN PRODUKSI] Refetch gagal tidak boleh dilaporkan sebagai
      // gagal simpan (data sudah ter-commit). Biarkan admin refresh manual.
      try {
        await fetchBooking(id)
      } catch {
        // sudah tersimpan; abaikan kegagalan refresh
      }
      successMessage.value = response.message
      return response
    } catch (err: unknown) {
      error.value = getApiMessage(err, 'Gagal menyimpan perubahan booking.')
      throw err
    } finally {
      isSaving.value = false
    }
  }

  /** Wrapper kompatibel dengan halaman lama (ubah status saja). */
  const updateStatus = async (
    id: number,
    newStatus: BookingStatus,
    currentStatus: BookingStatus
  ) => {
    const response = await updateBooking(id, { status: newStatus, currentStatus })
    return response.message
  }

  const deleteBooking = async (id: number, force = false) => {
    isSaving.value = true
    error.value = null

    try {
      const response = await $fetch<AdminBookingDeleteResponse>(
        `/api/admin/bookings/${id}${force ? '?force=1' : ''}`,
        { method: 'DELETE' }
      )
      return response
    } catch (err: unknown) {
      error.value = getApiMessage(err, 'Gagal menghapus booking.')
      throw err
    } finally {
      isSaving.value = false
    }
  }

  return {
    booking,
    isFetching,
    isSaving,
    error,
    successMessage,
    fetchBooking,
    updateBooking,
    updateStatus,
    deleteBooking
  }
}
