<script setup lang="ts">
import { ref, watch, computed } from 'vue'
import { useRoute, useHead, useFetch } from '#app'
// ✅ PERBAIKAN 1: Import formatRupiah yang sebelumnya hilang
import { formatRupiah } from '~/utils/formatRupiah'
import type { VillaDetailApiResponse } from '#shared/types/villa-api'

const route = useRoute()
const slug = computed(() => String(route.params.slug ?? ''))

// [PERBAIKAN AGEN #6] Jangan pakai `key` statis dari slug awal. Nuxt dapat
// memakai ulang komponen saat pindah /villas/nusa -> /villas/senja; key lama
// akan menimpa cache villa sebelumnya dengan data villa baru. Biarkan Nuxt
// membuat cache key default dari URL fungsi yang reaktif di bawah.
const { data: villaResponse, pending, error } = await useFetch<VillaDetailApiResponse>(
  () => `/api/villas/by-slug/${encodeURIComponent(slug.value)}`
  // lazy: false (default) memastikan data di-fetch sebelum render untuk SEO yang baik
)

const villa = computed(() => villaResponse.value?.data)

// ======================================
// GALLERY LOGIC
// ======================================

const activeImage = ref('')

// Gambar utama selalu image_url (hasil upload R2), diikuti gallery tanpa duplikat.
// Ini memastikan foto terbaru yang di-upload admin selalu tampil sebagai gambar utama.
const galleryImages = computed(() => {
  if (!villa.value) return []

  const images: string[] = []

  // 1. image_url sebagai gambar utama (paling depan)
  if (villa.value.imageUrl) {
    images.push(villa.value.imageUrl)
  }

  // 2. Tambahkan foto gallery yang belum ada (hindari duplikat)
  const gallery = villa.value.gallery ?? []
  for (const g of gallery) {
    if (!images.includes(g)) {
      images.push(g)
    }
  }

  return images
})

// Inisialisasi gambar aktif saat data gallery tersedia
// [PERBAIKAN AGEN] Saat pindah villa (route param berubah tanpa remount),
// activeImage masih berisi URL villa lama. Reset bila tidak lagi ada di galeri.
watch(
  galleryImages,
  (images) => {
    if (images.length > 0 && !images.includes(activeImage.value)) {
      activeImage.value = images[0] ?? ''
    }
  },
  { immediate: true }
)

const selectImage = (image: string) => {
  activeImage.value = image
}

// ======================================
// SEO
// ======================================

// ✅ PERBAIKAN 4: Gunakan function return untuk reaktivitas useHead yang lebih bersih (Best Practice Nuxt 3)
useHead({
  title: () => (villa.value ? `${villa.value.name} | VillaStay` : 'Villa Detail | VillaStay'),
  meta: [
    {
      name: 'description',
      content: () => villa.value?.description ?? 'Informasi detail villa VillaStay.'
    }
  ]
})
</script>

