
<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import { useRoute } from '#app'
// [PERBAIKAN AGEN] helper tanggal bersama server & frontend
import { getTodayInTimezone, DEFAULT_VILLA_TIMEZONE } from '#shared/utils/date'

import type { Villa } from '~/types/villa'
import type { AvailabilityCheckResponse } from '#shared/types/availability'
import type { BookingCreateRequest } from '#shared/types/booking'

import { formatRupiah } from '~/utils/formatRupiah'

const props = defineProps<{
  villas: Villa[]
}>()

const route = useRoute()

// ======================================
// 1. STATE & INITIALIZATION
// ======================================

// [PERBAIKAN AGEN #1] Pakai helper bersama dengan server agar aturan tanggal
// identik di form dan API (formatToParts, bukan Intl 'en-CA' yang bisa beda).
// [PERBAIKAN AGEN #1] Gunakan timezone villa terpilih, bukan default global:
// admin bisa mengubah timezone villa, dan server memakai villa.timezone.
// [PERBAIKAN AGEN #1] selectedVilla dipindahkan ke atas agar `today`
// tidak bergantung pada deklarasi yang muncul kemudian.
const selectedVilla = computed(() =>
  props.villas.find(v => v.id === form.value.villaId)
)

const today = computed(() =>
  getTodayInTimezone(selectedVilla.value?.timezone || DEFAULT_VILLA_TIMEZONE)
)

const form = ref({
  villaId: Number(route.query.villa) || props.villas[0]?.id || 0,
  checkIn: '',
  checkOut: '',
  guestCount: 1,
  guestName: '',
  guestPhone: '',
  guestEmail: '',
  specialRequest: ''
})

const errors = ref<Record<string, string>>({})

const isSubmitting = ref(false)
const isCreatingBooking = ref(false)

const isPreviewVisible = ref(false)

const availabilityStatus = ref<
  'idle' | 'available' | 'unavailable' | 'error'
>('idle')

const availabilityMessage = ref('')

const serverQuote = ref<AvailabilityCheckResponse | null>(null)


const bookingError = ref('')

const availabilityController = ref <AbortController | null> (null)



// ======================================
// 2. API COMPOSABLE
// ======================================

const { createBooking } = useBookingApi()

// ======================================
// 3. COMPUTED PROPERTIES
// ======================================

const maxGuests = computed(() => selectedVilla.value?.capacity ?? 1)

const numberOfNights = computed(() => {
  if (!form.value.checkIn || !form.value.checkOut) return 0

  const start = Date.parse(`${form.value.checkIn}T00:00:00Z`)
  const end = Date.parse(`${form.value.checkOut}T00:00:00Z`)

  const diff = end - start

  return diff > 0 ? diff / (1000 * 60 * 60 * 24) : 0
})

// ✅ PERUBAHAN TUGAS 3: minCheckOut pakai UTC agar konsisten dengan
// numberOfNights dan formatBookingDate. Tanpa 'Z', Date() akan pakai
// timezone lokal browser yang bisa menyebabkan pergeseran tanggal.
const minCheckOut = computed(() => {
  if (!form.value.checkIn) return today.value

  const nextDay = new Date(`${form.value.checkIn}T00:00:00Z`)  // Tambah Z
  nextDay.setUTCDate(nextDay.getUTCDate() + 1)  // Pakai UTC methods

  const year = nextDay.getUTCFullYear()
  const month = String(nextDay.getUTCMonth() + 1).padStart(2, '0')
  const day = String(nextDay.getUTCDate()).padStart(2, '0')

  return `${year}-${month}-${day}`
})

const displayedPricePerNight = computed(() =>
  serverQuote.value?.price.perNight ??
  selectedVilla.value?.pricePerNight ??
  0
)

const displayedNights = computed(() =>
  serverQuote.value?.stay.nights ?? numberOfNights.value
)

const displayedTotalPrice = computed(() =>
  serverQuote.value?.price.totalPrice ??
  displayedPricePerNight.value * displayedNights.value
)

// ======================================
// 4. WATCHERS
// ======================================

