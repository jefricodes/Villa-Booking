<script setup lang="ts">
definePageMeta({ middleware: 'admin-auth' })

import { computed, reactive, ref } from 'vue'
import { useAdminVillas } from '~/composables/useAdminVillas'
import { formatRupiah } from '~/utils/formatRupiah'
import { getTodayInTimezone, DEFAULT_VILLA_TIMEZONE } from '#shared/utils/date'
import type { AdminBookingCreateRequest } from '#shared/types/admin-booking'
import type { BookingStatus } from '#shared/types/booking'

// [PERBAIKAN AGEN] Halaman BARU:Create booking oleh admin
const { villas, pending: villasPending } = useAdminVillas()

const activeVillas = computed(() => villas.value.filter((v) => v.isActive === 1))
const today = getTodayInTimezone(DEFAULT_VILLA_TIMEZONE)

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
          <input id="checkOut" v-model="form.checkOut" type="date" :min="form.checkIn || today" required />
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
.admin-booking-new { padding: 2rem; max-width: 900px; margin: 0 auto; }
.page-header { margin-bottom: 2rem; }
.page-header h1 { font-size: 1.8rem; color: #183d32; margin: 0.5rem 0; }
.page-header p { color: #666; margin: 0; }
.back-button { display: inline-block; color: #38765c; text-decoration: none; font-weight: 600; margin-bottom: 1rem; }

.state-box { padding: 2rem; text-align: center; color: #778078; background: white; border: 1px dashed #cbd8cd; border-radius: 10px; }
.form-card { padding: 24px; background: white; border: 1px solid #e9eee9; border-radius: 12px; }
.form-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 18px; }
.full { grid-column: 1 / -1; }
.form-group { display: flex; flex-direction: column; gap: 6px; }
.form-group label { font-size: 13px; font-weight: 600; color: #183d32; }
.form-group input, .form-group select, .form-group textarea {
  width: 100%; padding: 11px; border: 1px solid #dfe7df; border-radius: 7px;
  font-size: 14px; background: #fbfcfa; outline: none;
}
.form-group input:focus, .form-group select:focus, .form-group textarea:focus { border-color: #38765c; }
.checkbox { display: flex; align-items: center; gap: 8px; font-size: 13px; color: #556058; }
.checkbox input { width: auto; }
.error-message { padding: 1rem; background: #fee; color: #c33; border-radius: 6px; border: 1px solid #fcc; margin-bottom: 1rem; }
.form-actions { display: flex; gap: 12px; margin-top: 24px; }
.btn-primary, .btn-secondary {
  padding: 11px 20px; border-radius: 7px; font-size: 14px; font-weight: 600;
  text-decoration: none; cursor: pointer; border: none;
}
.btn-primary { background: #183d32; color: white; }
.btn-primary:disabled { opacity: 0.6; cursor: not-allowed; }
.btn-secondary { background: #edf3ee; color: #183d32; }
@media (max-width: 600px) { .form-grid { grid-template-columns: 1fr; } }
</style>
