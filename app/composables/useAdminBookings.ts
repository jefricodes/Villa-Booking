import type {
  AdminBookingsResponse,
  AdminBookingCreateRequest,
  AdminBookingDeleteResponse,
  AdminBookingDetail,
  BookingFilter
} from '#shared/types/admin-booking'

/**
 * [PERBAIKAN AGEN] Composable list booking admin:
 * - pakai useFetch + key/query reaktif (SSR mendapat cookie via useRequestFetch,
 *   tidak lagi fetch setelah hydration saja);
 * - filter/q/page mengubah query secara reaktif;
 * - [BARU] createBooking & deleteBooking untuk CRUD admin.
 */
export function useAdminBookings(
  filter: Ref<BookingFilter> = ref<BookingFilter>({ status: 'all' })
) {

  const query = computed(() => ({
    ...(filter.value.status && filter.value.status !== 'all'
      ? { status: filter.value.status }
      : {}),
    ...(filter.value.q ? { q: filter.value.q } : {}),
    page: filter.value.page ?? 1,
    limit: filter.value.limit ?? 20
  }))

  const {
    data: response,
    pending,
    error,
    refresh
  } = useFetch<AdminBookingsResponse>('/api/admin/bookings', {
    key: 'admin-bookings',
    query,
    default: () => ({
      success: true as const,
      count: 0,
      total: 0,
      page: 1,
      limit: 20,
      data: []
    })
  })

  const bookings = computed(() => response.value?.data ?? [])
  const total = computed(() => response.value?.total ?? 0)
  const page = computed(() => response.value?.page ?? filter.value.page ?? 1)
  const limit = computed(() => response.value?.limit ?? filter.value.limit ?? 20)
  const errorMessage = computed(() =>
    error.value ? 'Gagal memuat data booking. Silakan refresh halaman.' : null
  )

  /** Kompatibel dengan pemanggil lama: fetchBookings({ status }) */
  const fetchBookings = async (next?: BookingFilter) => {
    if (next) {
      filter.value = { ...filter.value, ...next }
    } else {
      await refresh()
    }
  }

  const createBooking = async (payload: AdminBookingCreateRequest) => {
    const result = await $fetch<{
      success: true
      message: string
      data: AdminBookingDetail
    }>('/api/admin/bookings', {
      method: 'POST',
      body: payload
    })
    await refresh()
    return result
  }

  const deleteBooking = async (id: number, force = false) => {
    const result = await $fetch<AdminBookingDeleteResponse>(
      `/api/admin/bookings/${id}${force ? '?force=1' : ''}`,
      { method: 'DELETE' }
    )
    await refresh()
    return result
  }

  return {
    bookings,
    isLoading: pending,
    error: errorMessage,
    filter,
    total,
    page,
    limit,
    fetchBookings,
    refresh,
    createBooking,
    deleteBooking
  }
}
