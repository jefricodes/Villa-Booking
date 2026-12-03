<script setup lang="ts">
definePageMeta({
  middleware: 'admin-auth',
})

import { useRoute } from 'vue-router'
import { useAdminBookingDetail } from '~/composables/useAdminBookingDetail'
import { formatRupiah } from '~/utils/formatRupiah'
import type { BookingStatus } from '#shared/types/booking'

// ======================================
// ✅ PERUBAHAN PR #6: 1. STATE & COMPOSABLE
// ======================================
const route = useRoute()
// ✅ PERUBAHAN PR #7: Tambah updateStatus dan state untuk pesan sukses
const { booking, isLoading, error, fetchBooking, updateStatus } = useAdminBookingDetail()
const successMessage = ref<string | null>(null)
const selectedStatus = ref<BookingStatus | null>(null)

// ✅ PERUBAHAN PR #6: Ambil ID dari URL dan fetch data
const bookingId = Number(route.params.id)

// ✅ PERUBAHAN PR #6: Handle ID invalid di frontend
const isInvalidId = isNaN(bookingId) || bookingId <= 0

onMounted(() => {
  if (isInvalidId) {
    // ✅ PERUBAHAN PR #6: Set error message untuk ID invalid
    error.value = 'ID booking tidak valid. Harus berupa angka positif.'
  } else {
    fetchBooking(bookingId)
  }
})

// ======================================
// ✅ PERUBAHAN PR #6: 2. METHODS & HELPERS
// ======================================

// ✅ PERUBAHAN PR #6: Format tanggal (sama pattern dengan index.vue)
const formatDate = (dateStr: string) => {
  if (!dateStr) return '-'
  const utcDateStr = `${dateStr}T00:00:00Z`
  return new Date(utcDateStr).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC'
  })
}

// ✅ PERUBAHAN PR #6: Badge status (sama pattern dengan index.vue)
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
// ✅ PERUBAHAN PR #7: Handle perubahan status
// ======================================
const handleStatusChange = async () => {
  if (!selectedStatus.value || !booking.value) return

  // Konfirmasi sederhana sebelum mengubah data penting
  const isConfirmed = confirm(
    `Apakah Anda yakin ingin mengubah status dari '${booking.value.status}' menjadi '${selectedStatus.value}'?`
  )

  if (!isConfirmed) return

  successMessage.value = null
  error.value = null

  const message = await updateStatus(selectedStatus.value)
  
  if (message) {
    successMessage.value = message
    // Reset selected status ke status baru
    selectedStatus.value = booking.value.status 
  }
}
</script>

<template>
  <div class="admin-bookings-page">
    <!-- ✅ PERUBAHAN PR #6: HEADER -->
    <div class="page-header">
      <!-- ✅ PERUBAHAN PR #6: Tombol back ke list -->
      <NuxtLink to="/admin/bookings" class="back-button">
        ← Kembali ke List Booking
      </NuxtLink>
      <h1>Detail Booking</h1>
      <p>Informasi lengkap reservasi tamu.</p>
    </div>

    <!-- ✅ PERUBAHAN PR #6: ERROR STATE -->
    <div v-if="error" class="error-message">
      {{ error }}
    </div>

    <!-- ✅ PERUBAHAN PR #6: LOADING STATE -->
    <div v-else-if="isLoading" class="loading-state">
      Memuat detail booking...
    </div>

    <!-- ✅ PERUBAHAN PR #6: DETAIL CONTENT -->
    <div v-else-if="booking" class="detail-container">
      <!-- Header dengan kode booking & badge status -->
      <div class="detail-header">
        <div class="booking-code">
          <span class="code-label">Kode Booking:</span>
          <span class="code-value">{{ booking.bookingCode }}</span>
        </div>
        <span :class="['status-badge', getStatusBadgeClass(booking.status)]">
          {{ getStatusLabel(booking.status) }}
        </span>
      </div>

      <!-- Grid 2 kolom: Info Tamu & Info Villa -->
      <div class="detail-grid">
        <!-- Kolom Kiri: Info Tamu -->
        <div class="detail-section">
          <h3 class="section-title">👤 Informasi Tamu</h3>
          <div class="info-row">
            <span class="info-label">Nama</span>
            <span class="info-value">{{ booking.guestName }}</span>
          </div>
          <div class="info-row">
            <span class="info-label">Email</span>
            <span class="info-value">{{ booking.guestEmail || '-' }}</span>
          </div>
          <div class="info-row">
            <span class="info-label">Telepon</span>
            <span class="info-value">{{ booking.guestPhone }}</span>
          </div>
          <div class="info-row">
            <span class="info-label">Jumlah Tamu</span>
            <span class="info-value">{{ booking.guestCount }} orang</span>
          </div>
        </div>

        <!-- Kolom Kanan: Info Villa & Tanggal -->
        <div class="detail-section">
          <h3 class="section-title">🏡 Informasi Villa</h3>
          <div class="info-row">
            <span class="info-label">Nama Villa</span>
            <span class="info-value">{{ booking.villaName }}</span>
          </div>
          <div class="info-row">
            <span class="info-label">Check-in</span>
            <span class="info-value">{{ formatDate(booking.checkIn) }}</span>
          </div>
          <div class="info-row">
            <span class="info-label">Check-out</span>
            <span class="info-value">{{ formatDate(booking.checkOut) }}</span>
          </div>
        </div>
      </div>

      <!-- Bagian Bawah: Pembayaran & Catatan -->
      <div class="detail-bottom">
        <!-- Info Pembayaran -->
        <div class="detail-section payment-section">
          <h3 class="section-title">💰 Informasi Pembayaran</h3>
          <div class="info-row">
            <span class="info-label">Harga per Malam</span>
            <span class="info-value">{{ formatRupiah(booking.quotedPricePerNight) }}</span>
          </div>
          <div class="info-row total-row">
            <span class="info-label">Total Harga</span>
            <span class="info-value total-value">{{ formatRupiah(booking.totalPrice) }}</span>
          </div>
        </div>

        <!-- Catatan Khusus -->
        <div class="detail-section">
          <h3 class="section-title">📝 Catatan Khusus</h3>
          <div class="special-request-box">
            {{ booking.specialRequest || 'Tidak ada catatan khusus dari tamu.' }}
          </div>
        </div>
      </div>

      <!-- Info Metadata -->
      <div class="detail-meta">
        <span>Dibuat: {{ formatDate(booking.createdAt) }}</span>
        <span>Diperbarui: {{ formatDate(booking.updatedAt) }}</span>
      </div>
            <!-- ✅ PERUBAHAN PR #7: Section Aksi Admin -->
      <div class="detail-section admin-action-section">
        <h3 class="section-title">⚙️ Aksi Admin</h3>
        
        <!-- Pesan Sukses -->
        <div v-if="successMessage" class="success-message">
          {{ successMessage }}
        </div>

        <div class="action-row">
          <div class="action-input-group">
            <label for="status-select" class="info-label">Ubah Status Menjadi:</label>
            <select 
              id="status-select" 
              v-model="selectedStatus" 
              class="status-select"
              :disabled="isLoading"
            >
              <option value="" disabled>Pilih status baru...</option>
              <option value="pending">Pending</option>
              <option value="confirmed">Confirmed</option>
              <option value="completed">Completed</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </div>
          
          <button 
            @click="handleStatusChange" 
            :disabled="isLoading || !selectedStatus"
            class="btn btn-primary"
          >
            {{ isLoading ? 'Menyimpan...' : 'Simpan Perubahan' }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* ✅ PERUBAHAN PR #6: Style konsisten dengan index.vue */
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

/* ✅ PERUBAHAN PR #6: Style baru untuk detail page */
.detail-container {
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
}

.detail-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 1.5rem;
  background: white;
  border-radius: 8px;
  border: 1px solid #eee;
  box-shadow: 0 2px 8px rgba(0,0,0,0.05);
}

