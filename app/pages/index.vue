<script setup lang="ts">
import type { VillasApiResponse } from '#shared/types/villa-api'

// ======================================
// 1. DATA FETCHING (Nuxt 3 Best Practice)
// ======================================
// ✅ PAKAI COMPOSABLE
const {
  villas,
  villasPending,
  villasError,
  refreshVillas
} = useVillas()

// ======================================
// 2. DATA FASILITAS (Dengan Typing yang Jelas)
// ======================================
interface Facility {
  icon: string
  title: string
  description: string
}

const facilities: Facility[] = [
  {
    icon: '🏊',
    title: 'Private Swimming Pool',
    description: 'Nikmati kolam renang pribadi dengan suasana yang nyaman.'
  },
  {
    icon: '📶',
    title: 'Free WiFi',
    description: 'Tetap terhubung selama menikmati waktu liburan.'
  },
  {
    icon: '❄️',
    title: 'Air Conditioning',
    description: 'Nikmati suasana kamar yang sejuk dan nyaman.'
  },
  {
    icon: '🍳',
    title: 'Private Kitchen',
    description: 'Fasilitas dapur untuk kebutuhan memasak.'
  },
  {
    icon: '🚗',
    title: 'Private Parking',
    description: 'Area parkir untuk kendaraan tamu.'
  },
  {
    icon: '🛏️',
    title: 'Comfortable Bedroom',
    description: 'Kamar yang dirancang untuk waktu istirahat berkualitas.'
  }
]

// ======================================
// 3. SEO
// ======================================
useHead({
  title: 'VillaStay | Premium Villa Booking',
  meta: [
    {
      name: 'description',
      content: 'Temukan villa terbaik untuk pengalaman liburan yang nyaman dan tak terlupakan.'
    }
  ]
})
</script>

