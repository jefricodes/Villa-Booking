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
  padding: clamp(32px, 6vw, 64px) 16px;
  background:
    radial-gradient(70% 60% at 50% 0%, rgba(200, 169, 126, 0.14) 0%, transparent 62%),
    var(--color-background, #faf6ef);
}

.success-container {
  width: 100%;
  max-width: 560px;
}

.success-card {
  padding: clamp(28px, 6vw, 48px) clamp(20px, 4vw, 36px);
  text-align: center;
  background: var(--color-surface, #fffdf9);
  border: 1px solid var(--color-line, #e5e5da);
  border-radius: var(--radius-lg, 26px);
  box-shadow: var(--shadow-md, 0 18px 40px -24px rgba(31, 43, 37, 0.28));
}

.success-icon {
  display: grid;
  width: 68px;
  height: 68px;
  margin: 0 auto 22px;
  place-items: center;
  color: #fff;
  background: var(--color-success, #2f7a54);
  border-radius: 50%;
  font-size: 30px;
  line-height: 1;
  box-shadow: 0 0 0 8px rgba(47, 122, 84, 0.12);
}

.success-card h1 {
  margin: 0 0 12px;
  color: var(--color-primary, #1b3a31);
  font-family: var(--font-display, Georgia, serif);
  font-size: clamp(26px, 4.5vw, 32px);
  font-weight: 500;
  letter-spacing: -0.01em;
}

.success-subtitle {
  max-width: 42ch;
  margin: 0 auto 26px;
  color: var(--color-muted, #6b766f);
  font-size: 14.5px;
  line-height: 1.75;
}

.booking-code-box {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-bottom: 28px;
  padding: 18px;
  background: var(--color-sage, #edf1e9);
  border: 1px dashed var(--color-line-strong, #d3d5c8);
  border-radius: 14px;
}

.booking-code-box span {
  color: var(--color-muted, #6b766f);
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: 0.12em;
}

.booking-code-box strong {
  color: var(--color-primary, #1b3a31);
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 18px;
  letter-spacing: 0.06em;
  overflow-wrap: anywhere;
}

.success-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  justify-content: center;
}

.btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 46px;
  padding: 12px 22px;
  border-radius: var(--radius-pill, 999px);
  font-size: 13.5px;
  font-weight: 600;
  text-decoration: none;
  transition: background var(--duration, 0.28s) var(--ease, ease),
    color var(--duration, 0.28s) var(--ease, ease),
    border-color var(--duration, 0.28s) var(--ease, ease),
    transform var(--duration, 0.28s) var(--ease, ease);
}

.btn-primary {
  color: #fff;
  background: var(--color-primary, #1b3a31);
}

.btn-primary:hover {
  background: var(--color-primary-deep, #122820);
  transform: translateY(-1px);
}

.btn-outline {
  color: var(--color-primary, #1b3a31);
  background: transparent;
  border: 1px solid var(--color-line-strong, #d3d5c8);
}

.btn-outline:hover {
  background: var(--color-sage, #edf1e9);
  border-color: var(--color-primary, #1b3a31);
}
</style>
