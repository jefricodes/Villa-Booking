<script setup lang="ts">
import { formatRupiah } from '~/utils/formatRupiah'
import type { PaymentBookingResponse } from '#shared/types/booking'

const route = useRoute()

// State untuk proses pembayaran
const isPaying = ref(false)
const payError = ref('')

// [PERBAIKAN AGEN #2] bookingCode harus reaktif. Nuxt dapat memakai ulang
// komponen halaman ini saat pindah /payment/A -> /payment/B, sehingga
// meng-capture route.params sekali membuat data lama tetap tampil dan POST
// mengirim kode lama.
const bookingCode = computed(() => String(route.params.bookingCode ?? ''))

// [PERBAIKAN AGEN #2] URL useFetch berupa fungsi agar di-refetch saat param berubah.
const { data: bookingData, pending, error } = await useFetch<PaymentBookingResponse>(
  () => `/api/payment/${encodeURIComponent(bookingCode.value)}`
)

// [PERBAIKAN AGEN #2] Bersihkan error pembayaran lama saat pindah booking.
watch(bookingCode, () => {
  payError.value = ''
})

const formatBookingDate = (dateStr: string) => {
  if (!dateStr) return '-'
  return new Date(`${dateStr}T00:00:00Z`).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC'
  })
}

const handleSimulatePayment = async () => {
  if (isPaying.value) return
  
  isPaying.value = true
  payError.value = ''

  try {
    // [PERBAIKAN AGEN #2] Gunakan nilai reaktif terkini, bukan kode lama.
    await $fetch(`/api/payment/${encodeURIComponent(bookingCode.value)}`, {
      method: 'POST'
    })

    // Jika sukses, redirect ke halaman sukses
    await navigateTo(`/payment/success?code=${encodeURIComponent(bookingCode.value)}`)

  } catch (err: any) {
    console.error('Payment simulation error:', err)
    payError.value = err?.data?.statusMessage || 'Gagal memproses pembayaran simulasi.'
  } finally {
    isPaying.value = false
  }
}
</script>

<template>
  <main class="payment-page">
    <div class="payment-container">
      
      <!-- Loading State -->
      <div v-if="pending" class="loading-state">
        <span class="loading-spinner"></span>
        <p>Memuat detail pembayaran...</p>
      </div>

      <!-- Error State (Booking tidak ditemukan) -->
      <div v-else-if="error" class="error-state">
        <h2>❌ Booking Tidak Ditemukan</h2>
        <p>Kode booking yang Anda masukkan tidak valid atau sudah tidak aktif.</p>
        <NuxtLink to="/" class="btn-home">Kembali ke Beranda</NuxtLink>
      </div>

      <!-- Content State -->
      <div v-else-if="bookingData?.data" class="payment-card">
        <div class="payment-header">
          <h1>Selesaikan Pembayaran Anda</h1>
          <p class="subtitle">Kode Booking: <strong>{{ bookingData.data.bookingCode }}</strong></p>
        </div>

        <div class="booking-details">
          <div class="detail-row">
            <span class="label">Nama Tamu</span>
            <span class="value">{{ bookingData.data.guestName }}</span>
          </div>
          <div class="detail-row">
            <span class="label">Villa</span>
            <span class="value">{{ bookingData.data.villaName }}</span>
          </div>
          <div class="detail-row">
            <span class="label">Check-in</span>
            <span class="value">{{ formatBookingDate(bookingData.data.checkIn) }}</span>
          </div>
          <div class="detail-row">
            <span class="label">Check-out</span>
            <span class="value">{{ formatBookingDate(bookingData.data.checkOut) }}</span>
          </div>
          <div class="detail-row">
            <span class="label">Durasi</span>
            <span class="value">{{ bookingData.data.nights }} Malam</span>
          </div>
          <div class="detail-row total-row">
            <span class="label">Total Pembayaran</span>
            <span class="value total-price">{{ formatRupiah(bookingData.data.totalPrice) }}</span>
          </div>
        </div>

        <!-- Status Badge -->
        <div class="status-badge" :class="bookingData.data.status">
          Status: {{ bookingData.data.status.toUpperCase() }}
        </div>

        <!-- Tombol Bayar -->
        <div class="payment-actions">
          <button 
            @click="handleSimulatePayment" 
            :disabled="isPaying || bookingData.data.status !== 'pending'"
            class="btn-pay"
          >
            <span v-if="isPaying" class="loading-spinner small"></span>
            {{ isPaying ? 'Memproses...' : '💳 Simulasi Bayar Sekarang' }}
          </button>
          
          <p v-if="bookingData.data.status !== 'pending'" class="status-note">
            Booking ini sudah {{ bookingData.data.status }} dan tidak perlu dibayar lagi.
          </p>

          <p v-if="payError" class="error-message">{{ payError }}</p>
        </div>
      </div>

    </div>
  </main>
</template>

