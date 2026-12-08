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
  { value: 'completed', label: 'Completed' }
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
  padding: 2rem;
  max-width: 1300px;
  margin: 0 auto;
}

.page-header { margin-bottom: 2rem; }

.page-header h1 {
  font-size: 1.8rem;
  color: #183d32;
  margin: 0.5rem 0;
}

.page-header p { color: #666; margin: 0; }

.header-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}

.back-button {
  display: inline-block;
  color: #38765c;
  text-decoration: none;
  font-weight: 600;
  margin-bottom: 1rem;
}

.back-button:hover { text-decoration: underline; }

/* [PERBAIKAN AGEN] Tombol create */
.btn-create {
  padding: 10px 18px;
  background: #183d32;
  color: white;
  border-radius: 8px;
  text-decoration: none;
  font-size: 13px;
  font-weight: 600;
  white-space: nowrap;
}

.btn-create:hover { background: #38765c; }

.filter-section {
  margin-bottom: 1.5rem;
  display: flex;
  align-items: center;
  gap: 1rem;
  flex-wrap: wrap;
}

.filter-section label { font-weight: 600; color: #333; }

.filter-section select,
.filter-section input {
  padding: 0.5rem 1rem;
  border: 1px solid #ddd;
  border-radius: 6px;
  font-size: 1rem;
  background: white;
}

.error-message {
  padding: 1rem;
  background: #fee;
  color: #c33;
  border-radius: 6px;
  border: 1px solid #fcc;
  margin-bottom: 1rem;
}

.loading-state, .empty-state {
  padding: 3rem;
  text-align: center;
  color: #666;
  background: #f9f9f9;
  border-radius: 8px;
  border: 1px dashed #ddd;
}

.table-container {
  overflow-x: auto;
  background: white;
  border-radius: 8px;
  box-shadow: 0 2px 8px rgba(0,0,0,0.05);
  border: 1px solid #eee;
}

.bookings-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.95rem;
}

.bookings-table th, .bookings-table td {
  padding: 1rem;
  text-align: left;
  border-bottom: 1px solid #eee;
}

.bookings-table th {
  background: #f8f9fa;
  font-weight: 600;
  color: #333;
  white-space: nowrap;
}

.bookings-table tr:last-child td { border-bottom: none; }
.bookings-table tr:hover { background: #f8f9fa; }

.code-cell {
  font-family: monospace;
  font-weight: 600;
  color: #183d32;
}

.guest-info { display: flex; flex-direction: column; }
.guest-info small { color: #888; font-size: 0.85rem; margin-top: 2px; }

.price-cell { font-weight: 600; color: #183d32; white-space: nowrap; }

.status-badge {
  display: inline-block;
  padding: 0.25rem 0.75rem;
  border-radius: 999px;
  font-size: 0.8rem;
  font-weight: 600;
  text-transform: capitalize;
}

.badge-pending { background: #fff3cd; color: #856404; }
.badge-confirmed { background: #d4edda; color: #155724; }
.badge-cancelled { background: #f8d7da; color: #721c24; }
.badge-completed { background: #d1ecf1; color: #0c5460; }

.booking-code-link {
  color: #38765c;
  text-decoration: none;
  font-weight: 600;
}

.booking-code-link:hover { color: #183d32; text-decoration: underline; }

/* [PERBAIKAN AGEN] Aksi per baris + pagination */
.row-actions { display: flex; gap: 8px; align-items: center; }

.btn-edit, .btn-delete {
  padding: 6px 10px;
  border-radius: 6px;
  font-size: 12px;
  font-weight: 600;
  text-decoration: none;
  cursor: pointer;
}

.btn-edit { background: #edf3ee; color: #183d32; }
.btn-delete { background: #fff0f0; color: #a52d2d; border: 1px solid #f0cccc; }
.btn-delete:disabled { opacity: 0.6; cursor: not-allowed; }

.pagination {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 12px;
  padding: 1rem;
  font-size: 13px;
  color: #556058;
}

.pagination button {
  padding: 6px 12px;
  border: 1px solid #dfe7df;
  background: white;
  border-radius: 6px;
  cursor: pointer;
}

.pagination button:disabled { opacity: 0.5; cursor: not-allowed; }
</style>
