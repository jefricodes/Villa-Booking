<script setup lang="ts">
definePageMeta({
  middleware: 'admin-auth',
})

import { ref, computed } from 'vue'
import { useAdminBookings } from '~/composables/useAdminBookings'
import { formatRupiah } from '~/utils/formatRupiah'
import type { BookingStatus } from '#shared/types/booking'
import type { BookingFilter } from '#shared/types/admin-booking'

// [PERBAIKAN AGEN] Filter reaktif → useFetch di composable otomatis refetch
const filter = ref<BookingFilter>({ status: 'all', q: '', page: 1, limit: 20 })
const searchInput = ref('')

const {
  bookings,
  isLoading,
  error,
  total,
  page,
  limit,
  fetchBookings,
  deleteBooking
} = useAdminBookings(filter)

const statusOptions: { value: BookingStatus | 'all'; label: string }[] = [
  { value: 'all', label: 'Semua Status' },
  { value: 'pending', label: 'Pending' },
  { value: 'confirmed', label: 'Confirmed' },
  { value: 'cancelled', label: 'Cancelled' },
  { value: 'completed', label: 'Completed' },
  // [PERBAIKAN AGEN #3] Admin bisa memfilter booking yang kedaluwarsa.
  { value: 'expired', label: 'Expired' }
]

const totalPages = computed(() => Math.max(1, Math.ceil(total.value / limit.value)))
const deletingId = ref<number | null>(null)
const actionError = ref('')

const formatStayDate = (dateStr: string) => {
  if (!dateStr) return '-'
  return new Date(`${dateStr}T00:00:00Z`).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC'
  })
}

const getStatusBadgeClass = (status: BookingStatus) => {
  switch (status) {
    case 'pending': return 'badge-pending'
    case 'confirmed': return 'badge-confirmed'
    case 'cancelled': return 'badge-cancelled'
    case 'completed': return 'badge-completed'
    // [PERBAIKAN AGEN #3] Tampilkan badge expired sama seperti cancelled.
    case 'expired': return 'badge-cancelled'
    default: return ''
  }
}

const getStatusLabel = (status: BookingStatus) =>
  typeof status === 'string' ? status.charAt(0).toUpperCase() + status.slice(1) : '-'

const changeStatus = (status: BookingStatus | 'all') => {
  actionError.value = ''
  fetchBookings({ status, page: 1 })
}

let searchTimer: ReturnType<typeof setTimeout> | undefined
const onSearchInput = () => {
  clearTimeout(searchTimer)
  searchTimer = setTimeout(() => {
    fetchBookings({ q: searchInput.value.trim(), page: 1 })
  }, 300)
}

const goToPage = (next: number) => {
  if (next < 1 || next > totalPages.value) return
  fetchBookings({ page: next })
}

// [PERBAIKAN AGEN] Hapus booking dengan konfirmasi; booking aktif perlu force
const handleDelete = async (id: number, code: string, status: BookingStatus) => {
  if (!confirm(`Hapus booking ${code}? Tindakan ini permanen.`)) return

  deletingId.value = id
  actionError.value = ''
  try {
    const needsForce = ['confirmed', 'completed'].includes(status)
    await deleteBooking(id, needsForce)
  } catch (err: any) {
    actionError.value = err.data?.statusMessage || err.statusMessage || 'Gagal menghapus booking.'
  } finally {
    deletingId.value = null
  }
}
</script>