<template>
  <main>
    <!-- HERO SECTION -->
    <section id="home" class="hero">
      <div class="hero-container">
        <div class="hero-content">
          <span class="eyebrow">✦ YOUR PRIVATE ESCAPE</span>
          <h1>
            Experience <span>Comfort</span> & Beautiful Living.
          </h1>
          <p>
            Discover a different kind of stay. Enjoy comfort, privacy, and an unforgettable holiday atmosphere with us.
          </p>

          <div class="hero-actions">
            <NuxtLink to="booking" class="button button-primary">
              Book Now →
            </NuxtLink>
            <NuxtLink to="#villas" class="button button-outline">
              Explore Our Villas
            </NuxtLink>
          </div>

          <div class="hero-statistics">
            <div>
              <strong>05</strong>
              <span>Villa Units</span>
            </div>
            <div>
              <strong>100%</strong>
              <span>Private Stay</span>
            </div>
            <div>
              <strong>24/7</strong>
              <span>Guest Support</span>
            </div>
          </div>
        </div>

        <div class="hero-image">
          <img
            src="https://images.unsplash.com/photo-1613490493576-7fde63acd811?w=1400"
            alt="Villa tropis dengan kolam renang"
            loading="eager"
          />
          <div class="image-label">
            <span>✦</span> A Place to Unwind
          </div>
        </div>
      </div>
    </section>

    <!-- VILLA SECTION -->
    <section id="villas" class="villa-section">
      <div class="section-container">
        <div class="section-heading">
          <div>
            <span class="eyebrow">OUR COLLECTION</span>
            <h2>Find Your Perfect <span>Villa.</span></h2>
          </div>
          <p>
            Choose a villa that fits the holiday needs of you and your loved ones.
          </p>
        </div>

        <!-- ✅ PERBAIKAN 1: Urutan kondisional yang benar (Loading -> Error -> Empty -> Data) -->
        
        <!-- 1. Loading State -->
        <div v-if="villasPending" class="villa-state">
          <span class="loading-spinner"></span>
          <p>Sedang mengambil data villa...</p>
        </div>

        <!-- 2. Error State -->
        <div v-else-if="villasError" class="villa-state villa-error" role="alert">
          <h3>Gagal Memuat Villa</h3>
          <p>Terjadi kesalahan saat mengambil data dari server.</p>
          <button type="button" class="retry-button" @click="refreshVillas()">
            Coba Lagi
          </button>
        </div>

        <!-- 3. Empty State -->
        <div v-else-if="villas.length === 0" class="empty-villas">
          <h3>Belum Ada Villa Tersedia</h3>
          <p>
            Saat ini belum ada unit villa yang dapat ditampilkan. 
            Silakan kembali lagi nanti.
          </p>
        </div>

        <!-- 4. Data State -->
        <div v-else class="villa-grid">
          <VillaCard
            v-for="villa in villas"
            :key="villa.id"
            :villa="villa"
          />
        </div>

      </div>
    </section>

    <!-- FACILITIES SECTION -->
    <section id="facilities" class="facilities-section">
      <div class="section-container">
        <div class="facilities-heading">
          <span class="eyebrow">OUR FACILITIES</span>
          <h2>Everything You Need <span>To Relax.</span></h2>
          <p>Various facilities designed for your comfort during your stay.</p>
        </div>

        <div class="facilities-grid">
          <div
            v-for="facility in facilities"
            :key="facility.title"
            class="facility-card"
          >
            <div class="facility-icon" aria-hidden="true">{{ facility.icon }}</div>
            <h3>{{ facility.title }}</h3>
            <p>{{ facility.description }}</p>
          </div>
        </div>
      </div>
    </section>

    <!-- BOOKING SECTION -->
    <section id="booking" class="booking-section">
      <div class="booking-content">
        <span class="eyebrow" style="color: #d4e0d9;">READY TO STAY?</span>
        <h2>Book Your Dream Villa Today.</h2>
        <p>
          Limited availability for the upcoming holiday season. 
          Secure your private escape now and get the best rate guaranteed.
        </p>
        <NuxtLink to="#villas" class="button-light">
          Choose Your Villa →
        </NuxtLink>
      </div>
    </section>
  </main>
</template>

<style>
html {
  scroll-behavior: smooth;
}
</style>

