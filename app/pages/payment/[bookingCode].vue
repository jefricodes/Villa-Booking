<script setup lang="ts">
import { formatRupiah } from '~/utils/formatRupiah'
import type { PaymentBookingResponse } from '#shared/types/booking'

const route = useRoute()
const bookingCode = route.params.bookingCode as string

// State untuk data booking
const { data: bookingData, pending, error } = await useFetch<PaymentBookingResponse>(`/api/payment/${bookingCode}`)

// State untuk proses pembayaran
const isPaying = ref(false)
const payError = ref('')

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
    // Panggil endpoint POST yang kita buat di Langkah 5.1
    await $fetch(`/api/payment/${bookingCode}`, {
      method: 'POST'
    })

    // Jika sukses, redirect ke halaman sukses
    await navigateTo(`/payment/success?code=${bookingCode}`)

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
  padding: 40px 20px;
  background: #f5f6f0;
}

.payment-container {
  width: 100%;
  max-width: 600px;
}

.payment-card {
  background: white;
  border-radius: 12px;
  padding: 30px;
  box-shadow: 0 4px 20px rgba(0,0,0,0.05);
}

.payment-header {
  text-align: center;
  margin-bottom: 30px;
  border-bottom: 1px solid #eee;
  padding-bottom: 20px;
}

.payment-header h1 {
  color: #183d32;
  font-size: 24px;
  margin-bottom: 10px;
}

.subtitle {
  color: #666;
  font-size: 14px;
}

.booking-details {
  display: flex;
  flex-direction: column;
  gap: 15px;
  margin-bottom: 25px;
}

.detail-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding-bottom: 10px;
  border-bottom: 1px dashed #eee;
}

.detail-row .label {
  color: #778078;
  font-size: 14px;
}

.detail-row .value {
  color: #183d32;
  font-weight: 600;
  font-size: 15px;
}

.total-row {
  border-bottom: none;
  margin-top: 10px;
  padding-top: 15px;
  border-top: 2px solid #183d32;
}

.total-row .label {
  font-size: 16px;
  font-weight: bold;
  color: #183d32;
}

.total-price {
  font-size: 20px !important;
  color: #31855a !important;
}

.status-badge {
  text-align: center;
  padding: 8px;
  border-radius: 6px;
  font-size: 12px;
  font-weight: bold;
  margin-bottom: 20px;
  text-transform: uppercase;
}

.status-badge.pending {
  background: #fff3cd;
  color: #856404;
}

.status-badge.confirmed {
  background: #d4edda;
  color: #155724;
}

.payment-actions {
  text-align: center;
}

.btn-pay {
  width: 100%;
  padding: 16px;
  background: #183d32;
  color: white;
  border: none;
  border-radius: 8px;
  font-size: 16px;
  font-weight: bold;
  cursor: pointer;
  transition: background 0.2s;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
}

.btn-pay:hover:not(:disabled) {
  background: #0f2820;
}

.btn-pay:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.status-note {
  margin-top: 15px;
  color: #666;
  font-size: 13px;
}

.error-message {
  margin-top: 15px;
  color: #dc3545;
  font-size: 14px;
}

.loading-state, .error-state {
  text-align: center;
  padding: 40px;
  background: white;
  border-radius: 12px;
}

.loading-spinner {
  display: inline-block;
  width: 30px;
  height: 30px;
  border: 3px solid rgba(0,0,0,0.1);
  border-radius: 50%;
  border-top-color: #183d32;
  animation: spin 1s ease-in-out infinite;
  margin-bottom: 15px;
}

.loading-spinner.small {
  width: 20px;
  height: 20px;
  border-width: 2px;
  border-top-color: white;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

.btn-home {
  display: inline-block;
  margin-top: 20px;
  padding: 10px 20px;
  background: #183d32;
  color: white;
  text-decoration: none;
  border-radius: 6px;
}

/* [PERBAIKAN AGEN] Responsif: baris detail bisa meluap di layar kecil
   karena nama villa/tamu panjang dan layout space-between. */
@media (max-width: 600px) {
  .payment-page { padding: 24px 12px; }
  .payment-card { padding: 20px 16px; }
  .payment-header h1 { font-size: 20px; }

  .detail-row {
    flex-direction: column;
    align-items: flex-start;
    gap: 4px;
  }

  .detail-row .value {
    text-align: left;
    overflow-wrap: anywhere;
  }

  .total-row { align-items: stretch; }
  .total-price { font-size: 18px !important; }
  .btn-pay { font-size: 14px; padding: 14px; }
}
</style>