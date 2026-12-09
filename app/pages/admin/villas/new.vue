<script setup lang="ts">
definePageMeta({ middleware: 'admin-auth' })

import { reactive, ref } from 'vue'
import { useAdminVillas } from '~/composables/useAdminVillas'
import type { AdminVillaCreatePayload } from '#shared/types/admin-villa'

// [PERBAIKAN AGEN DASHBOARD VILLA] Halaman CREATE villa (CRUD lengkap)
const { createVilla } = useAdminVillas()

const form = reactive({
  slug: '',
  name: '',
  location: '',
  description: '',
  pricePerNight: 100000,
  capacity: 2,
  bedrooms: 1,
  bathrooms: 1,
  imageUrl: '',
  galleryText: '',
  amenitiesText: '',
  isActive: true
})

const isSubmitting = ref(false)
const isUploading = ref(false)
const errorMessage = ref('')
const uploadMessage = ref('')

const splitLines = (value: string): string[] =>
  value
    .split(/[\n,]+/)
    .map((item) => item.trim())
    .filter(Boolean)

// [PERBAIKAN AGEN] Upload gambar utama langsung di form create
const handleImageUpload = async (event: Event) => {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return

  isUploading.value = true
  uploadMessage.value = ''

  try {
    const formData = new FormData()
    formData.append('image', file)

    const result = await $fetch<{
      success: boolean
      data: { url: string }
    }>('/api/admin/upload-image', { method: 'POST', body: formData })

    form.imageUrl = result.data.url
    uploadMessage.value = 'Gambar berhasil diupload. URL sudah diisi otomatis.'
  } catch (err: any) {
    uploadMessage.value = err.data?.statusMessage || err.statusMessage || 'Gagal mengupload gambar.'
  } finally {
    isUploading.value = false
    input.value = ''
  }
}

const handleSubmit = async () => {
  if (isSubmitting.value) return
  errorMessage.value = ''

  const payload: AdminVillaCreatePayload = {
    slug: form.slug.trim(),
    name: form.name.trim(),
    location: form.location.trim(),
    description: form.description.trim(),
    pricePerNight: form.pricePerNight,
    capacity: form.capacity,
    bedrooms: form.bedrooms,
    bathrooms: form.bathrooms,
    imageUrl: form.imageUrl.trim(),
    gallery: splitLines(form.galleryText),
    amenities: splitLines(form.amenitiesText),
    isActive: form.isActive
  }

  isSubmitting.value = true
  try {
    const result = await createVilla(payload)
    await navigateTo(`/admin/villas/${result.data.id}`)
  } catch (err: any) {
    errorMessage.value =
      err.data?.statusMessage ||
      err.statusMessage ||
      'Gagal menambah villa. Periksa kembali data yang diisi.'
  } finally {
    isSubmitting.value = false
  }
}
</script>