<template>
  <!-- LOADING STATE -->
  <main v-if="pending" class="detail-state">
    <span class="loading-spinner"></span>
    <p>Sedang mengambil informasi villa...</p>
  </main>

  <!-- ERROR / NOT FOUND STATE -->
  <main v-else-if="error || !villa" class="detail-state" role="alert">
    <h2>Villa Tidak Ditemukan</h2>
    <p>
      Villa yang kamu cari mungkin tidak tersedia atau sudah dinonaktifkan.
    </p>
    <NuxtLink to="/" class="back-button">
      Kembali ke Beranda
    </NuxtLink>
  </main>

  <!-- DETAIL VILLA -->
  <main v-else class="detail-page">
    <div class="detail-container">
      
      <!-- BREADCRUMB -->
      <nav class="breadcrumb" aria-label="Breadcrumb">
        <NuxtLink to="/">Home</NuxtLink>
        <span aria-hidden="true">/</span>
        <NuxtLink to="/#villas">Our Villas</NuxtLink>
        <span aria-hidden="true">/</span>
        <strong aria-current="page">{{ villa.name }}</strong>
      </nav>

      <!-- ✅ PERBAIKAN 5: Pindahkan heading ke atas agar struktur grid tidak rusak -->
      <div class="detail-heading">
        <div>
          <span class="eyebrow">VILLA COLLECTION</span>
          <h1>{{ villa.name }}</h1>
          <p>📍 {{ villa.location }}</p>
        </div>
        <div class="heading-price">
          <strong>{{ formatRupiah(villa.pricePerNight) }}</strong>
          <span>/ malam</span>
        </div>
      </div>

      <!-- IMAGE GALLERY -->
      <section class="gallery-section" aria-label="Galeri Foto">
        <div class="main-image">
          <img
            :src="activeImage"
            :alt="`Foto utama ${villa.name}`"
            loading="eager"
          />
          <span class="image-label">{{ villa.name }}</span>
        </div>

        <div class="thumbnail-list">
          <button
            v-for="(image, index) in galleryImages"
            :key="image"
            type="button"
            class="thumbnail-button"
            :class="{ 'is-active': activeImage === image }"
            :aria-label="`Lihat foto ${index + 1}`"
            :aria-pressed="activeImage === image"
            @click="selectImage(image)"
          >
            <img
              :src="image"
              :alt="`${villa.name} foto ${index + 1}`"
              loading="lazy"
            />
          </button>
        </div>
      </section>

      <!-- MAIN DETAILS (2 Kolom) -->
      <div class="detail-layout">
        
        <!-- LEFT CONTENT -->
        <section class="detail-content">
          <div class="content-section">
            <h2>About This Villa</h2>
            <p>{{ villa.description }}</p>
            <p>
              Nikmati pengalaman menginap yang nyaman dengan berbagai fasilitas yang tersedia.
              Villa ini dapat menjadi pilihan yang tepat untuk liburan bersama keluarga maupun pasangan.
            </p>
          </div>

          <div class="content-section">
            <h2>Villa Information</h2>
            <div class="specification-grid">
              <div class="specification-item">
                <span aria-hidden="true">👥</span>
                <div>
                  <strong>{{ villa.capacity }} Orang</strong>
                  <small>Kapasitas maksimum</small>
                </div>
              </div>
              <div class="specification-item">
                <span aria-hidden="true">🛏</span>
                <div>
                  <strong>{{ villa.bedrooms }} Kamar</strong>
                  <small>Kamar tidur</small>
                </div>
              </div>
              <div class="specification-item">
                <span aria-hidden="true">🚿</span>
                <div>
                  <strong>{{ villa.bathrooms }} Kamar</strong>
                  <small>Kamar mandi</small>
                </div>
              </div>
              <div class="specification-item">
                <span aria-hidden="true">🏡</span>
                <div>
                  <strong>Private Stay</strong>
                  <small>Area menginap privat</small>
                </div>
              </div>
            </div>
          </div>

          <div class="content-section">
            <h2>Villa Facilities</h2>
            <p class="facility-intro">Fasilitas yang tersedia di {{ villa.name }}.</p>
            <div class="amenities-grid">
              <div v-for="amenity in villa.amenities" :key="amenity" class="amenity-item">
                <span aria-hidden="true">✓</span>
                {{ amenity }}
              </div>
            </div>
          </div>
        </section>

        <!-- RIGHT BOOKING CARD (Sticky) -->
        <aside class="booking-card">
          <span class="booking-label">YOUR STAY</span>
          <h2>Reserve This Villa</h2>
          
          <div class="booking-price">
            <strong>{{ formatRupiah(villa.pricePerNight) }}</strong>
            <span>/ malam</span>
          </div>

          <div class="booking-info">
            <div>
              <span>Kapasitas</span>
              <strong>{{ villa.capacity }} orang</strong>
            </div>
            <div>
              <span>Kamar tidur</span>
              <strong>{{ villa.bedrooms }} kamar</strong>
            </div>
            <div>
              <span>Kamar mandi</span>
              <strong>{{ villa.bathrooms }} kamar</strong>
            </div>
          </div>

          <!-- ✅ PERBAIKAN 6: Pastikan path sesuai. Jika form booking ada di homepage, ubah path menjadi '/' -->
          <NuxtLink
            :to="{ path: '/booking', query: { villa: villa.id } }"
            class="booking-button"
          >
            Book This Villa →
          </NuxtLink>

          <p class="booking-note">
            Pilih tanggal menginap dan jumlah tamu pada halaman reservasi.
          </p>

          <NuxtLink to="/#villas" class="back-link">
            ← Lihat Villa Lainnya
          </NuxtLink>
        </aside>

      </div>
    </div>
  </main>