<style scoped>
.payment-page {
  min-height: 80vh;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: clamp(32px, 6vw, 64px) 16px;
  background:
    radial-gradient(70% 60% at 100% 0%, rgba(200, 169, 126, 0.12) 0%, transparent 60%),
    var(--color-background, #faf6ef);
}

.payment-container {
  width: 100%;
  max-width: 620px;
}

.payment-card {
  padding: clamp(22px, 4vw, 36px);
  background: var(--color-surface, #fffdf9);
  border: 1px solid var(--color-line, #e5e5da);
  border-radius: var(--radius-lg, 26px);
  box-shadow: var(--shadow-md, 0 18px 40px -24px rgba(31, 43, 37, 0.28));
}

.payment-header {
  margin-bottom: 26px;
  padding-bottom: 22px;
  border-bottom: 1px solid var(--color-line, #e5e5da);
  text-align: center;
}

.payment-header h1 {
  margin: 0 0 8px;
  color: var(--color-primary, #1b3a31);
  font-family: var(--font-display, Georgia, serif);
  font-size: clamp(24px, 4vw, 30px);
  font-weight: 500;
  letter-spacing: -0.01em;
}

.subtitle {
  margin: 0;
  color: var(--color-muted, #6b766f);
  font-size: 13px;
}

.subtitle strong {
  color: var(--color-primary, #1b3a31);
  letter-spacing: 0.04em;
}

.booking-details {
  display: flex;
  flex-direction: column;
  margin-bottom: 22px;
}

.detail-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 16px;
  padding: 12px 0;
  border-bottom: 1px dashed var(--color-line, #e5e5da);
}

.detail-row .label {
  color: var(--color-muted, #6b766f);
  font-size: 13.5px;
}

.detail-row .value {
  color: var(--color-primary, #1b3a31);
  font-weight: 600;
  font-size: 14.5px;
  text-align: right;
  overflow-wrap: anywhere;
}

.total-row {
  margin-top: 8px;
  padding-top: 16px;
  border-bottom: none;
  border-top: 1px solid var(--color-line-strong, #d3d5c8);
}

.total-row .label {
  color: var(--color-primary, #1b3a31);
  font-size: 15px;
  font-weight: 700;
}

.total-price {
  color: var(--color-primary, #1b3a31) !important;
  font-family: var(--font-display, Georgia, serif);
  font-size: 26px !important;
  font-weight: 600 !important;
}

.status-badge {
  display: flex;
  width: fit-content;
  margin: 0 auto 20px;
  padding: 7px 14px;
  border-radius: var(--radius-pill, 999px);
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
}

.status-badge.pending {
  background: #fdf3d8;
  color: #8a6514;
}

.status-badge.confirmed {
  background: #e5f4e9;
  color: #226b45;
}

.status-badge.cancelled,
.status-badge.expired {
  background: #fdecec;
  color: #a8322a;
}

.status-badge.completed {
  background: #e8eff5;
  color: #2f5d7a;
}

.payment-actions {
  text-align: center;
}

.btn-pay {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  width: 100%;
  min-height: 50px;
  padding: 15px;
  background: var(--color-primary, #1b3a31);
  color: #fff;
  border: none;
  border-radius: var(--radius-pill, 999px);
  font-size: 15px;
  font-weight: 700;
  cursor: pointer;
  transition: background var(--duration, 0.28s) var(--ease, ease),
    transform var(--duration, 0.28s) var(--ease, ease),
    box-shadow var(--duration, 0.28s) var(--ease, ease);
}

.btn-pay:hover:not(:disabled) {
  background: var(--color-primary-deep, #122820);
  transform: translateY(-1px);
  box-shadow: 0 16px 28px -18px rgba(18, 40, 32, 0.8);
}

.btn-pay:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.status-note {
  margin-top: 14px;
  color: var(--color-muted, #6b766f);
  font-size: 13px;
}

.error-message {
  margin-top: 12px;
  color: var(--color-danger, #a8322a);
  font-size: 13.5px;
}

.loading-state,
.error-state {
  padding: clamp(32px, 6vw, 48px);
  background: var(--color-surface, #fffdf9);
  border: 1px solid var(--color-line, #e5e5da);
  border-radius: var(--radius-lg, 26px);
  box-shadow: var(--shadow-sm, 0 1px 2px rgba(31, 43, 37, 0.05));
  text-align: center;
}

.error-state h2 {
  margin: 0 0 10px;
  color: var(--color-primary, #1b3a31);
  font-family: var(--font-display, Georgia, serif);
  font-weight: 500;
}

.error-state p {
  margin: 0;
  color: var(--color-muted, #6b766f);
  font-size: 14px;
  line-height: 1.7;
}

.loading-state p {
  margin: 0;
  color: var(--color-muted, #6b766f);
  font-size: 14px;
}

.loading-spinner {
  display: inline-block;
  width: 30px;
  height: 30px;
  margin-bottom: 15px;
  border: 3px solid rgba(27, 58, 49, 0.16);
  border-top-color: var(--color-primary, #1b3a31);
  border-radius: 50%;
  animation: spin 1s ease-in-out infinite;
}

.loading-spinner.small {
  width: 20px;
  height: 20px;
  margin: 0;
  border-width: 2px;
  border-top-color: #fff;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

.btn-home {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 44px;
  margin-top: 18px;
  padding: 11px 24px;
  background: var(--color-primary, #1b3a31);
  color: #fff;
  border-radius: var(--radius-pill, 999px);
  text-decoration: none;
  font-size: 13.5px;
  font-weight: 600;
  transition: background var(--duration, 0.28s) var(--ease, ease);
}

.btn-home:hover {
  background: var(--color-primary-deep, #122820);
}

@media (max-width: 600px) {
  .payment-page {
    padding: 24px 12px;
  }

  .payment-card {
    padding: 20px 16px;
  }

  .payment-header h1 {
    font-size: 22px;
  }

  .detail-row {
    flex-direction: column;
    align-items: flex-start;
    gap: 3px;
  }

  .detail-row .value {
    text-align: left;
  }

  .total-row {
    align-items: stretch;
  }

  .total-price {
    font-size: 22px !important;
  }

  .btn-pay {
    font-size: 14px;
    padding: 14px;
  }
}
</style>