// [PERBAIKAN AGEN #3] Saat halaman /booking dibuka via navigasi client dan
// cache 'public-villas' belum ada, props.villas awalnya []. form.villaId
// menjadi 0 dan tidak pernah diperbaiki walau data villa kemudian tiba, sehingga
// submit gagal dengan "Silakan pilih villa." Isi ulang villaId saat data
// tersedia, kecuali user sudah memilih villa lewat query ?villa=...
watch(
  () => props.villas,
  (villas) => {
    if (form.value.villaId !== 0) return
    if (!villas.length) return

    const queryVillaId = Number(route.query.villa)
    const fallbackId = villas.some(v => v.id === queryVillaId)
      ? queryVillaId
      : villas[0]!.id
    form.value.villaId = fallbackId
  },
  { immediate: true }
)

// Reset hasil pemeriksaan dan preview jika pilihan utama berubah.
watch(
  () => [
    form.value.villaId,
    form.value.checkIn,
    form.value.checkOut,
    form.value.guestCount
  ],
  () => {
    // [PERBAIKAN AGEN PRODUKSI] Batalkan request lama tanpa meng-null ref.
    // Jika ref di-null, guard `finally` di handleSubmit tidak cocok lagi dan
    // isSubmitting tetap true → form booking macet permanen.
    if (availabilityController.value) {
      availabilityController.value.abort()
    }
    isSubmitting.value = false

    isPreviewVisible.value = false
    serverQuote.value = null
    availabilityStatus.value = 'idle'
    availabilityMessage.value = ''

    // Hapus pesan error booking lama ketika data berubah.
    bookingError.value = ''
  }
)

// Sesuaikan jumlah tamu dengan kapasitas villa.
watch(
  () => form.value.villaId,
  () => {
    if (form.value.guestCount > maxGuests.value) {
      form.value.guestCount = maxGuests.value
    }

    clearError('villaId')
    clearError('guestCount')
  }
)

// Reset check-out jika check-in baru membuatnya tidak valid.
watch(
  () => form.value.checkIn,
  (newCheckIn) => {
    if (form.value.checkOut && form.value.checkOut <= newCheckIn) {
      form.value.checkOut = ''
    }

    clearError('checkIn')
    clearError('checkOut')
  }
)

// ======================================
// 5. METHODS & VALIDATION
// ======================================

const clearError = (field: string) => {
  delete errors.value[field]
}

const formatBookingDate = (dateStr: string) => {
  if (!dateStr) return '-'

  return new Date(`${dateStr}T00:00:00Z`).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC'
  })
}

// ✅ PERBAIKAN: pesan bentrok yang menyebut tanggal check-in & check-out user
const buildConflictMessage = (): string => {
  const inDate = formatBookingDate(form.value.checkIn)
  const outDate = formatBookingDate(form.value.checkOut)

  return (
    `Tanggal ${inDate} – ${outDate} sudah dipesan. ` +
    `Silakan pilih tanggal lain.`
  )
}

const validateForm = (): boolean => {
  const newErrors: Record<string, string> = {}

  if (!form.value.villaId || !selectedVilla.value) {
    newErrors.villaId = 'Silakan pilih villa.'
  }

  if (!form.value.checkIn) {
    newErrors.checkIn = 'Tanggal check-in wajib dipilih.'
  } else if (form.value.checkIn < today.value) {
    newErrors.checkIn = 'Tanggal check-in tidak boleh di masa lalu.'
  }

  if (!form.value.checkOut) {
    newErrors.checkOut = 'Tanggal check-out wajib dipilih.'
  } else if (numberOfNights.value < 1) {
    newErrors.checkOut = 'Check-out harus minimal satu hari setelah check-in.'
  }

  if (
    form.value.guestCount < 1 ||
    form.value.guestCount > maxGuests.value
  ) {
    newErrors.guestCount =
      `Jumlah tamu harus antara 1 sampai ${maxGuests.value} orang.`
  }

  // Samakan dengan backend (bookingCreateSchema: min 2 karakter).
  if (form.value.guestName.trim().length < 2) {
    newErrors.guestName = 'Nama harus memiliki minimal 2 karakter.'
  }

  const phone = form.value.guestPhone.replace(/[\s()-]/g, '')

  if (!phone) {
    newErrors.guestPhone = 'Nomor telepon wajib diisi.'
  } else if (!/^\+?[0-9]{10,15}$/.test(phone)) {
    newErrors.guestPhone = 'Masukkan nomor telepon dengan 10–15 digit.'
  }

  if (
    form.value.guestEmail &&
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.value.guestEmail)
  ) {
    newErrors.guestEmail = 'Format alamat email tidak valid.'
  }

  errors.value = newErrors

  return Object.keys(newErrors).length === 0
}

