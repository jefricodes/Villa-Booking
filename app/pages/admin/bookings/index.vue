
<script setup lang="ts">
definePageMeta({
  middleware: 'admin-auth',
})
import { ref, onMounted, watch } from 'vue'
import { useAdminBookings } from '~/composables/useAdminBookings'
import { formatRupiah } from '~/utils/formatRupiah'
import type { BookingStatus } from '#shared/types/booking'

// ======================================
// 1. STATE & COMPOSABLE
// ======================================
const { bookings, isLoading, error, fetchBookings } = useAdminBookings()

const selectedStatus = ref<BookingStatus | 'all'>('all')

const statusOptions = [
  { value: 'all', label: 'Semua Status' },
  { value: 'pending', label: 'Pending' },
  { value: 'confirmed', label: 'Confirmed' },
  { value: 'cancelled', label: 'Cancelled' },
  { value: 'completed', label: 'Completed' }
]

// ======================================
// 2. METHODS & HELPERS
// ======================================
// ✅ PERUBAHAN TUGAS 1: Formatter untuk tanggal menginap (check-in/out)
const formatStayDate = (dateStr: string) => {
  if (!dateStr) return '-'
  const utcDateStr = `${dateStr}T00:00:00Z`
  return new Date(utcDateStr).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC'
  })
}

// ✅ PERUBAHAN TUGAS 1: Formatter untuk timestamp (createdAt/updatedAt)
// Menampilkan tanggal + jam, tetap pakai UTC agar konsisten
const formatTimestamp = (dateStr: string) => {
  if (!dateStr) return '-'
  return new Date(dateStr).toLocaleString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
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

const getStatusLabel = (status: BookingStatus) => {
  return status.charAt(0).toUpperCase() + status.slice(1)
}

// ======================================
// 3. WATCHERS & LIFECYCLE
// ======================================
watch(selectedStatus, (newStatus) => {
  fetchBookings({ status: newStatus })
})

onMounted(() => {
  fetchBookings({ status: 'all' })
})
</script>

<template>
  <div class="admin-bookings-page">
    <!-- HEADER -->
    <div class="page-header">
      <NuxtLink to="/admin" class="back-button">
        ← Dashboard
      </NuxtLink>
      <h1>Manage Bookings</h1>
      <p>Daftar semua reservasi yang masuk ke sistem.</p>
    </div>

    <!-- FILTER -->
    <div class="filter-section">
      <label for="status-filter">Filter Status:</label>
      <select
        id="status-filter"
        v-model="selectedStatus"
        :disabled="isLoading"
      >
        <option v-for="opt in statusOptions" :key="opt.value" :value="opt.value">
          {{ opt.label }}
        </option>
      </select>
    </div>

    <!-- ERROR STATE -->
    <div v-if="error" class="error-message">
      {{ error }}
    </div>

    <!-- LOADING STATE -->
    <div v-else-if="isLoading" class="loading-state">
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
            <th>Total Harga</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="booking in bookings" :key="booking.id">
            <td class="code-cell">
              <NuxtLink :to="`/admin/bookings/${booking.id}`" class="booking-code-link">{{ booking.bookingCode }}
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
            <td class="price-cell">{{ formatRupiah(booking.totalPrice) }}</td>
            <td>
              <span :class="['status-badge', getStatusBadgeClass(booking.status)]">
                {{ getStatusLabel(booking.status) }}
              </span>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<style scoped>
.admin-bookings-page {
  padding: 2rem;
  max-width: 1200px;
  margin: 0 auto;
}

.page-header {
  margin-bottom: 2rem;
}

.page-header h1 {
  font-size: 1.8rem;
  color: #183d32;
  margin: 0.5rem 0;
}

.page-header p {
  color: #666;
  margin: 0;
}

.back-button {
  display: inline-block;
  color: #38765c;
  text-decoration: none;
  font-weight: 600;
  margin-bottom: 1rem;
}

.back-button:hover {
  text-decoration: underline;
}

.filter-section {
  margin-bottom: 1.5rem;
  display: flex;
  align-items: center;
  gap: 1rem;
}

.filter-section label {
  font-weight: 600;
  color: #333;
}

.filter-section select {
  padding: 0.5rem 1rem;
  border: 1px solid #ddd;
  border-radius: 6px;
  font-size: 1rem;
  background: white;
  cursor: pointer;
}

.filter-section select:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.error-message {
  padding: 1rem;
  background: #fee;
  color: #c33;
  border-radius: 6px;
  border: 1px solid #fcc;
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

.bookings-table tr:last-child td {
  border-bottom: none;
}

.bookings-table tr:hover {
  background: #f8f9fa;
}

.code-cell {
  font-family: monospace;
  font-weight: 600;
  color: #183d32;
}

.guest-info {
  display: flex;
  flex-direction: column;
}

.guest-info small {
  color: #888;
  font-size: 0.85rem;
  margin-top: 2px;
}

.price-cell {
  font-weight: 600;
  color: #183d32;
  white-space: nowrap;
}

.status-badge {
  display: inline-block;
  padding: 0.25rem 0.75rem;
  border-radius: 999px;
  font-size: 0.8rem;
  font-weight: 600;
  text-transform: capitalize;
}

.badge-pending {
  background: #fff3cd;
  color: #856404;
}

.badge-confirmed {
  background: #d4edda;
  color: #155724;
}

.badge-cancelled {
  background: #f8d7da;
  color: #721c24;
}

.badge-completed {
  background: #d1ecf1;
  color: #0c5460;
}

/* ✅ PERUBAHAN TUGAS 1: Style untuk link booking code */
.booking-code-link {
  color: #38765c;
  text-decoration: none;
  font-weight: 600;
  transition: color 0.2s;
}

.booking-code-link:hover {
  color: #183d32;
  text-decoration: underline;
}
</style>