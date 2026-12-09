<script setup lang="ts">
definePageMeta({ middleware: 'admin-auth' })

import { computed, reactive, ref } from 'vue'
import { useAdminVillas } from '~/composables/useAdminVillas'
import { formatRupiah } from '~/utils/formatRupiah'
import { getTodayInTimezone, DEFAULT_VILLA_TIMEZONE, addDaysToDateString } from '#shared/utils/date'
import type { AdminBookingCreateRequest } from '#shared/types/admin-booking'
import type { BookingStatus } from '#shared/types/booking'

// [PERBAIKAN AGEN] Halaman BARU:Create booking oleh admin
const { villas, pending: villasPending } = useAdminVillas()

const activeVillas = computed(() => villas.value.filter((v) => v.isActive === 1))
// [PERBAIKAN AGEN #7] Jadikan computed agar ikut berubah saat lewat tengah malam.
const today = computed(() => getTodayInTimezone(DEFAULT_VILLA_TIMEZONE))
const form = reactive({
  villaId: 0,
  guestName: '',
  guestEmail: '',
  guestPhone: '',
  checkIn: '',
  checkOut: '',
  guestCount: 1,
  specialRequest: '',
  quotedPricePerNight: 0,
  status: 'pending' as BookingStatus,
  allowOverlap: false
})

// [PERBAIKAN AGEN #7] Check-out minimal H+1, samakan dengan server (nights >= 1).
const minCheckOut = computed(() =>
  form.checkIn ? addDaysToDateString(form.checkIn, 1) : today.value
)

const selectedVilla = computed(() =>
  activeVillas.value.find((v) => v.id === form.villaId)
)

const maxGuests = computed(() => selectedVilla.value?.capacity ?? 50)

// [PERBAIKAN AGEN] Harga default mengikuti villa yang dipilih
watch(() => form.villaId, (id) => {
  const villa = activeVillas.value.find((v) => v.id === id)
  if (villa) form.quotedPricePerNight = villa.pricePerNight
})

watch(() => form.guestCount, (count) => {
  if (count > maxGuests.value) form.guestCount = maxGuests.value
})

const isSubmitting = ref(false)
const errorMessage = ref('')

const handleSubmit = async () => {
  if (isSubmitting.value) return
  errorMessage.value = ''

  if (!form.villaId) {
    errorMessage.value = 'Pilih villa terlebih dahulu.'
    return
  }

  const payload: AdminBookingCreateRequest = {
    villaId: form.villaId,
    guestName: form.guestName,
    guestEmail: form.guestEmail || null,
    guestPhone: form.guestPhone,
    checkIn: form.checkIn,
    checkOut: form.checkOut,
    guestCount: form.guestCount,
    specialRequest: form.specialRequest || null,
    quotedPricePerNight: form.quotedPricePerNight,
    status: form.status,
    allowOverlap: form.allowOverlap
  }

  isSubmitting.value = true
  try {
    const result = await $fetch<{
      success: true
      message: string
      data: { id: number; bookingCode: string }
    }>('/api/admin/bookings', {
      method: 'POST',
      body: payload
    })

    await navigateTo(`/admin/bookings/${result.data.id}`)
  } catch (err: any) {
    errorMessage.value = err.data?.statusMessage || err.statusMessage || 'Gagal membuat booking.'
  } finally {
    isSubmitting.value = false
  }
}
</script>