// ======================================
// 6. STEP ONE: CHECK AVAILABILITY
// ======================================

const handleSubmit = async () => {
  if (isSubmitting.value || isCreatingBooking.value) return

  isPreviewVisible.value = false
  serverQuote.value = null
  bookingError.value = ''

  if (!validateForm()) return
  if (!selectedVilla.value) return

  isSubmitting.value = true
  availabilityStatus.value = 'idle'
  availabilityMessage.value = ''

  // [PERBAIKAN AGEN] Simpan controller lokal untuk cegah request lama
  // menimpa state loading milik request baru.
  if (availabilityController.value) {
    availabilityController.value.abort()
  }
  const activeController = new AbortController()
  availabilityController.value = activeController

  try {
    const response = await $fetch<AvailabilityCheckResponse>(
      '/api/availability/check',
      {
        method: 'POST',
        body: {
          villaId: form.value.villaId,
          checkIn: form.value.checkIn,
          checkOut: form.value.checkOut
        },
        // Kirim signal agar di abort
        signal: activeController.signal
      }
    )

    availabilityStatus.value = response.available ? 'available' : 'unavailable'

    if (!response.available) {
      // ✅ PERBAIKAN: pesan jelas menyebut rentang tanggal yang dipilih user
      errors.value.checkOut = buildConflictMessage()
      availabilityMessage.value = ''
      return
    }

    // ✅ Tersedia → tampilkan banner hijau sukses
    availabilityMessage.value = response.message
    serverQuote.value = response
    isPreviewVisible.value = true

  } catch (error: unknown) {
    // ofetch membungkus AbortError ke dalam FetchError, jadi cek juga
    // properti `cause`-nya. Jika dibatalkan karena user mengubah tanggal,
    // jangan tampilkan pesan error palsu.
    if (isAbortError(error)) {
      return
    }
    console.error('Booking availability error:', error)

    availabilityStatus.value = 'error'
    availabilityMessage.value = getApiErrorMessage(
      error,
      'Gagal memeriksa ketersediaan. Periksa koneksi dan coba kembali.'
    )
  } finally {
    // [PERBAIKAN AGEN] Hanya request terakhir yang boleh mematikan loading
    if (availabilityController.value === activeController) {
      isSubmitting.value = false
    }
  }
}

// ======================================
// 7. STEP TWO: CREATE BOOKING
// ======================================

const confirmBooking = async () => {
  if (isCreatingBooking.value || isSubmitting.value) return

  if (!validateForm()) {
    isPreviewVisible.value = false
    return
  }

  if (!selectedVilla.value || !serverQuote.value) {
    bookingError.value =
      'Silakan periksa ketersediaan villa terlebih dahulu.'

    return
  }

  isCreatingBooking.value = true
  bookingError.value = ''


  try {
    const payload: BookingCreateRequest = {
      villaId: form.value.villaId,
      guestName: form.value.guestName.trim(),
      guestEmail: form.value.guestEmail.trim(),
      guestPhone: form.value.guestPhone.trim(),
      checkIn: form.value.checkIn,
      checkOut: form.value.checkOut,
      guestCount: form.value.guestCount,
      specialRequest: form.value.specialRequest.trim() || null,
      quotedPricePerNight: serverQuote.value.price.quotedPricePerNight
    }

    const response = await createBooking(payload)

  // ✅ PERUBAHAN TUGAS 5: Redirect ke halaman payment setelah booking berhasil.
  await navigateTo(`/payment/${response.data.bookingCode}`)

  } catch (error: unknown) {
    console.error('Create booking error:', error)
    // Cek apakah error 409 conflict
    const apiError = error as {statusCode?: number; statusMessage?: string}
    if (apiError.statusCode === 409) {
      bookingError.value = apiError.statusMessage || 'Harga villa telah berubah, atau villa tidak aktif. silahkan periksa kembali.'
      // Paksa user untuk cek ulang availability
      serverQuote.value = null
      isPreviewVisible.value = false
      availabilityStatus.value = 'idle'} 
    else {
      bookingError.value = getApiErrorMessage (error, 'Reservasi gagal dibuat, silahkan coba kembali.')

      serverQuote.value = null
      availabilityStatus.value = 'idle'
      availabilityMessage.value = ''
    } 

  } finally {
    isCreatingBooking.value = false
  }
}

