// app/composables/useAdminVillas.ts
import type {
  AdminVilla,
  AdminVillaCreatePayload,
  AdminVillaStats,
  AdminVillaUpdatePayload
} from '#shared/types/admin-villa'

/**
 * [PERBAIKAN AGEN DASHBOARD VILLA] Composable pengelola villa:
 * - tetap mengekspor API lama (villas, pending, error, refresh, updateVilla);
 * - [BARU] stats ringkasan untuk kartu dashboard;
 * - [BARU] createVilla & deleteVilla untuk CRUD lengkap.
 */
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

  // [PERBAIKAN AGEN] Ringkasan untuk kartu dashboard
  const stats = computed<AdminVillaStats>(() => {
    const list = villas.value
    const active = list.filter((v) => v.isActive === 1).length
    const totalCapacity = list.reduce((sum, v) => sum + (v.capacity || 0), 0)
    const averagePrice = list.length
      ? Math.round(list.reduce((sum, v) => sum + (v.pricePerNight || 0), 0) / list.length)
      : 0

    return {
      total: list.length,
      active,
      inactive: list.length - active,
      totalCapacity,
      averagePrice
    }
  })

  /** Satu fungsi reusable untuk semua mutation admin villa */
  async function updateVilla(id: number, payload: AdminVillaUpdatePayload) {
    await $fetch(`/api/admin/villas/${id}`, {
      method: 'PATCH',
      body: payload
    })

    await refresh()
  }

  // [PERBAIKAN AGEN] Create villa via endpoint admin yang sudah ada
  async function createVilla(payload: AdminVillaCreatePayload) {
    const result = await $fetch<{ success: true; message: string; data: AdminVilla }>(
      '/api/villas',
      { method: 'POST', body: payload }
    )
    await refresh()
    return result
  }

  // [PERBAIKAN AGEN] Delete villa (endpoint sudah ada guard booking)
  async function deleteVilla(id: number) {
    const result = await $fetch<{ success: true; message: string; data: { id: number } }>(
      `/api/villas/${id}`,
      { method: 'DELETE' }
    )
    await refresh()
    return result
  }

  return {
    villas,
    stats,
    pending,
    error,
    refresh,
    updateVilla,
    createVilla,
    deleteVilla
  }
}
