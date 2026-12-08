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
.admin-villa-new { padding: 2rem; max-width: 900px; margin: 0 auto; }
.page-header { margin-bottom: 2rem; }
.page-header h1 { font-size: 1.8rem; color: #183d32; margin: 0.5rem 0; }
.page-header p { color: #666; margin: 0; }
.back-button { display: inline-block; color: #38765c; text-decoration: none; font-weight: 600; margin-bottom: 1rem; }
.eyebrow { color: #a17d54; font-weight: bold; font-size: 11px; letter-spacing: 2px; }

.form-card { padding: 24px; background: white; border: 1px solid #e9eee9; border-radius: 12px; }
.section-title {
  color: #183d32;
  font-family: Georgia, serif;
  font-size: 18px;
  margin: 8px 0 16px;
  padding-bottom: 10px;
  border-bottom: 1px solid #e9eee9;
}
.section-title:not(:first-of-type) { margin-top: 28px; }

.form-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 18px; }
.full { grid-column: 1 / -1; }
.form-group { display: flex; flex-direction: column; gap: 6px; }
.form-group label { font-size: 13px; font-weight: 600; color: #183d32; }
.form-group input,
.form-group textarea {
  width: 100%;
  padding: 11px;
  border: 1px solid #dfe7df;
  border-radius: 7px;
  font-size: 14px;
  background: #fbfcfa;
  outline: none;
}
.form-group input:focus, .form-group textarea:focus { border-color: #38765c; }
.hint { color: #89918b; font-size: 11px; }

.image-row { display: flex; gap: 8px; }
.upload-label {
  padding: 11px 16px;
  background: #edf3ee;
  color: #183d32;
  border-radius: 7px;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
}
.hidden-input { display: none; }

.checkbox { display: flex; align-items: center; gap: 8px; margin-top: 20px; font-size: 13px; color: #556058; }
.checkbox input { width: auto; }

.error-message { padding: 1rem; background: #fee; color: #c33; border-radius: 6px; border: 1px solid #fcc; margin-bottom: 1rem; }
.form-actions { display: flex; gap: 12px; margin-top: 24px; }
.btn-primary, .btn-secondary {
  padding: 11px 20px;
  border-radius: 7px;
  font-size: 14px;
  font-weight: 600;
  text-decoration: none;
  cursor: pointer;
  border: none;
}
.btn-primary { background: #183d32; color: white; }
.btn-primary:disabled { opacity: 0.6; cursor: not-allowed; }
.btn-secondary { background: #edf3ee; color: #183d32; }
@media (max-width: 600px) { .form-grid { grid-template-columns: 1fr; } }
</style>