</template>

<style scoped>
/* =================================
   MAIN PAGE
================================= */
.detail-page {
  min-height: 100vh;
  padding: clamp(24px, 4vw, 40px) 0 clamp(64px, 9vw, 100px);
  background: var(--color-background, #faf6ef);
}

.detail-container {
  max-width: 1240px;
  margin: auto;
  padding-inline: var(--gutter, 24px);
}

/* =================================
   BREADCRUMB
================================= */
.breadcrumb {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 22px;
  font-size: 12px;
  color: var(--color-muted, #6b766f);
}

.breadcrumb a {
  color: #7d6a50;
  text-decoration: none;
  transition: color var(--duration, 0.28s) var(--ease, ease);
}

.breadcrumb a:hover {
  color: var(--color-primary, #1b3a31);
}

.breadcrumb span {
  opacity: 0.5;
}

.breadcrumb strong {
  color: var(--color-primary, #1b3a31);
  font-weight: 500;
}

/* =================================
   HEADING
================================= */
.detail-heading {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  flex-wrap: wrap;
  gap: 18px 25px;
  margin-bottom: clamp(24px, 4vw, 36px);
}

.eyebrow,
.booking-label {
  color: var(--color-accent, #a9814f);
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.2em;
}

.detail-heading h1 {
  margin: 10px 0 8px;
  color: var(--color-primary, #1b3a31);
  font-family: var(--font-display, Georgia, serif);
  font-size: clamp(34px, 5vw, 50px);
  line-height: 1.08;
  letter-spacing: -0.02em;
  font-weight: 500;
}

.detail-heading p {
  margin: 0;
  color: var(--color-muted, #6b766f);
  font-size: 14px;
  font-weight: 500;
}

.heading-price {
  display: flex;
  align-items: baseline;
  gap: 6px;
  color: var(--color-muted, #6b766f);
  white-space: nowrap;
}

.heading-price strong {
  color: var(--color-primary, #1b3a31);
  font-family: var(--font-display, Georgia, serif);
  font-size: clamp(24px, 3vw, 30px);
  font-weight: 600;
}

.heading-price span {
  font-size: 12px;
}

/* =================================
   IMAGE GALLERY
================================= */
.gallery-section {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 124px;
  gap: 12px;
  margin-bottom: clamp(32px, 5vw, 48px);
}

.main-image {
  position: relative;
  height: clamp(320px, 45vw, 500px);
  overflow: hidden;
  background: var(--color-sage, #edf1e9);
  border-radius: var(--radius-lg, 26px);
}

.main-image img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform 0.7s var(--ease, ease);
}

.main-image:hover img {
  transform: scale(1.02);
}

.image-label {
  position: absolute;
  bottom: 18px;
  left: 18px;
  padding: 10px 16px;
  color: var(--color-primary, #1b3a31);
  background: rgba(255, 253, 249, 0.92);
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
  border-radius: var(--radius-pill, 999px);
  font-family: var(--font-sans, sans-serif);
  font-size: 12px;
  font-weight: 600;
  box-shadow: var(--shadow-sm, 0 1px 2px rgba(31, 43, 37, 0.05));
}

.thumbnail-list {
  display: grid;
  grid-auto-rows: 96px;
  gap: 10px;
  overflow-y: auto;
  padding-right: 2px;
  scrollbar-width: thin;
}

.thumbnail-button {
  padding: 0;
  overflow: hidden;
  border: 2px solid transparent;
  background: var(--color-sage, #edf1e9);
  border-radius: var(--radius-sm, 12px);
  cursor: pointer;
  transition: border-color var(--duration, 0.28s) var(--ease, ease);
}

.thumbnail-button img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  opacity: 0.72;
  transition: opacity var(--duration, 0.28s) var(--ease, ease);
}

.thumbnail-button:hover img,
.thumbnail-button.is-active img {
  opacity: 1;
}

.thumbnail-button.is-active {
  border-color: var(--color-primary, #1b3a31);
}

/* =================================
   DETAIL LAYOUT
================================= */
.detail-layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 360px;
  gap: clamp(32px, 5vw, 56px);
  align-items: start;
}

.detail-content {
  min-width: 0;
}

.content-section {
  padding-bottom: 32px;
  margin-bottom: 32px;
  border-bottom: 1px solid var(--color-line, #e5e5da);
}

.content-section:last-child {
  border-bottom: none;
  margin-bottom: 0;
  padding-bottom: 0;
}

.content-section h2 {
  margin: 0 0 14px;
  color: var(--color-primary, #1b3a31);
  font-family: var(--font-display, Georgia, serif);
  font-size: clamp(23px, 2.6vw, 27px);
  font-weight: 500;
  letter-spacing: -0.01em;
}

.content-section > p {
  margin: 0 0 12px;
  color: var(--color-muted, #6b766f);
  font-size: 15px;
  line-height: 1.85;
}

/* =================================
   SPECIFICATIONS
================================= */
.specification-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
  margin-top: 22px;
}

.specification-item {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 15px;
  background: var(--color-surface, #fffdf9);
  border: 1px solid var(--color-line, #e5e5da);
  border-radius: var(--radius-sm, 12px);
}

.specification-item > span {
  display: grid;
  width: 44px;
  height: 44px;
  flex-shrink: 0;
  place-items: center;
  background: var(--color-sage, #edf1e9);
  border-radius: 12px;
  font-size: 18px;
}

.specification-item div {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
}

.specification-item strong {
  color: var(--color-primary, #1b3a31);
  font-size: 14px;
}

.specification-item small {
  color: var(--color-muted, #6b766f);
  font-size: 12px;
}

/* =================================
   AMENITIES
================================= */
.facility-intro {
  margin: 0 0 18px;
  color: var(--color-muted, #6b766f);
  font-size: 14px;
}

.amenities-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.amenity-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  color: var(--color-primary, #1b3a31);
  background: var(--color-surface, #fffdf9);
  border: 1px solid var(--color-line, #e5e5da);
  border-radius: var(--radius-xs, 8px);
  font-size: 13.5px;
  font-weight: 500;
}

.amenity-item span {
  display: grid;
  width: 22px;
  height: 22px;
  flex-shrink: 0;
  place-items: center;
  color: #fff;
  background: var(--color-primary, #1b3a31);
  border-radius: 50%;
  font-size: 11px;
  font-weight: 700;
}

/* =================================
   BOOKING CARD
================================= */
.booking-card {
  position: sticky;
  top: 100px;
  padding: 26px;
  background: var(--color-surface, #fffdf9);
  border: 1px solid var(--color-line, #e5e5da);
  border-radius: var(--radius-lg, 26px);
  box-shadow: var(--shadow-md, 0 18px 40px -24px rgba(31, 43, 37, 0.28));
}

.booking-card h2 {
  margin: 8px 0 4px;
  color: var(--color-primary, #1b3a31);
  font-family: var(--font-display, Georgia, serif);
  font-size: 24px;
  font-weight: 500;
}

.booking-price {
  display: flex;
  align-items: baseline;
  gap: 7px;
  padding: 16px 0;
  border-bottom: 1px solid var(--color-line, #e5e5da);
}

.booking-price strong {
  color: var(--color-primary, #1b3a31);
  font-size: 27px;
  font-family: var(--font-display, Georgia, serif);
  font-weight: 600;
}

.booking-price span {
  color: var(--color-muted, #6b766f);
  font-size: 12px;
}

.booking-info {
  padding: 12px 0;
}

.booking-info div {
  display: flex;
  justify-content: space-between;
  gap: 10px;
  padding: 10px 0;
  color: var(--color-muted, #6b766f);
  font-size: 13px;
  border-bottom: 1px dashed var(--color-line, #e5e5da);
}

.booking-info div:last-child {
  border-bottom: none;
}

.booking-info strong {
  color: var(--color-primary, #1b3a31);
  font-weight: 600;
}

.booking-button {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 50px;
  padding: 14px 16px;
  margin-top: 12px;
  color: #fff;
  background: var(--color-primary, #1b3a31);
  border-radius: var(--radius-pill, 999px);
  text-align: center;
  text-decoration: none;
  font-size: 14px;
  font-weight: 700;
  transition: background var(--duration, 0.28s) var(--ease, ease),
    transform var(--duration, 0.28s) var(--ease, ease),
    box-shadow var(--duration, 0.28s) var(--ease, ease);
}

.booking-button:hover {
  background: var(--color-primary-deep, #122820);
  transform: translateY(-2px);
  box-shadow: 0 14px 26px -16px rgba(18, 40, 32, 0.8);
}

.booking-note {
  margin: 14px 0 0;
  color: var(--color-muted, #6b766f);
  font-size: 12px;
  line-height: 1.6;
  text-align: center;
}

.back-link {
  display: block;
  margin-top: 16px;
  color: var(--color-accent, #a9814f);
  text-align: center;
  text-decoration: none;
  font-size: 12.5px;
  font-weight: 600;
  transition: color var(--duration, 0.28s) var(--ease, ease);
}

.back-link:hover {
  color: var(--color-primary, #1b3a31);
}

/* =================================
   RESPONSIVE
================================= */
@media (max-width: 900px) {
  .detail-layout {
    grid-template-columns: 1fr;
    gap: 32px;
  }

  .booking-card {
    position: static;
    max-width: 100%;
  }
}

@media (max-width: 640px) {
  .detail-heading {
    flex-direction: column;
    align-items: flex-start;
    gap: 12px;
  }

  .gallery-section {
    grid-template-columns: 1fr;
  }

  .main-image {
    height: 280px;
    border-radius: var(--radius-md, 18px);
  }

  .thumbnail-list {
    grid-auto-flow: column;
    grid-auto-columns: 84px;
    grid-auto-rows: 72px;
    overflow-x: auto;
    overflow-y: hidden;
    padding-bottom: 4px;
  }

  .thumbnail-button img {
    height: 100%;
  }

  .specification-grid,
  .amenities-grid {
    grid-template-columns: 1fr;
  }

  .booking-card {
    padding: 22px;
  }
}

/* =================================
   STATES
================================= */
.detail-state {
  min-height: 60vh;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  gap: 15px;
  padding: 40px 24px;
  text-align: center;
}

.detail-state h2 {
  margin: 0;
  color: var(--color-primary, #1b3a31);
  font-family: var(--font-display, Georgia, serif);
  font-size: 26px;
  font-weight: 500;
}

.detail-state p {
  max-width: 450px;
  margin: 0;
  color: var(--color-muted, #6b766f);
  font-size: 14px;
  line-height: 1.8;
}

.back-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 46px;
  margin-top: 10px;
  padding: 12px 26px;
  color: #fff;
  background: var(--color-primary, #1b3a31);
  border-radius: var(--radius-pill, 999px);
  text-decoration: none;
  font-size: 14px;
  font-weight: 600;
  transition: background var(--duration, 0.28s) var(--ease, ease);
}

.back-button:hover {
  background: var(--color-primary-deep, #122820);
}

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

@media (prefers-reduced-motion: reduce) {
  .loading-spinner,
  .main-image img,
  .booking-button,
  .back-button,
  .breadcrumb a,
  .back-link {
    animation: none;
    transition: none;
  }
}
</style>