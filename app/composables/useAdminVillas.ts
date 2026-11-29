// app/composables/useAdminVillas.ts
import type { AdminVilla } from '#shared/types/admin-villa'

export function useAdminVillas() {
  const {
    data: response,
    pending,
    error,
    refresh
  } = useFetch<{
    success: boolean
    count: number
    data: AdminVilla[]
  }>('/api/admin/villas', {
    key: 'admin-villas',
    default: () => ({ success: true, count: 0, data: [] })
  })

  const villas = computed<AdminVilla[]>(() => response.value?.data ?? [])

  // ✅ Satu fungsi reusable untuk semua mutation admin villa
  async function updateVilla(
    id: number,
    payload: { pricePerNight?: number; isActive?: number }
  ) {
    await $fetch(`/api/admin/villas/${id}`, {
      method: 'PATCH',
      body: payload
    })

    // ✅ Refresh data dari server agar UI sinkron dengan DB
    await refresh()
  }

  return {
    villas,
    pending,
    error,
    refresh,
    updateVilla
  }
}