<template>
  <div class="admin-bookings-page">
    <!-- HEADER -->
    <div class="page-header">
      <NuxtLink to="/admin" class="back-button">← Dashboard</NuxtLink>
      <div class="header-row">
        <div>
          <h1>Manage Bookings</h1>
          <p>Daftar semua reservasi yang masuk ke sistem.</p>
        </div>
        <!-- [PERBAIKAN AGEN] CREATE booking -->
        <NuxtLink to="/admin/bookings/new" class="btn-create">+ Buat Booking</NuxtLink>
      </div>
    </div>

    <!-- FILTER & SEARCH -->
    <div class="filter-section">
      <label for="status-filter">Filter Status:</label>
      <select
        id="status-filter"
        :value="filter.status"
        :disabled="isLoading"
        @change="changeStatus(($event.target as HTMLSelectElement).value as BookingStatus | 'all')"
      >
        <option v-for="opt in statusOptions" :key="opt.value" :value="opt.value">
          {{ opt.label }}
        </option>
      </select>

      <label for="booking-search">Cari:</label>
      <input
        id="booking-search"
        v-model="searchInput"
        type="search"
        placeholder="Kode / nama / telepon / villa"
        :disabled="isLoading"
        @input="onSearchInput"
      />
    </div>

    <div v-if="actionError" class="error-message" role="alert">{{ actionError }}</div>

    <!-- ERROR STATE -->
    <div v-if="error" class="error-message">{{ error }}</div>

    <!-- LOADING STATE -->
    <div v-else-if="isLoading && bookings.length === 0" class="loading-state">
      Memuat data booking...
    </div>

    <!-- EMPTY STATE -->
    <div v-else-if="bookings.length === 0" class="empty-state">
      <p>📭 Tidak ada booking ditemukan untuk filter ini.</p>
    </div>

    <!-- TABLE -->
    <div v-else class="table-container">
      <table class="bookings-table">
        <thead>
          <tr>
            <th>Kode Booking</th>
            <th>Nama Tamu</th>
            <th>Villa</th>
            <th>Check-in</th>
            <th>Check-out</th>
            <th>Quote / Malam</th>
            <th>Total Harga</th>
            <th>Status</th>
            <th>Aksi</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="booking in bookings" :key="booking.id">
            <td class="code-cell">
              <NuxtLink :to="`/admin/bookings/${booking.id}`" class="booking-code-link">
                {{ booking.bookingCode }}
              </NuxtLink>
            </td>
            <td>
              <div class="guest-info">
                <strong>{{ booking.guestName }}</strong>
                <small>{{ booking.guestPhone }}</small>
              </div>
            </td>
            <td>{{ booking.villaName }}</td>
            <td>{{ formatStayDate(booking.checkIn) }}</td>
            <td>{{ formatStayDate(booking.checkOut) }}</td>
            <td class="price-cell">{{ formatRupiah(booking.quotedPricePerNight ?? 0) }}</td>
            <td class="price-cell">{{ formatRupiah(booking.totalPrice) }}</td>
            <td>
              <span :class="['status-badge', getStatusBadgeClass(booking.status)]">
                {{ getStatusLabel(booking.status) }}
              </span>
            </td>
            <td>
              <div class="row-actions">
                <NuxtLink :to="`/admin/bookings/${booking.id}`" class="btn-edit">Ubah</NuxtLink>
                <button
                  type="button"
                  class="btn-delete"
                  :disabled="deletingId === booking.id"
                  @click="handleDelete(booking.id, booking.bookingCode, booking.status)"
                >
                  {{ deletingId === booking.id ? '...' : 'Hapus' }}
                </button>
              </div>
            </td>
          </tr>
        </tbody>
      </table>

      <!-- [PERBAIKAN AGEN] Pagination -->
      <div class="pagination">
        <button type="button" :disabled="page <= 1 || isLoading" @click="goToPage(page - 1)">
          ← Prev
        </button>
        <span>Halaman {{ page }} / {{ totalPages }} ({{ total }} booking)</span>
        <button type="button" :disabled="page >= totalPages || isLoading" @click="goToPage(page + 1)">
          Next →
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.admin-bookings-page {
  max-width: 1300px;
  margin: 0 auto;
  padding: clamp(24px, 4vw, 40px) var(--gutter, 24px);
}

.page-header {
  margin-bottom: clamp(20px, 3vw, 28px);
}