<template>
  <div class="admin-booking-new">
    <div class="page-header">
      <NuxtLink to="/admin/bookings" class="back-button">← Kembali ke List Booking</NuxtLink>
      <h1>Buat Booking Baru</h1>
      <p>Buat reservasi manual untuk tamu (booking offline / walk-in).</p>
    </div>

    <div v-if="villasPending" class="state-box">Memuat daftar villa...</div>

    <form v-else class="form-card" @submit.prevent="handleSubmit">
      <div v-if="errorMessage" class="error-message" role="alert">{{ errorMessage }}</div>

      <div class="form-grid">
        <div class="form-group full">
          <label for="villa">Villa</label>
          <select id="villa" v-model.number="form.villaId" required>
            <option :value="0" disabled>Pilih villa...</option>
            <option v-for="villa in activeVillas" :key="villa.id" :value="villa.id">
              {{ villa.name }} — {{ formatRupiah(villa.pricePerNight) }}/malam (maks. {{ villa.capacity }} tamu)
            </option>
          </select>
        </div>

        <div class="form-group">
          <label for="guestName">Nama Tamu</label>
          <input id="guestName" v-model="form.guestName" type="text" minlength="2" required />
        </div>

        <div class="form-group">
          <label for="guestPhone">Nomor Telepon</label>
          <input id="guestPhone" v-model="form.guestPhone" type="tel" minlength="8" required />
        </div>

        <div class="form-group">
          <label for="guestEmail">Email (opsional)</label>
          <input id="guestEmail" v-model="form.guestEmail" type="email" />
        </div>

        <div class="form-group">
          <label for="guestCount">Jumlah Tamu</label>
          <input id="guestCount" v-model.number="form.guestCount" type="number" min="1" :max="maxGuests" required />
        </div>

        <div class="form-group">
          <label for="checkIn">Check-in</label>
          <input id="checkIn" v-model="form.checkIn" type="date" :min="today" required />
        </div>

        <div class="form-group">
          <label for="checkOut">Check-out</label>
          <!-- [PERBAIKAN AGEN #7] min check-out = check-in + 1 hari, bukan tanggal yang sama. -->
          <input id="checkOut" v-model="form.checkOut" type="date" :min="minCheckOut" required />
        </div>

        <div class="form-group">
          <label for="quotedPrice">Harga Quote per Malam (Rp)</label>
          <input id="quotedPrice" v-model.number="form.quotedPricePerNight" type="number" min="0" required />
        </div>

        <div class="form-group">
          <label for="status">Status Awal</label>
          <select id="status" v-model="form.status">
            <option value="pending">Pending</option>
            <option value="confirmed">Confirmed</option>
          </select>
        </div>

        <div class="form-group full">
          <label for="specialRequest">Catatan Khusus (opsional)</label>
          <textarea id="specialRequest" v-model="form.specialRequest" rows="3"></textarea>
        </div>

        <label class="checkbox full">
          <input v-model="form.allowOverlap" type="checkbox" />
          Abaikan bentrok tanggal (booking offline yang sudah dipastikan)
        </label>
      </div>

      <div class="form-actions">
        <button type="submit" class="btn-primary" :disabled="isSubmitting">
          {{ isSubmitting ? 'Menyimpan...' : 'Simpan Booking' }}
        </button>
        <NuxtLink to="/admin/bookings" class="btn-secondary">Batal</NuxtLink>
      </div>
    </form>
  </div>
</template>

<style scoped>
.admin-booking-new {
  max-width: 900px;
  margin: 0 auto;
  padding: clamp(24px, 4vw, 40px) var(--gutter, 24px);
}

.page-header {
  margin-bottom: clamp(20px, 3vw, 28px);
}

.page-header h1 {
  margin: 6px 0;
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

.state-box {
  padding: 40px 24px;
  text-align: center;
  color: var(--color-muted, #6b766f);
  background: var(--color-surface, #fffdf9);
  border: 1px dashed var(--color-line-strong, #d3d5c8);
  border-radius: var(--radius-md, 18px);
}

.form-card {
  padding: clamp(20px, 3vw, 28px);
  background: var(--color-surface, #fffdf9);
  border: 1px solid var(--color-line, #e5e5da);
  border-radius: var(--radius-md, 18px);
  box-shadow: var(--shadow-sm, 0 1px 2px rgba(31, 43, 37, 0.05));
}

.form-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 18px;
}

.full {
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
.form-group select,
.form-group textarea {
  width: 100%;
  min-height: 46px;
  padding: 11px 12px;
  border: 1px solid #dfe0d5;
  border-radius: 10px;
  font-size: 14px;
  background: #fffefb;
  outline: none;
  transition: border-color var(--duration, 0.28s) var(--ease, ease),
    box-shadow var(--duration, 0.28s) var(--ease, ease);
}

.form-group textarea {
  min-height: 88px;
  resize: vertical;
}

.form-group input:focus,
.form-group select:focus,
.form-group textarea:focus {
  border-color: #6f8f7e;
  box-shadow: 0 0 0 3px rgba(27, 58, 49, 0.12);
}

.checkbox {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  color: var(--color-muted, #6b766f);
  cursor: pointer;
}

.checkbox input {
  width: auto;
  min-height: 0;
  accent-color: var(--color-primary, #1b3a31);
}

.error-message {
  margin-bottom: 14px;
  padding: 12px 16px;
  background: #fff0f0;
  color: var(--color-danger, #a8322a);
  border: 1px solid #f0cccc;
  border-radius: 10px;
  font-size: 13.5px;
}

.form-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 22px;
}

.btn-primary,
.btn-secondary {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 44px;
  padding: 10px 20px;
  border: 1px solid transparent;
  border-radius: var(--radius-pill, 999px);
  font-size: 13.5px;
  font-weight: 600;
  text-decoration: none;
  cursor: pointer;
  transition: background var(--duration, 0.28s) var(--ease, ease),
    transform var(--duration, 0.28s) var(--ease, ease);
}

.btn-primary {
  background: var(--color-primary, #1b3a31);
  color: #fff;
}

.btn-primary:hover:not(:disabled) {
  background: var(--color-primary-deep, #122820);
  transform: translateY(-1px);
}

.btn-primary:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.btn-secondary {
  background: var(--color-sage, #edf1e9);
  color: var(--color-primary, #1b3a31);
}

.btn-secondary:hover {
  background: #dfe8db;
}

@media (max-width: 600px) {
  .form-grid {
    grid-template-columns: 1fr;
  }

  .form-actions > * {
    flex: 1;
  }
}
</style>
