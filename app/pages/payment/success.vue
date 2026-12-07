<script setup lang="ts">
const route = useRoute()

// Kode booking dikirim sebagai query string dari halaman pembayaran.
const bookingCode = computed(() => {
  const code = route.query.code
  return typeof code === 'string' ? code : ''
})

useHead({
  title: 'Pembayaran Berhasil | VillaStay',
})
</script>

<template>
  <main class="success-page">
    <div class="success-container">
      <div class="success-card">
        <div class="success-icon">✓</div>

        <h1>Pembayaran Berhasil!</h1>
        <p class="success-subtitle">
          Reservasi villa Anda telah dikonfirmasi. Terima kasih telah memesan dengan VillaStay.
        </p>

        <div v-if="bookingCode" class="booking-code-box">
          <span>Kode Booking</span>
          <strong>{{ bookingCode }}</strong>
        </div>

        <div class="success-actions">
          <NuxtLink to="/" class="btn btn-primary">Kembali ke Beranda</NuxtLink>
          <NuxtLink
            v-if="bookingCode"
            :to="`/payment/${bookingCode}`"
            class="btn btn-outline"
          >
            Lihat Detail Booking
          </NuxtLink>
        </div>
      </div>
    </div>
  </main>
</template>

<style scoped>
.success-page {
  min-height: 80vh;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 40px 20px;
  background: #f5f6f0;
}

.success-container {
  width: 100%;
  max-width: 560px;
}

.success-card {
  padding: 40px 30px;
  text-align: center;
  background: white;
  border-radius: 12px;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.05);
}

.success-icon {
  display: grid;
  width: 64px;
  height: 64px;
  margin: 0 auto 20px;
  place-items: center;
  color: white;
  background: #31855a;
  border-radius: 50%;
  font-size: 32px;
}

.success-card h1 {
  margin: 0 0 12px;
  color: #183d32;
  font-family: Georgia, serif;
  font-size: 28px;
}

.success-subtitle {
  margin: 0 auto 25px;
  max-width: 420px;
  color: #556058;
  font-size: 14px;
  line-height: 1.7;
}

.booking-code-box {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-bottom: 28px;
  padding: 18px;
  background: #f5f7f3;
  border-radius: 8px;
}

.booking-code-box span {
  color: #778078;
  font-size: 12px;
}

.booking-code-box strong {
  color: #183d32;
  font-family: monospace;
  font-size: 18px;
  overflow-wrap: anywhere;
}

.success-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  justify-content: center;
}

.btn {
  display: inline-block;
  padding: 12px 22px;
  border-radius: 8px;
  font-size: 14px;
  font-weight: 600;
  text-decoration: none;
  transition: background 0.2s ease;
}

.btn-primary {
  color: white;
  background: #183d32;
}

.btn-primary:hover {
  background: #0f2820;
}

.btn-outline {
  color: #183d32;
  border: 2px solid #183d32;
}

.btn-outline:hover {
  background: #f0f4ef;
}
</style>