.booking-code {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.code-label {
  color: #666;
  font-size: 0.9rem;
}

.code-value {
  font-family: monospace;
  font-weight: 600;
  color: #183d32;
  font-size: 1.1rem;
}

.detail-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1.5rem;
}

@media (max-width: 768px) {
  .detail-grid {
    grid-template-columns: 1fr;
  }
}

.detail-section {
  background: white;
  padding: 1.5rem;
  border-radius: 8px;
  border: 1px solid #eee;
  box-shadow: 0 2px 8px rgba(0,0,0,0.05);
}

.section-title {
  margin: 0 0 1rem 0;
  font-size: 1.1rem;
  color: #183d32;
  padding-bottom: 0.75rem;
  border-bottom: 2px solid #e9eee9;
}

.info-row {
  display: flex;
  justify-content: space-between;
  padding: 0.75rem 0;
  border-bottom: 1px solid #f0f0f0;
}

.info-row:last-child {
  border-bottom: none;
}

.info-label {
  color: #666;
  font-size: 0.9rem;
}

.info-value {
  font-weight: 600;
  color: #333;
  text-align: right;
}

.total-row {
  margin-top: 0.5rem;
  padding-top: 1rem;
  border-top: 2px solid #e9eee9;
}

.total-value {
  font-size: 1.2rem;
  color: #183d32;
}

.detail-bottom {
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
}

.payment-section {
  background: #f8f9fa;
}

.special-request-box {
  padding: 1rem;
  background: #f8f9fa;
  border-radius: 6px;
  color: #555;
  font-style: italic;
  min-height: 60px;
}

.detail-meta {
  display: flex;
  justify-content: space-between;
  padding: 1rem;
  background: #f8f9fa;
  border-radius: 6px;
  font-size: 0.85rem;
  color: #888;
}

/* ✅ PERUBAHAN PR #6: Reuse style dari index.vue */
.error-message {
  padding: 1rem;
  background: #fee;
  color: #c33;
  border-radius: 6px;
  border: 1px solid #fcc;
}

.loading-state {
  padding: 3rem;
  text-align: center;
  color: #666;
  background: #f9f9f9;
  border-radius: 8px;
  border: 1px dashed #ddd;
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

/* ✅ PERUBAHAN PR #7: Style untuk Aksi Admin */
.admin-action-section {
  border-left: 4px solid #38765c;
}

.action-row {
  display: flex;
  gap: 1rem;
  align-items: flex-end;
  flex-wrap: wrap;
}

.action-input-group {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  min-width: 200px;
}

.status-select {
  padding: 0.75rem;
  border: 1px solid #ddd;
  border-radius: 6px;
  font-size: 1rem;
  background: white;
}

.btn-primary {
  background: #183d32;
  color: white;
  border: none;
  padding: 0.75rem 1.5rem;
  border-radius: 6px;
  font-weight: 600;
  cursor: pointer;
  transition: background 0.2s;
}

.btn-primary:hover:not(:disabled) {
  background: #38765c;
}

.btn-primary:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.success-message {
  padding: 1rem;
  background: #d4edda;
  color: #155724;
  border-radius: 6px;
  border: 1px solid #c3e6cb;
  margin-bottom: 1rem;
}
</style>