// ======================================
// 8. API ERROR HELPER
// ======================================

function isAbortError(error: unknown): boolean {
  if (error instanceof DOMException && error.name === 'AbortError') {
    return true
  }

  if (error && typeof error === 'object') {
    const e = error as {
      name?: string
      message?: string
      cause?: { name?: string }
    }

    return (
      e.name === 'AbortError' ||
      e.cause?.name === 'AbortError' ||
      String(e.message ?? '').includes('signal is aborted')
    )
  }

  return false
}

function getApiErrorMessage(
  error: unknown,
  fallback: string
): string {
  if (typeof error !== 'object' || error === null) {
    return fallback
  }

  const apiError = error as {
    data?: {
      statusMessage?: string
      message?: string
    }
    statusMessage?: string
    message?: string
  }

  return (
    apiError.data?.statusMessage ??
    apiError.data?.message ??
    apiError.statusMessage ??
    apiError.message ??
    fallback
  )
}

// ======================================
// 9. INITIALIZATION
// ======================================

// [PERBAIKAN AGEN] onMounted kosong dihapus (today sudah computed reaktif).

</script>

<template>
  <section id="booking" class="booking-section">
    <div class="booking-container">

      <!-- HEADING -->
      <div class="booking-heading">
        <span class="eyebrow">RESERVATION</span>
        <h2>Book Your <span>Perfect Stay.</span></h2>
        <p>Pilih villa dan tanggal menginap untuk melihat estimasi biaya reservasi.</p>
      </div>

      <!-- ✅ STATE 1: EMPTY -->
      <div v-if="villas.length === 0" class="empty-state" role="status">
        <span>🏡</span>
        <h3>Belum Ada Villa Tersedia</h3>
        <p>Saat ini belum ada unit villa yang dapat dipesan. Silakan kembali lagi nanti.</p>
      </div>



      <!-- ✅ STATE 3: FORM (v-if mandiri) -->
      <form
        v-if="villas.length > 0 && !isPreviewVisible"
        class="booking-form"
        novalidate
        @submit.prevent="handleSubmit"
      >
        <!-- PILIH VILLA -->
        <div class="form-group full-width">
          <label for="villa">Pilih Villa</label>
          <select
            id="villa"
            v-model.number="form.villaId"
            :aria-invalid="Boolean(errors.villaId)"
            @change="clearError('villaId')"
            required
          >
            <option v-for="villa in villas" :key="villa.id" :value="villa.id">
              {{ villa.name }} - {{ formatRupiah(villa.pricePerNight) }} / malam
            </option>
          </select>
          <small v-if="selectedVilla">Kapasitas maksimum: {{ selectedVilla.capacity }} orang</small>
          <small v-if="errors.villaId" class="field-error">{{ errors.villaId }}</small>
        </div>

        <!-- CHECK-IN -->
        <div class="form-group">
          <label for="checkIn">Check-in</label>
          <input
            id="checkIn"
            v-model="form.checkIn"
            type="date"
            :min="today"
            :aria-invalid="Boolean(errors.checkIn)"
            @input="clearError('checkIn')"
            required
          />
          <small v-if="errors.checkIn" class="field-error">{{ errors.checkIn }}</small>
        </div>

        <!-- CHECK-OUT -->
        <div class="form-group">
          <label for="checkOut">Check-out</label>
          <input
            id="checkOut"
            v-model="form.checkOut"
            type="date"
            :min="minCheckOut"
            :disabled="!form.checkIn"
            :aria-invalid="Boolean(errors.checkOut)"
            @input="clearError('checkOut')"
            required
          />
          <small v-if="errors.checkOut" class="field-error">{{ errors.checkOut }}</small>
        </div>

        <!-- AVAILABILITY MESSAGE -->
        <div
          v-if="availabilityMessage"
          class="availability-message"
          :class="{ 'is-unavailable': availabilityStatus === 'unavailable' || availabilityStatus === 'error' }"
          role="status"
        >
          <span>{{ availabilityStatus === 'available' ? '✓' : '!' }}</span>
          {{ availabilityMessage }}
        </div>

        <!-- JUMLAH TAMU -->
        <div class="form-group full-width">
          <label for="guestCount">Jumlah Tamu</label>
          <input
            id="guestCount"
            v-model.number="form.guestCount"
            type="number"
            min="1"
            :max="maxGuests"
            step="1"
            :aria-invalid="Boolean(errors.guestCount)"
            @input="clearError('guestCount')"
            required
          />
          <small>Maksimal {{ maxGuests }} orang untuk villa ini.</small>
          <small v-if="errors.guestCount" class="field-error">{{ errors.guestCount }}</small>
        </div>

        <!-- INFORMASI PELANGGAN -->
        <div class="form-divider full-width">Informasi Pelanggan</div>

        <div class="form-group full-width">
          <label for="guestName">Nama Lengkap</label>
          <input
            id="guestName"
            v-model.trim="form.guestName"
            type="text"
            minlength="2"
            maxlength="100"
            placeholder="Masukkan nama lengkap"
            autocomplete="name"
            :aria-invalid="Boolean(errors.guestName)"
            @input="clearError('guestName')"
            required
          />
          <small v-if="errors.guestName" class="field-error">{{ errors.guestName }}</small>
        </div>

        <div class="form-group">
          <label for="guestPhone">Nomor Telepon / WhatsApp</label>
          <input
            id="guestPhone"
            v-model.trim="form.guestPhone"
            type="tel"
            inputmode="tel"
            maxlength="20"
            placeholder="0812xxx"
            autocomplete="tel"
            :aria-invalid="Boolean(errors.guestPhone)"
            @input="clearError('guestPhone')"
            required
          />
          <small v-if="errors.guestPhone" class="field-error">{{ errors.guestPhone }}</small>
        </div>

        <div class="form-group">
          <label for="guestEmail">Email (Opsional)</label>
          <input
            id="guestEmail"
            v-model.trim="form.guestEmail"
            type="email"
            maxlength="254"
            placeholder="nama@email.com"
            autocomplete="email"
            :aria-invalid="Boolean(errors.guestEmail)"
            @input="clearError('guestEmail')"
          />
          <small v-if="errors.guestEmail" class="field-error">{{ errors.guestEmail }}</small>
        </div>

        <div class="form-group full-width">
          <label for="specialRequest">Permintaan Khusus (Opsional)</label>
          <textarea
            id="specialRequest"
            v-model.trim="form.specialRequest"
            rows="3"
            maxlength="500"
            placeholder="Contoh: membutuhkan extra bed..."
            @input="clearError('specialRequest')"
          />
        </div>

        <!-- RINGKASAN HARGA -->
        <div class="price-summary full-width">
          <h3>Estimasi Biaya</h3>
          <div class="price-row">
            <span>Villa</span>
            <strong>{{ selectedVilla?.name ?? '-' }}</strong>
          </div>
          <div class="price-row">
            <span>Harga per malam</span>
            <strong>{{ formatRupiah(displayedPricePerNight) }}</strong>
          </div>
          <div class="price-row">
            <span>Durasi menginap</span>
            <strong>{{ displayedNights }} malam</strong>
          </div>
          <div class="price-row">
            <span>Jumlah tamu</span>
            <strong>{{ form.guestCount }} orang</strong>
          </div>
          <div class="price-total">
            <span>Estimasi Total</span>
            <strong>{{ formatRupiah(displayedTotalPrice) }}</strong>
          </div>
        </div>

        <div v-if="Object.keys(errors).length > 0" class="error-summary full-width" role="alert">
          Ada beberapa informasi yang perlu diperbaiki. Periksa kembali input yang ditandai.
        </div>

        <!-- SUBMIT BUTTON -->
        <div class="form-actions full-width">
          <button
            type="submit"
            class="submit-button"
            :disabled="isSubmitting || villas.length === 0"
            :aria-busy="isSubmitting"
          >
            <span v-if="isSubmitting" class="loading-spinner"></span>
            {{ isSubmitting ? 'Memeriksa Reservasi...' : 'Tampilkan Ringkasan Reservasi →' }}
          </button>
          <p>Periksa ketersediaan terlebih dahulu sebelum mengonfirmasi reservasi.</p>
        </div>
      </form>

      <!-- ✅ bookingError -->
      <div v-if="bookingError" class="error-summary" role="alert">
        {{ bookingError }}
      </div>

      <!-- ✅ STATE 4: PREVIEW (v-if mandiri) -->
      <div
        v-if="villas.length > 0 && isPreviewVisible && selectedVilla"
        class="preview-card"
        aria-live="polite"
      >
        <div class="preview-heading">
          <span>✓</span>
          <div>
            <h3>Ringkasan Reservasi Berhasil Dibuat</h3>
            <p>Periksa kembali informasi berikut.</p>
            <p v-if="serverQuote" class="quote-note">
              Estimasi harga dihitung berdasarkan data villa yang diperoleh dari server.
              Ini belum merupakan konfirmasi reservasi.
            </p>
          </div>
        </div>

        <div class="preview-details">
          <div><span>Nama Pelanggan</span><strong>{{ form.guestName }}</strong></div>
          <div><span>Nomor Telepon</span><strong>{{ form.guestPhone }}</strong></div>
          <div v-if="form.guestEmail"><span>Email</span><strong>{{ form.guestEmail }}</strong></div>
          <div><span>Villa</span><strong>{{ selectedVilla.name }}</strong></div>
          <div><span>Check-in</span><strong>{{ formatBookingDate(form.checkIn) }}</strong></div>
          <div><span>Check-out</span><strong>{{ formatBookingDate(form.checkOut) }}</strong></div>
          <div><span>Durasi</span><strong>{{ displayedNights }} malam</strong></div>
          <div><span>Jumlah Tamu</span><strong>{{ form.guestCount }} orang</strong></div>
          <div class="preview-total">
            <span>Total Estimasi</span>
            <strong>{{ formatRupiah(displayedTotalPrice) }}</strong>
          </div>
        </div>

        <p v-if="form.specialRequest">
          <strong>Permintaan khusus:</strong> {{ form.specialRequest }}
        </p>

        <div class="preview-actions">
          <button
            type="button"
            class="submit-button"
            :disabled="isCreatingBooking"
            :aria-busy="isCreatingBooking"
            @click="confirmBooking"
          >
            <span v-if="isCreatingBooking" class="loading-spinner"></span>
            {{ isCreatingBooking ? 'Menyimpan Reservasi...' : 'Konfirmasi Reservasi' }}
          </button>
          <p>Reservasi akan disimpan setelah kamu menekan tombol konfirmasi.</p>
        </div>
      </div>

    </div>
  </section>
