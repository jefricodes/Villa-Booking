<script setup lang="ts">
definePageMeta({
  middleware: 'admin-auth',
})

import { useRoute } from 'vue-router'
import { useAdminBookingDetail } from '~/composables/useAdminBookingDetail'
import { formatRupiah } from '~/utils/formatRupiah'
import type { BookingStatus } from '#shared/types/booking'
import {ref, computed} from 'vue'

// ======================================
// ✅ PERUBAHAN PR #6: 1. STATE & COMPOSABLE
// ======================================
const route = useRoute()

const { booking, isLoading, error, fetchBooking, updateStatus } = useAdminBookingDetail()
const successMessage = ref<string | null>(null)
// ✅ PERUBAHAN TUGAS 2 FIX: State khusus untuk pesan 409 Conflict.
// Dipisah dari error.value karena:
// 1. fetchBooking() akan meng-clear error.value di baris pertamanya
// 2. error.value di template dipakai untuk v-if yang menyembunyikan seluruh detail
// Kita ingin pesan 409 tampil DI DALAM detail (section Aksi Admin), bukan menggantikan detail.
const conflictMessage = ref<string | null>(null)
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
// ✅ PERUBAHAN TUGAS 1: Formatter untuk tanggal menginap (check-in/out)
// Logic UTC dipertahankan sesuai approval senior dev di PR #5
const formatStayDate = (dateStr: string) => {
  if (!dateStr) return '-'
  const utcDateStr = `${dateStr}T00:00:00Z`
  return new Date(utcDateStr).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC'
  })
}

// ✅ PERUBAHAN TUGAS 3: Timestamp pakai timezone villa (WITA) agar admin
// melihat jam yang sesuai dengan zona villa. Tanggal tidak akan bergeser
// untuk user di luar negeri karena zona di-hardcode ke 'Asia/Makassar'.
const formatTimestamp = (dateStr: string) => {
  if (!dateStr) return '-'
  return new Date(dateStr).toLocaleString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Makassar'  // ✅ Ganti dari 'UTC' ke 'Asia/Makassar'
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

// ✅ PERUBAHAN TUGAS 2: State machine untuk transisi status yang diizinkan
// Key: status saat ini, Value: array status yang boleh dituju
const ALLOWED_TRANSITIONS: Record<BookingStatus, BookingStatus[]> = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['completed', 'cancelled'],
  cancelled: [],  // Final state
  completed: []   // Final state
}

// ✅ PERUBAHAN TUGAS 2: Computed property untuk dropdown next status
const availableNextStatuses = computed(() => {
  if (!booking.value) return []
  return ALLOWED_TRANSITIONS[booking.value.status] || []
})

// ✅ PERUBAHAN TUGAS 2: Helper untuk label status (reuse dari getStatusLabel)
const getNextStatusLabel = (status: BookingStatus) => {
  return status.charAt(0).toUpperCase() + status.slice(1)
}

const handleStatusChange = async () => {
  if (!selectedStatus.value || !booking.value) return

  // Konfirmasi sederhana sebelum mengubah data penting
  const isConfirmed = confirm(
    `Apakah Anda yakin ingin mengubah status dari '${booking.value.status}' menjadi '${selectedStatus.value}'?`
  )

  if (!isConfirmed) return

  // ✅ PERUBAHAN TUGAS 2: Simpan status yang sedang dilihat admin (sebelum submit)
  const statusSeenByAdmin = booking.value.status

  successMessage.value = null
  error.value = null
  // ✅ PERUBAHAN TUGAS 2 FIX: Clear pesan konflik lama sebelum aksi baru
  conflictMessage.value = null

  try {
    // ✅ PERUBAHAN TUGAS 2: Kirim statusSeenByAdmin sebagai currentStatus
    const message = await updateStatus(bookingId, selectedStatus.value, statusSeenByAdmin)

    if (message) {
      successMessage.value = message
      // Reset selected status ke status baru
      selectedStatus.value = booking.value.status
    }
  } catch (err: any) {
    // ✅ PERUBAHAN TUGAS 2 FIX: Tangani 409 Conflict dengan state terpisah
    // Pesan 409 disimpan di conflictMessage (BUKAN error.value) karena:
    // - fetchBooking() di bawah akan meng-clear error.value
    // - error.value di template akan menyembunyikan seluruh detail-container
    // Kita ingin detail tetap tampil + pesan konflik muncul di section Aksi Admin
    if (err?.statusCode === 409) {
      conflictMessage.value = err.statusMessage || 'Status berubah oleh admin lain.'
      await fetchBooking(bookingId) // Ambil data terbaru dari DB
      selectedStatus.value = null   // Reset pilihan agar admin lihat status real dulu
    }
    // Untuk error lain (400/404/500), error.value sudah di-set oleh composable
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
            <span class="info-value">{{ formatStayDate(booking.checkIn) }}</span>
          </div>
          <div class="info-row">
            <span class="info-label">Check-out</span>
            <span class="info-value">{{ formatStayDate(booking.checkOut) }}</span>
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
            <span class="info-value">
              {{ booking.quotedPricePerNight ? formatRupiah(booking.quotedPricePerNight) : '—' }}
            </span>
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
        <span>Dibuat: {{ formatTimestamp(booking.createdAt) }}</span>
        <span>Diperbarui: {{ formatTimestamp(booking.updatedAt) }}</span>
      </div>
            <!-- ✅ PERUBAHAN PR #7: Section Aksi Admin -->
      <div class="detail-section admin-action-section">
        <h3 class="section-title">⚙️ Aksi Admin</h3>
        
        <!-- ✅ PERUBAHAN TUGAS 2 FIX: Pesan Konflik (409) - tampil di dalam detail -->
        <div v-if="conflictMessage" class="conflict-message">
          {{ conflictMessage }}
        </div>

        <!-- Pesan Sukses -->
        <div v-if="successMessage" class="success-message">
          {{ successMessage }}
        </div>

        <div class="action-row">
          <div class="action-input-group">
            <label for="status-select" class="info-label">Ubah Status Menjadi:</label>
            <!-- ✅ PERUBAHAN TUGAS 1: Tampilkan pesan jelas jika status final -->
            <div v-if="availableNextStatuses.length === 0" class="final-status-note">
              Status <strong>{{ getStatusLabel(booking.status) }}</strong> adalah status final dan tidak dapat diubah lagi.
            </div>
            <select 
              v-else
              id="status-select" 
              v-model="selectedStatus" 
              class="status-select"
              :disabled="isLoading"
            >
              <option value="" disabled selected>Pilih status baru...</option>
              <option 
                v-for="status in availableNextStatuses" 
                :key="status" 
                :value="status"
              >
                {{ getNextStatusLabel(status) }}
              </option>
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

/* ✅ PERUBAHAN TUGAS 1: Style pesan status final */
.final-status-note {
  padding: 0.75rem 1rem;
  background: #f8f9fa;
  border: 1px solid #e9eee9;
  border-radius: 6px;
  color: #556058;
  font-size: 0.9rem;
}
/* ✅ PERUBAHAN TUGAS 2 FIX: Style untuk pesan konflik 409 */
.conflict-message {
  padding: 1rem;
  background: #fff3cd;
  color: #856404;
  border-radius: 6px;
  border: 1px solid #ffeaa7;
  margin-bottom: 1rem;
  font-weight: 500;
}
</style>