<template>
  <div class="admin-villa-new">
    <div class="page-header">
      <NuxtLink to="/admin/villas" class="back-button">← Kembali ke Manajemen Villa</NuxtLink>
      <span class="eyebrow">ADMIN PANEL</span>
      <h1>Tambah Villa Baru</h1>
      <p>Lengkapi data villa baru. Slug harus unik.</p>
    </div>

    <form class="form-card" @submit.prevent="handleSubmit">
      <div v-if="errorMessage" class="error-message" role="alert">{{ errorMessage }}</div>

      <h2 class="section-title">Informasi Dasar</h2>
      <div class="form-grid">
        <div class="form-group">
          <label for="villa-slug">Slug (uniku)</label>
          <input id="villa-slug" v-model="form.slug" type="text" placeholder="nusa" required />
        </div>
        <div class="form-group">
          <label for="villa-name">Nama Villa</label>
          <input id="villa-name" v-model="form.name" type="text" minlength="3" required />
        </div>
        <div class="form-group">
          <label for="villa-location">Lokasi</label>
          <input id="villa-location" v-model="form.location" type="text" minlength="3" required />
        </div>
        <div class="form-group">
          <label for="villa-price">Harga per Malam (Rp)</label>
          <input id="villa-price" v-model.number="form.pricePerNight" type="number" min="100000" step="1000" required />
        </div>
        <div class="form-group full">
          <label for="villa-description">Deskripsi</label>
          <textarea id="villa-description" v-model="form.description" rows="4" minlength="10" required></textarea>
        </div>
      </div>

      <h2 class="section-title">Kapasitas & Fasilitas</h2>
      <div class="form-grid">
        <div class="form-group">
          <label for="villa-capacity">Kapasitas (orang)</label>
          <input id="villa-capacity" v-model.number="form.capacity" type="number" min="1" max="50" required />
        </div>
        <div class="form-group">
          <label for="villa-bedrooms">Kamar Tidur</label>
          <input id="villa-bedrooms" v-model.number="form.bedrooms" type="number" min="1" max="20" required />
        </div>
        <div class="form-group">
          <label for="villa-bathrooms">Kamar Mandi</label>
          <input id="villa-bathrooms" v-model.number="form.bathrooms" type="number" min="1" max="20" required />
        </div>
        <div class="form-group">
          <label for="villa-amenities">Fasilitas (pisahkan dengan koma)</label>
          <input id="villa-amenities" v-model="form.amenitiesText" type="text" placeholder="WiFi, Kolam Renang, Dapur" />
        </div>
      </div>

      <h2 class="section-title">Gambar</h2>
      <div class="form-grid">
        <div class="form-group full">
          <label for="villa-image">URL Gambar Utama</label>
          <div class="image-row">
            <input
              id="villa-image"
              v-model="form.imageUrl"
              type="text"
              placeholder="https://... atau /api/villa-image/villas/....jpg"
              required
            />
            <label class="upload-label">
              {{ isUploading ? 'Mengupload...' : 'Upload' }}
              <input type="file" accept="image/jpeg,image/png,image/webp" class="hidden-input" @change="handleImageUpload" />
            </label>
          </div>
          <small v-if="uploadMessage" class="hint">{{ uploadMessage }}</small>
          <small class="hint">Boleh URL eksternal atau upload ke R2 (disarankan).</small>
        </div>
        <div class="form-group full">
          <label for="villa-gallery">Galeri (satu URL per baris / koma)</label>
          <textarea id="villa-gallery" v-model="form.galleryText" rows="3" placeholder="https://...&#10;https://..."></textarea>
        </div>
      </div>

      <label class="checkbox">
        <input v-model="form.isActive" type="checkbox" />
        Aktifkan villa ini setelah disimpan
      </label>

      <div class="form-actions">
        <button type="submit" class="btn-primary" :disabled="isSubmitting">
          {{ isSubmitting ? 'Menyimpan...' : 'Simpan Villa' }}
        </button>
        <NuxtLink to="/admin/villas" class="btn-secondary">Batal</NuxtLink>
      </div>
    </form>
  </div>
</template>

<style scoped>
.admin-villa-new {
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

.eyebrow {
  display: inline-block;
  color: var(--color-accent, #a9814f);
  font-weight: 700;
  font-size: 11px;
  letter-spacing: 0.2em;
}

.form-card {
  padding: clamp(20px, 3vw, 28px);
  background: var(--color-surface, #fffdf9);
  border: 1px solid var(--color-line, #e5e5da);
  border-radius: var(--radius-md, 18px);
  box-shadow: var(--shadow-sm, 0 1px 2px rgba(31, 43, 37, 0.05));
}

.section-title {
  margin: 8px 0 16px;
  padding-bottom: 10px;
  color: var(--color-primary, #1b3a31);
  font-family: var(--font-display, Georgia, serif);
  font-size: 19px;
  font-weight: 500;
  border-bottom: 1px solid var(--color-line, #e5e5da);
}

.section-title:not(:first-of-type) {
  margin-top: 28px;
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
  min-width: 0;
}

.form-group label {
  color: var(--color-primary, #1b3a31);
  font-size: 12.5px;
  font-weight: 600;
}

.form-group input,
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
  min-height: 96px;
  resize: vertical;
}

.form-group input:focus,
.form-group textarea:focus {
  border-color: #6f8f7e;
  box-shadow: 0 0 0 3px rgba(27, 58, 49, 0.12);
}

.hint {
  color: var(--color-muted, #6b766f);
  font-size: 11.5px;
  line-height: 1.5;
}

.image-row {
  display: flex;
  gap: 8px;
}

.image-row input {
  min-width: 0;
  flex: 1;
}

.upload-label {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 46px;
  padding: 11px 16px;
  background: var(--color-sage, #edf1e9);
  color: var(--color-primary, #1b3a31);
  border: 1px solid var(--color-line, #e5e5da);
  border-radius: 10px;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
  transition: background var(--duration, 0.28s) var(--ease, ease);
}

.upload-label:hover {
  background: #dfe8db;
}

.hidden-input {
  display: none;
}

.checkbox {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 20px;
  font-size: 13px;
  color: var(--color-muted, #6b766f);
  cursor: pointer;
}

.checkbox input {
  width: auto;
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
  margin-top: 24px;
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

  .image-row {
    flex-wrap: wrap;
  }

  .upload-label {
    flex: 1;
  }

  .form-actions > * {
    flex: 1;
  }
}
</style>