.back-button {
  display: inline-flex;
  align-items: center;
  min-height: 36px;
  margin-bottom: 12px;
  padding: 6px 13px;
  color: var(--color-primary, #1b3a31);
  background: var(--color-surface, #fffdf9);
  border: 1px solid var(--color-line, #e5e5da);
  border-radius: var(--radius-pill, 999px);
  text-decoration: none;
  font-size: 12.5px;
  font-weight: 600;
  transition: border-color var(--duration, 0.28s) var(--ease, ease),
    background var(--duration, 0.28s) var(--ease, ease);
}

.back-button:hover {
  background: var(--color-sage, #edf1e9);
  border-color: var(--color-primary, #1b3a31);
}

.header-row {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 16px;
}

.page-header h1 {
  margin: 0 0 6px;
  color: var(--color-primary, #1b3a31);
  font-family: var(--font-display, Georgia, serif);
  font-size: clamp(28px, 4vw, 34px);
  font-weight: 500;
  line-height: 1.1;
  letter-spacing: -0.02em;
}

.page-header p {
  margin: 0;
  color: var(--color-muted, #6b766f);
  font-size: 14px;
}

.btn-create {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 44px;
  padding: 11px 18px;
  background: var(--color-primary, #1b3a31);
  color: #fff;
  border-radius: var(--radius-pill, 999px);
  text-decoration: none;
  font-size: 13px;
  font-weight: 600;
  white-space: nowrap;
  box-shadow: 0 12px 24px -16px rgba(18, 40, 32, 0.7);
  transition: background var(--duration, 0.28s) var(--ease, ease),
    transform var(--duration, 0.28s) var(--ease, ease);
}

.btn-create:hover {
  background: var(--color-primary-deep, #122820);
  transform: translateY(-1px);
}

.filter-section {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px 14px;
  margin-bottom: 20px;
  padding: 14px 16px;
  background: var(--color-surface, #fffdf9);
  border: 1px solid var(--color-line, #e5e5da);
  border-radius: var(--radius-md, 18px);
}

.filter-section label {
  color: var(--color-primary, #1b3a31);
  font-size: 12.5px;
  font-weight: 600;
}

.filter-section select,
.filter-section input {
  min-height: 42px;
  padding: 10px 14px;
  border: 1px solid #dfe0d5;
  border-radius: 10px;
  font-size: 14px;
  background: #fffefb;
  outline: none;
  transition: border-color var(--duration, 0.28s) var(--ease, ease),
    box-shadow var(--duration, 0.28s) var(--ease, ease);
}

.filter-section select:focus,
.filter-section input:focus {
  border-color: #6f8f7e;
  box-shadow: 0 0 0 3px rgba(27, 58, 49, 0.12);
}

.filter-section input[type="search"] {
  flex: 1;
  min-width: 220px;
}

.error-message {
  margin-bottom: 16px;
  padding: 12px 16px;
  background: #fff0f0;
  color: var(--color-danger, #a8322a);
  border: 1px solid #f0cccc;
  border-radius: var(--radius-sm, 12px);
  font-size: 13.5px;
  line-height: 1.6;
}

.loading-state,
.empty-state {
  padding: 48px 24px;
  text-align: center;
  color: var(--color-muted, #6b766f);
  background: var(--color-surface, #fffdf9);
  border: 1px dashed var(--color-line-strong, #d3d5c8);
  border-radius: var(--radius-md, 18px);
}

.loading-state {
  animation: pulse 1.4s ease-in-out infinite;
}

.empty-state p {
  margin: 0;
}

.table-container {
  overflow-x: auto;
  background: var(--color-surface, #fffdf9);
  border: 1px solid var(--color-line, #e5e5da);
  border-radius: var(--radius-md, 18px);
  box-shadow: var(--shadow-sm, 0 1px 2px rgba(31, 43, 37, 0.05));
}

.bookings-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13.5px;
}

.bookings-table th,
.bookings-table td {
  padding: 14px 16px;
  text-align: left;
  vertical-align: middle;
  border-bottom: 1px solid var(--color-line, #e5e5da);
}

.bookings-table th {
  background: #f3f2ea;
  color: var(--color-primary, #1b3a31);
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  white-space: nowrap;
}

.bookings-table tbody tr {
  transition: background var(--duration, 0.28s) var(--ease, ease);
}

.bookings-table tbody tr:hover {
  background: #faf8f2;
}

.bookings-table tr:last-child td {
  border-bottom: none;
}

.code-cell {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-weight: 600;
  color: var(--color-primary, #1b3a31);
  font-size: 12.5px;
}

.guest-info {
  display: flex;
  flex-direction: column;
}

.guest-info strong {
  color: var(--color-text, #1f2b25);
  font-weight: 600;
}

.guest-info small {
  margin-top: 2px;
  color: var(--color-muted, #6b766f);
  font-size: 12px;
}

.price-cell {
  font-weight: 600;
  color: var(--color-primary, #1b3a31);
  white-space: nowrap;
}

.status-badge {
  display: inline-block;
  padding: 4px 10px;
  border-radius: var(--radius-pill, 999px);
  font-size: 11px;
  font-weight: 700;
  text-transform: capitalize;
  white-space: nowrap;
}

.badge-pending { background: #fdf3d8; color: #8a6514; }
.badge-confirmed { background: #e5f4e9; color: #226b45; }
.badge-cancelled { background: #fdecec; color: #a8322a; }
.badge-completed { background: #e8eff5; color: #2f5d7a; }

.booking-code-link {
  color: #7d6a50;
  text-decoration: none;
  font-weight: 700;
}

.booking-code-link:hover {
  color: var(--color-primary, #1b3a31);
  text-decoration: underline;
}

.row-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
}

.btn-edit,
.btn-delete {
  padding: 6px 11px;
  border: 1px solid transparent;
  border-radius: 8px;
  font-size: 11.5px;
  font-weight: 600;
  text-decoration: none;
  cursor: pointer;
  transition: background var(--duration, 0.28s) var(--ease, ease);
}

.btn-edit {
  background: var(--color-sage, #edf1e9);
  color: var(--color-primary, #1b3a31);
}

.btn-edit:hover {
  background: #dfe8db;
}

.btn-delete {
  background: #fff0f0;
  color: var(--color-danger, #a8322a);
  border-color: #f0cccc;
}

.btn-delete:hover:not(:disabled) {
  background: #fbe3e3;
}

.btn-delete:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.pagination {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 10px;
  padding: 14px 16px;
  border-top: 1px solid var(--color-line, #e5e5da);
  font-size: 12.5px;
  color: var(--color-muted, #6b766f);
}

.pagination button {
  min-height: 36px;
  padding: 6px 14px;
  border: 1px solid var(--color-line-strong, #d3d5c8);
  background: var(--color-surface, #fffdf9);
  color: var(--color-primary, #1b3a31);
  border-radius: var(--radius-pill, 999px);
  font-size: 12.5px;
  font-weight: 600;
  cursor: pointer;
  transition: background var(--duration, 0.28s) var(--ease, ease);
}

.pagination button:hover:not(:disabled) {
  background: var(--color-sage, #edf1e9);
}

.pagination button:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

@keyframes pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.55; }
}

@media (max-width: 640px) {
  .header-row {
    align-items: flex-start;
  }

  .filter-section input[type="search"] {
    width: 100%;
    min-width: 0;
  }

  .pagination {
    justify-content: center;
  }
}
</style>
