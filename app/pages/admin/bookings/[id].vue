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
    // [PERBAIKAN AGEN #3] Badge untuk booking kedaluwarsa.
    case 'expired': return 'badge-cancelled'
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
.admin-bookings-page {
  max-width: 1200px;
  margin: 0 auto;
  padding: clamp(24px, 4vw, 40px) var(--gutter, 24px);
}

.page-header {
  margin-bottom: clamp(20px, 3vw, 28px);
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
  transition: background var(--duration, 0.28s) var(--ease, ease),
    border-color var(--duration, 0.28s) var(--ease, ease);
}

.back-button:hover {
  background: var(--color-sage, #edf1e9);
  border-color: var(--color-primary, #1b3a31);
}

.detail-container {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.detail-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
  padding: 20px 24px;
  background: var(--color-surface, #fffdf9);
  border: 1px solid var(--color-line, #e5e5da);
  border-radius: var(--radius-md, 18px);
  box-shadow: var(--shadow-sm, 0 1px 2px rgba(31, 43, 37, 0.05));
}

.booking-code {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.code-label {
  color: var(--color-muted, #6b766f);
  font-size: 12.5px;
}

.code-value {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-weight: 700;
  color: var(--color-primary, #1b3a31);
  font-size: 14px;
  letter-spacing: 0.04em;
}

.detail-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 18px;
}

.detail-section {
  padding: clamp(18px, 3vw, 24px);
  background: var(--color-surface, #fffdf9);
  border: 1px solid var(--color-line, #e5e5da);
  border-radius: var(--radius-md, 18px);
  box-shadow: var(--shadow-sm, 0 1px 2px rgba(31, 43, 37, 0.05));
}

.section-title {
  margin: 0 0 16px;
  padding-bottom: 12px;
  color: var(--color-primary, #1b3a31);
  font-family: var(--font-display, Georgia, serif);
  font-size: 18px;
  font-weight: 500;
  border-bottom: 1px solid var(--color-line, #e5e5da);
}

.info-row {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  padding: 11px 0;
  border-bottom: 1px dashed var(--color-line, #e5e5da);
}

.info-row:last-child {
  border-bottom: none;
}

.info-label {
  color: var(--color-muted, #6b766f);
  font-size: 13px;
}

.info-value {
  color: var(--color-text, #1f2b25);
  font-size: 13.5px;
  font-weight: 600;
  text-align: right;
  overflow-wrap: anywhere;
}

.total-row {
  margin-top: 6px;
  padding-top: 14px;
  border-top: 1px solid var(--color-line-strong, #d3d5c8);
  border-bottom: none;
}

.total-value {
  color: var(--color-primary, #1b3a31);
  font-family: var(--font-display, Georgia, serif);
  font-size: 22px;
}

.detail-bottom {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.payment-section {
  background: #f6f4ec;
}

.special-request-box {
  min-height: 60px;
  padding: 14px 16px;
  background: var(--color-sage, #edf1e9);
  border-radius: 10px;
  color: #47554c;
  font-style: italic;
  line-height: 1.7;
}

.detail-meta {
  display: flex;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
  padding: 14px 16px;
  background: var(--color-surface, #fffdf9);
  border: 1px solid var(--color-line, #e5e5da);
  border-radius: 10px;
  font-size: 12px;
  color: var(--color-muted, #6b766f);
}

.error-message {
  padding: 12px 16px;
  background: #fff0f0;
  color: var(--color-danger, #a8322a);
  border: 1px solid #f0cccc;
  border-radius: var(--radius-sm, 12px);
  font-size: 13.5px;
}

.loading-state {
  padding: 48px 24px;
  text-align: center;
  color: var(--color-muted, #6b766f);
  background: var(--color-surface, #fffdf9);
  border: 1px dashed var(--color-line-strong, #d3d5c8);
  border-radius: var(--radius-md, 18px);
}

.status-badge {
  display: inline-block;
  padding: 4px 10px;
  border-radius: var(--radius-pill, 999px);
  font-size: 11px;
  font-weight: 700;
  text-transform: capitalize;
}

.badge-pending { background: #fdf3d8; color: #8a6514; }
.badge-confirmed { background: #e5f4e9; color: #226b45; }
.badge-cancelled { background: #fdecec; color: #a8322a; }
.badge-completed { background: #e8eff5; color: #2f5d7a; }

.admin-action-section {
  border-left: 4px solid var(--color-secondary, #c8a97e);
}

.action-row {
  display: flex;
  gap: 10px;
  align-items: flex-end;
  flex-wrap: wrap;
}

.action-input-group {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 220px;
}

.status-select {
  padding: 11px 12px;
  border: 1px solid #dfe0d5;
  border-radius: 10px;
  font-size: 14px;
  background: #fffefb;
  outline: none;
  transition: border-color var(--duration, 0.28s) var(--ease, ease),
    box-shadow var(--duration, 0.28s) var(--ease, ease);
}

.status-select:focus {
  border-color: #6f8f7e;
  box-shadow: 0 0 0 3px rgba(27, 58, 49, 0.12);
}

.btn {
  min-height: 40px;
  padding: 9px 16px;
  border: 1px solid transparent;
  border-radius: var(--radius-pill, 999px);
  font-size: 12.5px;
  font-weight: 700;
  cursor: pointer;
  transition: background var(--duration, 0.28s) var(--ease, ease),
    transform var(--duration, 0.28s) var(--ease, ease);
}

.btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.btn-primary {
  background: var(--color-primary, #1b3a31);
  color: #fff;
}

.btn-primary:hover:not(:disabled) {
  background: var(--color-primary-deep, #122820);
  transform: translateY(-1px);
}

.btn-secondary {
  background: var(--color-sage, #edf1e9);
  color: var(--color-primary, #1b3a31);
}

.btn-secondary:hover:not(:disabled) {
  background: #dfe8db;
}

.btn-danger {
  background: #fff0f0;
  color: var(--color-danger, #a8322a);
  border-color: #f0cccc;
}

.btn-danger:hover:not(:disabled) {
  background: #fbe3e3;
}

.success-message {
  margin-bottom: 14px;
  padding: 12px 16px;
  background: #e5f4e9;
  color: #226b45;
  border: 1px solid #cfe8d6;
  border-radius: 10px;
  font-size: 13px;
}

.final-status-note {
  padding: 11px 14px;
  background: var(--color-sage, #edf1e9);
  border: 1px solid var(--color-line, #e5e5da);
  border-radius: 10px;
  color: var(--color-muted, #6b766f);
  font-size: 13px;
}

.conflict-message {
  margin-bottom: 14px;
  padding: 12px 16px;
  background: #fdf3d8;
  color: #8a6514;
  border: 1px solid #f0e0b0;
  border-radius: 10px;
  font-size: 13px;
  font-weight: 500;
}

.edit-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 14px;
}

.full-width-edit {
  grid-column: 1 / -1;
}

.form-group {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.form-group label {
  color: var(--color-primary, #1b3a31);
  font-size: 12.5px;
  font-weight: 600;
}

.form-group input,
.form-group textarea {
  width: 100%;
  min-height: 44px;
  padding: 10px 12px;
  border: 1px solid #dfe0d5;
  border-radius: 10px;
  font-size: 14px;
  background: #fffefb;
  outline: none;
  transition: border-color var(--duration, 0.28s) var(--ease, ease),
    box-shadow var(--duration, 0.28s) var(--ease, ease);
}

.form-group textarea {
  min-height: 84px;
  resize: vertical;
}

.form-group input:focus,
.form-group textarea:focus {
  border-color: #6f8f7e;
  box-shadow: 0 0 0 3px rgba(27, 58, 49, 0.12);
}

.edit-section .action-row {
  margin-top: 16px;
}

@media (max-width: 768px) {
  .detail-grid {
    grid-template-columns: 1fr;
  }

  .action-row {
    align-items: stretch;
  }

  .btn {
    flex: 1;
  }
}

@media (max-width: 600px) {
  .edit-grid {
    grid-template-columns: 1fr;
  }

  .detail-header {
    align-items: flex-start;
    flex-direction: column;
  }

  .info-row {
    flex-direction: column;
    align-items: flex-start;
    gap: 3px;
  }

  .info-value {
    text-align: left;
  }

  .detail-meta {
    flex-direction: column;
  }
}
</style>
