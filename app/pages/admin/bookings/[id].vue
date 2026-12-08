<script setup lang="ts">
definePageMeta({ middleware: 'admin-auth' })

import { ref, computed, watch, reactive } from 'vue'
import { useRoute } from '#app'
import { useAdminBookingDetail } from '~/composables/useAdminBookingDetail'
import { formatRupiah } from '~/utils/formatRupiah'
import type { BookingStatus } from '#shared/types/booking'
import { ALLOWED_STATUS_TRANSITIONS } from '#shared/types/booking'
import type { AdminBookingUpdateRequest } from '#shared/types/admin-booking'

const route = useRoute()

const {
  booking,
  isFetching,
  isSaving,
  error,
  successMessage,
  fetchBooking,
  updateBooking,
  deleteBooking
} = useAdminBookingDetail()

// [PERBAIKAN AGEN] State khusus konflik 409 (detail tetap tampil)
const conflictMessage = ref<string | null>(null)
const selectedStatus = ref<BookingStatus | null>(null)

// [PERBAIKAN AGEN] Mode edit data tamu (CRUD - Update)
const editMode = ref(false)
const draft = reactive({
  guestName: '',
  guestEmail: '',
  guestPhone: '',
  checkIn: '',
  checkOut: '',
  guestCount: 1,
  specialRequest: '',
  quotedPricePerNight: 0
})

const bookingId = ref(Number(route.params.id))

// [PERBAIKAN AGEN] Route param reaktif: pindah booking #1 → #2 akan fetch ulang
watch(
  () => route.params.id,
  (raw) => {
    const id = Number(raw)
    bookingId.value = id

    if (!raw || !Number.isInteger(id) || id <= 0) {
      error.value = 'ID booking tidak valid. Harus berupa angka positif.'
      booking.value = null
      return
    }

    conflictMessage.value = null
    selectedStatus.value = null
    editMode.value = false
    // [PERBAIKAN AGEN] $fetch tidak meneruskan cookie saat SSR; fetch hanya
    // di client (middleware admin-auth sudah memvalidasi sesi di server).
    if (import.meta.client) {
      fetchBooking(id).catch(() => {})
    }
  },
  { immediate: true }
)

const formatStayDate = (dateStr: string) => {
  if (!dateStr) return '-'
  return new Date(`${dateStr}T00:00:00Z`).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC'
  })
}