</template>

<style scoped>
/* =================================
   SECTION & HEADING
================================= */
.booking-section {
  padding: clamp(56px, 8vw, 96px) 0;
  background: var(--color-background, #faf6ef);
  scroll-margin-top: 90px;
}

.booking-container {
  max-width: 900px;
  margin: auto;
  padding-inline: var(--gutter, 24px);
}

.booking-heading {
  max-width: 640px;
  margin: 0 auto 32px;
  text-align: center;
}

.eyebrow {
  color: var(--color-accent, #a9814f);
  font-weight: 700;
  font-size: 11px;
  letter-spacing: 0.2em;
}

.booking-heading h2 {
  margin: 12px 0 10px;
  color: var(--color-primary, #1b3a31);
  font-family: var(--font-display, Georgia, serif);
  font-size: clamp(34px, 5vw, 50px);
  line-height: 1.1;
  letter-spacing: -0.015em;
  font-weight: 500;
}

.booking-heading h2 span {
  color: var(--color-accent, #a9814f);
  font-style: italic;
}

.booking-heading p {
  margin: 0;
  color: var(--color-muted, #6b766f);
  font-size: 15px;
  line-height: 1.8;
}

/* =================================
   FORM
================================= */
.booking-form {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 20px;
  padding: clamp(22px, 4vw, 38px);
  background: var(--color-surface, #fffdf9);
  border: 1px solid var(--color-line, #e5e5da);
  border-radius: var(--radius-lg, 26px);
  box-shadow: var(--shadow-md, 0 18px 40px -24px rgba(31, 43, 37, 0.28));
}

.full-width {
  grid-column: 1 / -1;
}

.form-group {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.form-group label {
  color: var(--color-primary, #1b3a31);
  font-size: 12.5px;
  font-weight: 700;
  letter-spacing: 0.02em;
}

.form-group input,
.form-group select,
.form-group textarea {
  width: 100%;
  min-height: 48px;
  padding: 13px 14px;
  color: var(--color-text, #1f2b25);
  background: #fffefb;
  border: 1px solid #dfe0d5;
  border-radius: 11px;
  outline: none;
  font-size: 14.5px;
  transition: border-color var(--duration, 0.28s) var(--ease, ease),
    box-shadow var(--duration, 0.28s) var(--ease, ease),
    background var(--duration, 0.28s) var(--ease, ease);
}

.form-group textarea {
  min-height: 96px;
  resize: vertical;
}

.form-group input:focus,
.form-group select:focus,
.form-group textarea:focus {
  border-color: #6f8f7e;
  box-shadow: 0 0 0 3px rgba(27, 58, 49, 0.12);
  background: #fff;
}

.form-group input:disabled {
  cursor: not-allowed;
  color: var(--color-muted, #6b766f);
  background: #f1efe8;
}

.form-group small {
  color: var(--color-muted, #6b766f);
  font-size: 11.5px;
  line-height: 1.5;
}

.form-divider {
  padding: 10px 0 12px;
  color: var(--color-primary, #1b3a31);
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  border-bottom: 1px solid var(--color-line, #e5e5da);
}

/* =================================
   PRICE SUMMARY
================================= */
.price-summary {
  margin-top: 6px;
  padding: clamp(18px, 3vw, 26px);
  background: #f4f2ea;
  border: 1px solid var(--color-line, #e5e5da);
  border-radius: var(--radius-md, 18px);
}

.price-summary h3 {
  margin: 0 0 10px;
  color: var(--color-primary, #1b3a31);
  font-family: var(--font-display, Georgia, serif);
  font-size: 21px;
  font-weight: 500;
}

.price-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 11px 0;
  color: var(--color-muted, #6b766f);
  font-size: 13px;
  border-bottom: 1px solid rgba(31, 43, 37, 0.08);
}

.price-row strong {
  color: var(--color-text, #1f2b25);
  text-align: right;
  font-weight: 600;
}

.price-total {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-top: 12px;
  padding-top: 14px;
  color: var(--color-primary, #1b3a31);
  font-weight: 600;
  border-top: 1px solid var(--color-line-strong, #d3d5c8);
}

.price-total strong {
  font-family: var(--font-display, Georgia, serif);
  font-size: 24px;
  font-weight: 600;
}

/* =================================
   ACTIONS
================================= */
.form-actions {
  text-align: center;
}

.submit-button {
  width: 100%;
  min-height: 50px;
  padding: 15px;
  color: #fff;
  background: var(--color-primary, #1b3a31);
  border: none;
  border-radius: var(--radius-pill, 999px);
  font-size: 14px;
  font-weight: 700;
  cursor: pointer;
  transition: background var(--duration, 0.28s) var(--ease, ease),
    transform var(--duration, 0.28s) var(--ease, ease),
    box-shadow var(--duration, 0.28s) var(--ease, ease);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
}

.submit-button:hover:not(:disabled) {
  background: var(--color-primary-deep, #122820);
  transform: translateY(-1px);
  box-shadow: 0 16px 28px -18px rgba(18, 40, 32, 0.8);
}

.submit-button:disabled {
  opacity: 0.65;
  cursor: not-allowed;
}

.form-actions p,
.preview-actions p {
  margin: 12px 0 0;
  color: var(--color-muted, #6b766f);
  font-size: 11.5px;
  line-height: 1.6;
}

/* =================================
   PREVIEW
================================= */
.preview-card {
  margin-top: 24px;
  padding: clamp(22px, 3vw, 32px);
  background: var(--color-surface, #fffdf9);
  border: 1px solid var(--color-line, #e5e5da);
  border-radius: var(--radius-lg, 26px);
  box-shadow: var(--shadow-md, 0 18px 40px -24px rgba(31, 43, 37, 0.28));
}

.preview-heading {
  display: flex;
  align-items: flex-start;
  gap: 14px;
  margin-bottom: 22px;
}

.preview-heading > span {
  display: grid;
  width: 38px;
  height: 38px;
  flex-shrink: 0;
  place-items: center;
  color: #fff;
  background: var(--color-success, #2f7a54);
  border-radius: 50%;
  font-weight: 700;
}

.preview-heading h3 {
  margin: 0 0 4px;
  color: var(--color-primary, #1b3a31);
  font-family: var(--font-display, Georgia, serif);
  font-size: 20px;
  font-weight: 500;
}

.preview-heading p {
  margin: 0;
  color: var(--color-muted, #6b766f);
  font-size: 12.5px;
  line-height: 1.6;
}

.quote-note {
  margin-top: 8px !important;
}

.preview-details {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}

.preview-details div {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.preview-details span {
  color: var(--color-muted, #6b766f);
  font-size: 10.5px;
  text-transform: uppercase;
  letter-spacing: 0.08em;
}

.preview-details strong {
  color: var(--color-text, #1f2b25);
  font-size: 13.5px;
  overflow-wrap: anywhere;
}

.preview-details .preview-total {
  grid-column: 1 / -1;
  padding-top: 16px;
  border-top: 1px solid var(--color-line, #e5e5da);
}

.preview-details .preview-total strong {
  color: var(--color-primary, #1b3a31);
  font-family: var(--font-display, Georgia, serif);
  font-size: 25px;
  font-weight: 600;
}

.preview-actions {
  margin-top: 22px;
  text-align: center;
}

/* =================================
   FEEDBACK
================================= */
.field-error {
  color: var(--color-danger, #a8322a) !important;
  font-size: 12px !important;
  line-height: 1.5;
}

.form-group input[aria-invalid="true"],
.form-group select[aria-invalid="true"] {
  border-color: #d88680;
  background: #fffafa;
}

.error-summary {
  padding: 14px 16px;
  color: var(--color-danger, #a8322a);
  background: #fff0f0;
  border: 1px solid #f0cccc;
  border-radius: 11px;
  font-size: 13px;
  line-height: 1.6;
}

.availability-message {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 13px 15px;
  color: #286c4a;
  background: #edf7ef;
  border: 1px solid #d0e8d5;
  border-radius: 11px;
  font-size: 12.5px;
  line-height: 1.6;
}

.availability-message.is-unavailable {
  color: var(--color-danger, #a8322a);
  background: #fff0f0;
  border-color: #f0cccc;
}

/* =================================
   EMPTY STATE & SPINNER
================================= */
.empty-state {
  padding: 48px 26px;
  background: var(--color-surface, #fffdf9);
  border: 1px dashed var(--color-line-strong, #d3d5c8);
  border-radius: var(--radius-lg, 26px);
  text-align: center;
}

.empty-state > span {
  font-size: 40px;
}

.empty-state h3 {
  color: var(--color-primary, #1b3a31);
  font-family: var(--font-display, Georgia, serif);
  font-weight: 500;
}

.empty-state p {
  color: var(--color-muted, #6b766f);
  font-size: 13px;
  line-height: 1.8;
}

.loading-spinner {
  display: inline-block;
  width: 15px;
  height: 15px;
  border: 2px solid rgba(255, 255, 255, 0.4);
  border-top-color: #fff;
  border-radius: 50%;
  animation: spin 0.7s linear infinite;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

/* =================================
   RESPONSIVE
================================= */
@media (max-width: 700px) {
  .booking-form {
    grid-template-columns: 1fr;
    gap: 18px;
  }

  .preview-details {
    grid-template-columns: 1fr;
  }

  .preview-details .preview-total {
    grid-column: auto;
  }
}

@media (max-width: 420px) {
  .price-summary {
    padding: 16px;
  }

  .price-total {
    align-items: flex-start;
    flex-direction: column;
    gap: 4px;
  }

  .price-total strong {
    font-size: 21px;
  }

  .submit-button {
    padding: 14px 12px;
    font-size: 13px;
  }

  .preview-heading h3 {
    font-size: 17px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .loading-spinner {
    animation: none;
  }
}
</style>