<style scoped>
/* =================================
   STATES (Loading, Error, Empty)
================================= */
.villa-state {
  min-height: 260px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 16px;
  padding: 48px 32px;
  background: var(--color-surface, #fffdf9);
  border: 1px solid var(--color-line, #e5e5da);
  border-radius: var(--radius-lg, 26px);
  box-shadow: var(--shadow-sm, 0 1px 2px rgba(31, 43, 37, 0.05));
  text-align: center;
}

.villa-state p {
  margin: 0;
  color: var(--color-muted, #6b766f);
  font-size: 14px;
  line-height: 1.7;
}

.villa-error h3 {
  margin: 0;
  color: var(--color-danger, #a8322a);
  font-family: var(--font-display, Georgia, serif);
  font-size: 24px;
  font-weight: 500;
}

.retry-button {
  min-height: 46px;
  padding: 12px 26px;
  color: #fff;
  background: var(--color-primary, #1b3a31);
  border: none;
  border-radius: var(--radius-pill, 999px);
  font-weight: 600;
  cursor: pointer;
  transition: background var(--duration, 0.28s) var(--ease, ease),
    transform var(--duration, 0.28s) var(--ease, ease);
}

.retry-button:hover {
  background: var(--color-primary-deep, #122820);
  transform: translateY(-1px);
}

.empty-villas {
  padding: 64px 24px;
  background: var(--color-surface, #fffdf9);
  border: 1px dashed var(--color-line-strong, #d3d5c8);
  border-radius: var(--radius-lg, 26px);
  text-align: center;
}

.empty-villas h3 {
  margin: 0 0 10px;
  color: var(--color-primary, #1b3a31);
  font-family: var(--font-display, Georgia, serif);
  font-size: 24px;
  font-weight: 500;
}

.empty-villas p {
  margin: 0 auto;
  max-width: 46ch;
  color: var(--color-muted, #6b766f);
  font-size: 14px;
  line-height: 1.7;
}

/* =================================
   HERO SECTION
================================= */
.hero {
  position: relative;
  padding: clamp(56px, 8vw, 96px) 0 clamp(64px, 9vw, 108px);
  overflow: hidden;
  background:
    radial-gradient(80% 70% at 100% 0%, rgba(200, 169, 126, 0.14) 0%, transparent 60%),
    radial-gradient(60% 60% at 0% 100%, rgba(27, 58, 49, 0.05) 0%, transparent 65%),
    var(--color-background, #faf6ef);
}

.hero-container {
  position: relative;
  max-width: 1240px;
  margin: auto;
  padding-inline: var(--gutter, 24px);
  display: grid;
  grid-template-columns: 1.02fr 0.98fr;
  align-items: center;
  gap: clamp(36px, 6vw, 72px);
}

.eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  color: var(--color-accent, #a9814f);
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.22em;
  line-height: 1.4;
}

.hero-content h1 {
  margin: 22px 0 20px;
  color: var(--color-primary, #1b3a31);
  font-family: var(--font-display, Georgia, serif);
  font-size: clamp(42px, 5.6vw, 72px);
  line-height: 1.03;
  letter-spacing: -0.02em;
  font-weight: 500;
  text-wrap: balance;
}

.hero-content h1 span,
.section-heading h2 span,
.facilities-heading h2 span {
  color: var(--color-accent, #a9814f);
  font-style: italic;
}

.hero-content > p {
  max-width: 46ch;
  margin: 0;
  color: var(--color-muted, #6b766f);
  font-size: clamp(15px, 1.6vw, 17px);
  line-height: 1.8;
}

.hero-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-top: 32px;
}

.button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 50px;
  padding: 14px 26px;
  border-radius: var(--radius-pill, 999px);
  font-weight: 600;
  font-size: 14px;
  letter-spacing: 0.01em;
  text-decoration: none;
  transition: background var(--duration, 0.28s) var(--ease, ease),
    color var(--duration, 0.28s) var(--ease, ease),
    transform var(--duration, 0.28s) var(--ease, ease),
    box-shadow var(--duration, 0.28s) var(--ease, ease);
}

.button-primary {
  background: var(--color-primary, #1b3a31);
  color: #fff;
  box-shadow: 0 14px 30px -18px rgba(18, 40, 32, 0.7);
}

.button-primary:hover {
  background: var(--color-primary-deep, #122820);
  transform: translateY(-2px);
  box-shadow: 0 20px 34px -18px rgba(18, 40, 32, 0.7);
}

.button-outline {
  background: transparent;
  color: var(--color-primary, #1b3a31);
  border: 1px solid var(--color-line-strong, #d3d5c8);
}

.button-outline:hover {
  background: var(--color-surface, #fffdf9);
  border-color: var(--color-primary, #1b3a31);
  transform: translateY(-2px);
}

.hero-statistics {
  display: flex;
  gap: clamp(20px, 4vw, 44px);
  max-width: 480px;
  margin-top: clamp(32px, 5vw, 52px);
  padding-top: 26px;
  border-top: 1px solid var(--color-line, #e5e5da);
}

.hero-statistics div {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.hero-statistics strong {
  color: var(--color-primary, #1b3a31);
  font-family: var(--font-display, Georgia, serif);
  font-size: clamp(23px, 2.4vw, 28px);
  font-weight: 500;
  line-height: 1.1;
}

.hero-statistics span {
  color: var(--color-muted, #6b766f);
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.1em;
  text-transform: uppercase;
}

.hero-image {
  position: relative;
  height: clamp(360px, 45vw, 540px);
  overflow: hidden;
  border-radius: 140px var(--radius-lg, 26px) var(--radius-lg, 26px) var(--radius-lg, 26px);
  box-shadow: var(--shadow-lg, 0 40px 80px -40px rgba(18, 40, 32, 0.35));
  isolation: isolate;
}

.hero-image::after {
  content: "";
  position: absolute;
  inset: 14px;
  border: 1px solid rgba(255, 255, 255, 0.32);
  border-radius: 126px var(--radius-sm, 12px) var(--radius-sm, 12px) var(--radius-sm, 12px);
  pointer-events: none;
  z-index: 1;
}

.hero-image img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform 0.9s var(--ease, ease);
}

.hero-image:hover img {
  transform: scale(1.035);
}

.image-label {
  position: absolute;
  bottom: 24px;
  left: 24px;
  z-index: 2;
  padding: 12px 18px;
  background: rgba(255, 253, 249, 0.92);
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
  border-radius: var(--radius-pill, 999px);
  color: var(--color-primary, #1b3a31);
  font-family: var(--font-sans, sans-serif);
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.03em;
  box-shadow: var(--shadow-sm, 0 1px 2px rgba(31, 43, 37, 0.05));
}

.image-label span {
  color: var(--color-accent, #a9814f);
}

/* =================================
   VILLA SECTION
================================= */
.villa-section {
  padding: clamp(64px, 9vw, 110px) 0;
  background: var(--color-background, #faf6ef);
}

.section-container {
  max-width: 1240px;
  margin: auto;
  padding-inline: var(--gutter, 24px);
}

.section-heading {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 40px;
  margin-bottom: clamp(28px, 4vw, 46px);
}

.section-heading h2,
.facilities-heading h2 {
  margin: 12px 0 0;
  color: var(--color-primary, #1b3a31);
  font-family: var(--font-display, Georgia, serif);
  font-size: clamp(32px, 4.4vw, 50px);
  font-weight: 500;
  line-height: 1.12;
  letter-spacing: -0.015em;
  text-wrap: balance;
}

.section-heading > p {
  max-width: 36ch;
  margin: 0;
  color: var(--color-muted, #6b766f);
  font-size: 15px;
  line-height: 1.8;
}

.villa-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: clamp(18px, 2.5vw, 30px);
}

/* =================================
   FACILITIES SECTION
================================= */
.facilities-section {
  padding: clamp(64px, 9vw, 110px) 0;
  background: var(--color-surface-alt, #f3f1e9);
  border-top: 1px solid rgba(31, 43, 37, 0.05);
  border-bottom: 1px solid rgba(31, 43, 37, 0.05);
}

.facilities-heading {
  max-width: 640px;
  margin: 0 auto clamp(32px, 5vw, 54px);
  text-align: center;
}

.facilities-heading p {
  margin: 14px auto 0;
  max-width: 52ch;
  color: var(--color-muted, #6b766f);
  font-size: 15px;
  line-height: 1.8;
}

.facilities-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: clamp(14px, 2vw, 22px);
}

.facility-card {
  padding: clamp(22px, 3vw, 30px);
  background: var(--color-surface, #fffdf9);
  border: 1px solid var(--color-line, #e5e5da);
  border-radius: var(--radius-md, 18px);
  transition: transform var(--duration, 0.28s) var(--ease, ease),
    box-shadow var(--duration, 0.28s) var(--ease, ease),
    border-color var(--duration, 0.28s) var(--ease, ease);
}

.facility-card:hover {
  transform: translateY(-4px);
  border-color: var(--color-line-strong, #d3d5c8);
  box-shadow: var(--shadow-md, 0 18px 40px -24px rgba(31, 43, 37, 0.28));
}

.facility-icon {
  display: grid;
  place-items: center;
  width: 48px;
  height: 48px;
  margin-bottom: 18px;
  background: var(--color-sage, #edf1e9);
  border-radius: 14px;
  font-size: 22px;
  line-height: 1;
}

.facility-card h3 {
  margin: 0 0 8px;
  color: var(--color-primary, #1b3a31);
  font-family: var(--font-display, Georgia, serif);
  font-size: 21px;
  font-weight: 500;
}

.facility-card p {
  margin: 0;
  color: var(--color-muted, #6b766f);
  font-size: 14px;
  line-height: 1.7;
}

/* =================================
   BOOKING SECTION
================================= */
.booking-section {
  position: relative;
  margin: clamp(48px, 7vw, 80px) var(--gutter, 24px);
  padding: clamp(56px, 8vw, 96px) 24px;
  overflow: hidden;
  background:
    radial-gradient(90% 120% at 85% 0%, #2c5948 0%, transparent 55%),
    var(--color-primary, #1b3a31);
  border-radius: var(--radius-lg, 26px);
  text-align: center;
}

.booking-section::before {
  content: "";
  position: absolute;
  top: -180px;
  right: -140px;
  width: 420px;
  height: 420px;
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 50%;
  pointer-events: none;
}

.booking-section::after {
  content: "";
  position: absolute;
  bottom: -220px;
  left: -160px;
  width: 420px;
  height: 420px;
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 50%;
  pointer-events: none;
}

.booking-content {
  position: relative;
  z-index: 1;
  max-width: 660px;
  margin: auto;
}

.booking-content .eyebrow {
  color: #dcc9ad;
}

.booking-content h2 {
  margin: 14px 0 16px;
  color: #fff;
  font-family: var(--font-display, Georgia, serif);
  font-size: clamp(34px, 5vw, 54px);
  font-weight: 500;
  line-height: 1.1;
  letter-spacing: -0.015em;
  text-wrap: balance;
}

.booking-content > p {
  max-width: 52ch;
  margin: 0 auto 30px;
  color: #c8d6cd;
  font-size: 16px;
  line-height: 1.8;
}

.button-light {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 50px;
  padding: 15px 28px;
  color: var(--color-primary, #1b3a31);
  background: #f8f4ec;
  border-radius: var(--radius-pill, 999px);
  font-weight: 700;
  font-size: 14px;
  text-decoration: none;
  box-shadow: 0 18px 36px -22px rgba(0, 0, 0, 0.6);
  transition: background var(--duration, 0.28s) var(--ease, ease),
    transform var(--duration, 0.28s) var(--ease, ease);
}

.button-light:hover {
  background: #fff;
  transform: translateY(-2px);
}

/* =================================
   RESPONSIVE
================================= */
@media (max-width: 960px) {
  .hero-container {
    grid-template-columns: 1fr;
    gap: 38px;
  }

  .hero-image {
    height: clamp(300px, 55vw, 460px);
  }

  .villa-grid,
  .facilities-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 640px) {
  .hero {
    padding-top: 48px;
  }

  .hero-image {
    height: 300px;
    border-radius: 80px var(--radius-md, 18px) var(--radius-md, 18px) var(--radius-md, 18px);
  }

  .hero-image::after {
    border-radius: 68px 10px 10px 10px;
  }

  .hero-statistics {
    justify-content: space-between;
    gap: 16px;
  }

  .hero-statistics strong {
    font-size: 22px;
  }

  .hero-statistics span {
    font-size: 10px;
  }

  .section-heading {
    flex-direction: column;
    align-items: flex-start;
    gap: 16px;
  }

  .villa-grid,
  .facilities-grid {
    grid-template-columns: 1fr;
  }

  .booking-section {
    margin: 48px 16px;
    padding: 52px 20px;
    border-radius: 20px;
  }
}

/* Loading Spinner */
.loading-spinner {
  display: inline-block;
  width: 26px;
  height: 26px;
  border: 3px solid rgba(27, 58, 49, 0.18);
  border-top-color: var(--color-primary, #1b3a31);
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}
</style>