const formatTimestamp = (dateStr: string) => {
  if (!dateStr) return '-'
  return new Date(dateStr).toLocaleString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Makassar'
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

// [PERBAIKAN AGEN] State machine diambil dari sumber bersama
const availableNextStatuses = computed(() =>
  booking.value ? (ALLOWED_STATUS_TRANSITIONS[booking.value.status] ?? []) : []
)

const startEdit = () => {
  if (!booking.value) return
  const b = booking.value
  draft.guestName = b.guestName
  draft.guestEmail = b.guestEmail ?? ''
  draft.guestPhone = b.guestPhone
  draft.checkIn = b.checkIn
  draft.checkOut = b.checkOut
  draft.guestCount = b.guestCount
  draft.specialRequest = b.specialRequest ?? ''
  draft.quotedPricePerNight = b.quotedPricePerNight
  conflictMessage.value = null
  editMode.value = true
}

const saveEdit = async () => {
  if (!booking.value) return

  if (!confirm('Simpan perubahan data booking ini?')) return

  const payload: AdminBookingUpdateRequest = {
    currentStatus: booking.value.status,
    guestName: draft.guestName,
    guestEmail: draft.guestEmail || null,
    guestPhone: draft.guestPhone,
    checkIn: draft.checkIn,
    checkOut: draft.checkOut,
    guestCount: draft.guestCount,
    specialRequest: draft.specialRequest || null,
    quotedPricePerNight: draft.quotedPricePerNight
  }

  try {
    await updateBooking(bookingId.value, payload)
    editMode.value = false
  } catch {
    // error sudah diisi composable
  }
}

const handleStatusChange = async () => {
  if (!selectedStatus.value || !booking.value) return

  const fromStatus = booking.value.status
  if (!confirm(`Ubah status dari '${fromStatus}' menjadi '${selectedStatus.value}'?`)) return

  const statusSeenByAdmin = fromStatus
  conflictMessage.value = null

  try {
    await updateBooking(bookingId.value, {
      status: selectedStatus.value,
      currentStatus: statusSeenByAdmin
    })
    // [PERBAIKAN AGEN] Reset pilihan (jangan diset ke status lama yang
    // tidak ada di dropdown lagi)
    selectedStatus.value = null
  } catch (err: any) {
    const statusCode = err?.statusCode ?? err?.data?.statusCode
    if (statusCode === 409) {
      conflictMessage.value = err.data?.statusMessage || err.statusMessage || 'Status berubah oleh admin lain.'
      await fetchBooking(bookingId.value).catch(() => {})
      // fetchBooking meng-clear error; konflik ditampilkan di dalam detail
      error.value = null
      selectedStatus.value = null
    }
  }
}

const handleDelete = async () => {
  if (!booking.value) return
  const code = booking.value.bookingCode
  const needsForce = ['confirmed', 'completed'].includes(booking.value.status)

  if (!confirm(`Hapus booking ${code}? Tindakan ini permanen.`)) return

  try {
    await deleteBooking(bookingId.value, needsForce)
    await navigateTo('/admin/bookings')
  } catch (err: any) {
    if (err?.statusCode === 409 || err?.data?.statusCode === 409) {
      conflictMessage.value = err.data?.statusMessage || err.statusMessage || 'Booking aktif harus dibatalkan dulu.'
    }
  }
}
</script>

<template>
  <div class="admin-bookings-page">
    <div class="page-header">
      <NuxtLink to="/admin/bookings" class="back-button">← Kembali ke List Booking</NuxtLink>
      <h1>Detail Booking</h1>
      <p>Informasi lengkap reservasi tamu.</p>
    </div>

    <div v-if="error" class="error-message">{{ error }}</div>

    <div v-else-if="isFetching" class="loading-state">Memuat detail booking...</div>

    <div v-else-if="booking" class="detail-container">
      <div class="detail-header">
        <div class="booking-code">
          <span class="code-label">Kode Booking:</span>
          <span class="code-value">{{ booking.bookingCode }}</span>
        </div>
        <span :class="['status-badge', getStatusBadgeClass(booking.status)]">
          {{ getStatusLabel(booking.status) }}
        </span>
      </div>

      <div class="detail-grid">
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

      <div class="detail-bottom">
        <div class="detail-section payment-section">
          <h3 class="section-title">💰 Informasi Pembayaran</h3>
          <div class="info-row">
            <span class="info-label">Harga per Malam (quote)</span>
            <span class="info-value">
              {{ booking.quotedPricePerNight ? formatRupiah(booking.quotedPricePerNight) : '—' }}
            </span>
          </div>
          <div class="info-row total-row">
            <span class="info-label">Total Harga</span>
            <span class="info-value total-value">{{ formatRupiah(booking.totalPrice) }}</span>
          </div>
        </div>

        <div class="detail-section">
          <h3 class="section-title">📝 Catatan Khusus</h3>
          <div class="special-request-box">
            {{ booking.specialRequest || 'Tidak ada catatan khusus dari tamu.' }}
          </div>
        </div>
      </div>

      <div class="detail-meta">
        <span>Dibuat: {{ formatTimestamp(booking.createdAt) }}</span>
        <span>Diperbarui: {{ formatTimestamp(booking.updatedAt) }}</span>
      </div>

      <!-- [PERBAIKAN AGEN] FORM EDIT DATA BOOKING -->
      <div v-if="editMode" class="detail-section edit-section">
        <h3 class="section-title">✏️ Edit Data Booking</h3>

        <div class="edit-grid">
          <div class="form-group">
            <label for="edit-name">Nama Tamu</label>
            <input id="edit-name" v-model="draft.guestName" type="text" />
          </div>
          <div class="form-group">
            <label for="edit-phone">Telepon</label>
            <input id="edit-phone" v-model="draft.guestPhone" type="text" />
          </div>
          <div class="form-group">
            <label for="edit-email">Email</label>
            <input id="edit-email" v-model="draft.guestEmail" type="email" />
          </div>
          <div class="form-group">
            <label for="edit-count">Jumlah Tamu</label>
            <input id="edit-count" v-model.number="draft.guestCount" type="number" min="1" />
          </div>
          <div class="form-group">
            <label for="edit-in">Check-in</label>
            <input id="edit-in" v-model="draft.checkIn" type="date" />
          </div>
          <div class="form-group">
            <label for="edit-out">Check-out</label>
            <input id="edit-out" v-model="draft.checkOut" type="date" />
          </div>
          <div class="form-group">
            <label for="edit-price">Harga per Malam (Rp)</label>
            <input id="edit-price" v-model.number="draft.quotedPricePerNight" type="number" min="0" />
          </div>
          <div class="form-group full-width-edit">
            <label for="edit-note">Catatan Khusus</label>
            <textarea id="edit-note" v-model="draft.specialRequest" rows="3"></textarea>
          </div>
        </div>

        <div class="action-row">
          <button type="button" class="btn btn-primary" :disabled="isSaving" @click="saveEdit">
            {{ isSaving ? 'Menyimpan...' : 'Simpan Perubahan' }}
          </button>
          <button type="button" class="btn btn-secondary" :disabled="isSaving" @click="editMode = false">
            Batal
          </button>
        </div>
      </div>

      <!-- AKSI ADMIN -->
      <div class="detail-section admin-action-section">
        <h3 class="section-title">⚙️ Aksi Admin</h3>

        <div v-if="conflictMessage" class="conflict-message">{{ conflictMessage }}</div>
        <div v-if="successMessage" class="success-message">{{ successMessage }}</div>

        <div v-if="!editMode" class="action-row">
          <div class="action-input-group">
            <label for="status-select" class="info-label">Ubah Status Menjadi:</label>
            <div v-if="availableNextStatuses.length === 0" class="final-status-note">
              Status <strong>{{ getStatusLabel(booking.status) }}</strong> adalah status final.
            </div>
            <select v-else id="status-select" v-model="selectedStatus" class="status-select" :disabled="isSaving">
              <option :value="null" disabled>Pilih status baru...</option>
              <option v-for="status in availableNextStatuses" :key="status" :value="status">
                {{ getStatusLabel(status) }}
              </option>
            </select>
          </div>

          <button type="button" class="btn btn-primary" :disabled="isSaving || !selectedStatus" @click="handleStatusChange">
            {{ isSaving ? 'Menyimpan...' : 'Simpan Status' }}
          </button>
          <button type="button" class="btn btn-secondary" :disabled="isSaving" @click="startEdit">
            Edit Data
          </button>
          <button type="button" class="btn btn-danger" :disabled="isSaving" @click="handleDelete">
            Hapus Booking
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.admin-bookings-page { padding: 2rem; max-width: 1200px; margin: 0 auto; }
.page-header { margin-bottom: 2rem; }
.page-header h1 { font-size: 1.8rem; color: #183d32; margin: 0.5rem 0; }
.page-header p { color: #666; margin: 0; }
.back-button { display: inline-block; color: #38765c; text-decoration: none; font-weight: 600; margin-bottom: 1rem; }
.back-button:hover { text-decoration: underline; }

.detail-container { display: flex; flex-direction: column; gap: 1.5rem; }

.detail-header {
  display: flex; justify-content: space-between; align-items: center;
  padding: 1.5rem; background: white; border-radius: 8px;
  border: 1px solid #eee; box-shadow: 0 2px 8px rgba(0,0,0,0.05);
}
.booking-code { display: flex; align-items: center; gap: 0.5rem; }
.code-label { color: #666; font-size: 0.9rem; }
.code-value { font-family: monospace; font-weight: 600; color: #183d32; font-size: 1.1rem; }

.detail-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 1.5rem; }
@media (max-width: 768px) { .detail-grid { grid-template-columns: 1fr; } }

.detail-section {
  background: white; padding: 1.5rem; border-radius: 8px;
  border: 1px solid #eee; box-shadow: 0 2px 8px rgba(0,0,0,0.05);
}
.section-title {
  margin: 0 0 1rem 0; font-size: 1.1rem; color: #183d32;
  padding-bottom: 0.75rem; border-bottom: 2px solid #e9eee9;
}
.info-row { display: flex; justify-content: space-between; padding: 0.75rem 0; border-bottom: 1px solid #f0f0f0; }
.info-row:last-child { border-bottom: none; }
.info-label { color: #666; font-size: 0.9rem; }
.info-value { font-weight: 600; color: #333; text-align: right; }
.total-row { margin-top: 0.5rem; padding-top: 1rem; border-top: 2px solid #e9eee9; }
.total-value { font-size: 1.2rem; color: #183d32; }
.detail-bottom { display: flex; flex-direction: column; gap: 1.5rem; }
.payment-section { background: #f8f9fa; }
.special-request-box { padding: 1rem; background: #f8f9fa; border-radius: 6px; color: #555; font-style: italic; min-height: 60px; }
.detail-meta { display: flex; justify-content: space-between; padding: 1rem; background: #f8f9fa; border-radius: 6px; font-size: 0.85rem; color: #888; }

.error-message { padding: 1rem; background: #fee; color: #c33; border-radius: 6px; border: 1px solid #fcc; }
.loading-state { padding: 3rem; text-align: center; color: #666; background: #f9f9f9; border-radius: 8px; border: 1px dashed #ddd; }
.status-badge { display: inline-block; padding: 0.25rem 0.75rem; border-radius: 999px; font-size: 0.8rem; font-weight: 600; text-transform: capitalize; }
.badge-pending { background: #fff3cd; color: #856404; }
.badge-confirmed { background: #d4edda; color: #155724; }
.badge-cancelled { background: #f8d7da; color: #721c24; }
.badge-completed { background: #d1ecf1; color: #0c5460; }

.admin-action-section { border-left: 4px solid #38765c; }
.action-row { display: flex; gap: 1rem; align-items: flex-end; flex-wrap: wrap; }
.action-input-group { flex: 1; display: flex; flex-direction: column; gap: 0.5rem; min-width: 200px; }
.status-select { padding: 0.75rem; border: 1px solid #ddd; border-radius: 6px; font-size: 1rem; background: white; }
.btn { padding: 0.75rem 1.5rem; border: none; border-radius: 6px; font-weight: 600; cursor: pointer; transition: background 0.2s; }
.btn:disabled { opacity: 0.6; cursor: not-allowed; }
.btn-primary { background: #183d32; color: white; }
.btn-primary:hover:not(:disabled) { background: #38765c; }
.btn-secondary { background: #edf3ee; color: #183d32; }
.btn-danger { background: #fff0f0; color: #a52d2d; border: 1px solid #f0cccc; }
.success-message { padding: 1rem; background: #d4edda; color: #155724; border-radius: 6px; border: 1px solid #c3e6cb; margin-bottom: 1rem; }
.final-status-note { padding: 0.75rem 1rem; background: #f8f9fa; border: 1px solid #e9eee9; border-radius: 6px; color: #556058; font-size: 0.9rem; }
.conflict-message { padding: 1rem; background: #fff3cd; color: #856404; border-radius: 6px; border: 1px solid #ffeaa7; margin-bottom: 1rem; font-weight: 500; }

/* [PERBAIKAN AGEN] Form edit */
.edit-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
.full-width-edit { grid-column: 1 / -1; }
.form-group { display: flex; flex-direction: column; gap: 6px; }
.form-group label { font-size: 13px; font-weight: 600; color: #183d32; }
.form-group input, .form-group textarea {
  padding: 10px; border: 1px solid #dfe7df; border-radius: 6px; font-size: 14px;
  background: #fbfcfa; outline: none;
}
.form-group input:focus, .form-group textarea:focus { border-color: #38765c; }
.edit-section .action-row { margin-top: 16px; }
@media (max-width: 600px) { .edit-grid { grid-template-columns: 1fr; } }
</style>
