<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import { useRoute } from '#app'
import type { AdminVilla } from '#shared/types/admin-villa'
// [PERBAIKAN AGEN DASHBOARD VILLA] formatter harga konsisten dengan halaman lain
import { formatRupiah } from '~/utils/formatRupiah'

definePageMeta({ middleware: 'admin-auth' })

const route = useRoute()

// [PERBAIKAN AGEN] ID reaktif: pindah antar villa tidak lagi menampilkan data lama
const villaId = computed(() => Number(route.params.id))

const { updateVilla, deleteVilla } = useAdminVillas()

// State untuk data villa
const villa = ref<AdminVilla | null>(null)
const loading = ref(true)
const error = ref('')

// ======================================
// STATE UPLOAD
// ======================================
const selectedFile = ref<File | null>(null)
const previewUrl = ref<string>('')
const isUploading = ref(false)
const uploadMessage = ref('')
const uploadMessageType = ref<'success' | 'error'>('success')

// [PERBAIKAN AGEN] State upload galeri (multiple)
const galleryFiles = ref<File[]>([])
const isGalleryUploading = ref(false)
const galleryMessage = ref('')

const MAX_FILE_SIZE = 5 * 1024 * 1024 // 5 MB
const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp']

const showUploadMessage = (message: string, type: 'success' | 'error') => {
  uploadMessage.value = message
  uploadMessageType.value = type
}

// ======================================
// FETCH DATA VILLA
// ======================================
const reloadVilla = async () => {
  loading.value = true
  error.value = ''
  try {
    const response = await $fetch<{ success: true; data: AdminVilla }>(
      `/api/admin/villas/${villaId.value}`
    )
    villa.value = response.data
  } catch (err: any) {
    error.value = err.data?.statusMessage || err.statusMessage || 'Gagal memuat data villa.'
  } finally {
    loading.value = false
  }
}

watch(villaId, (id) => {
  if (!Number.isInteger(id) || id < 1) {
    error.value = 'ID villa tidak valid.'
    loading.value = false
    villa.value = null
    return
  }
  // [PERBAIKAN AGEN] $fetch tidak meneruskan cookie saat SSR;
  // middleware sudah mengecek sesi di server, data diambil setelah hydration.
  if (import.meta.client) {
    reloadVilla()
  }
}, { immediate: true })

// ======================================
// HANDLER UPLOAD GAMBAR UTAMA
// ======================================

const handleFileSelect = (event: Event) => {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]

  if (!file) return

  if (!ALLOWED_TYPES.includes(file.type)) {
    showUploadMessage('Format file tidak didukung. Gunakan JPG, PNG, atau WebP.', 'error')
    input.value = ''
    return
  }

  if (file.size > MAX_FILE_SIZE) {
    showUploadMessage('Ukuran file terlalu besar. Maksimal 5 MB.', 'error')
    input.value = ''
    return
  }

  selectedFile.value = file

  const reader = new FileReader()
  reader.onload = (e) => {
    previewUrl.value = e.target?.result as string
  }
  reader.readAsDataURL(file)

  uploadMessage.value = ''
}

const handleUpload = async () => {
  if (!selectedFile.value) return

  isUploading.value = true
  uploadMessage.value = ''

  let uploadedUrl: string | null = null

  try {
    // 1. Upload ke R2
    const formData = new FormData()
    formData.append('image', selectedFile.value)

    const uploadResponse = await $fetch<{
      success: boolean
      data: { filename: string; url: string }
    }>('/api/admin/upload-image', {
      method: 'POST',
      body: formData
    })

    uploadedUrl = uploadResponse.data.url

    // 2. Update villa dengan URL baru via composable (PATCH)
    await updateVilla(villaId.value, { imageUrl: uploadedUrl })

    // 3. Refresh data villa dari server
    await reloadVilla()

    resetUpload()
    showUploadMessage('Gambar berhasil diupload dan disimpan!', 'success')

  } catch (err: any) {
    // [PERBAIKAN AGEN] Rollback: jika PATCH gagal, hapus objek R2 yang baru
    if (uploadedUrl) {
      await $fetch('/api/admin/upload-image', {
        method: 'DELETE',
        body: { url: uploadedUrl }
      }).catch(() => {})
    }
    showUploadMessage(err.data?.statusMessage || err.statusMessage || 'Gagal mengupload gambar.', 'error')
  } finally {
    isUploading.value = false
  }
}

const resetUpload = () => {
  selectedFile.value = null
  previewUrl.value = ''
  uploadMessage.value = ''
  uploadMessageType.value = 'success'
  const input = document.getElementById('image-upload') as HTMLInputElement
  if (input) input.value = ''
}

// ======================================
// [PERBAIKAN AGEN] HANDLER UPLOAD GALERI
// ======================================
const handleGallerySelect = (event: Event) => {
  const input = event.target as HTMLInputElement
  const files = Array.from(input.files ?? [])

  const valid = files.filter((file) => {
    if (!ALLOWED_TYPES.includes(file.type)) return false
    if (file.size > MAX_FILE_SIZE) return false
    return true
  })

  if (valid.length !== files.length) {
    galleryMessage.value = 'Ada file yang ditolak (format/ukuran tidak valid).'
  } else {
    galleryMessage.value = ''
  }

  galleryFiles.value = valid
}

const uploadGallery = async () => {
  if (galleryFiles.value.length === 0 || !villa.value) return

  isGalleryUploading.value = true
  galleryMessage.value = ''

  try {
    const formData = new FormData()
    for (const file of galleryFiles.value) {
      formData.append('images', file)
    }

    await $fetch(`/api/admin/villas/${villaId.value}/gallery`, {
      method: 'POST',
      body: formData
    })

    galleryFiles.value = []
    const input = document.getElementById('gallery-upload') as HTMLInputElement
    if (input) input.value = ''

    await reloadVilla()
    galleryMessage.value = 'Foto galeri berhasil ditambahkan.'
  } catch (err: any) {
    galleryMessage.value = err.data?.statusMessage || err.statusMessage || 'Gagal mengupload galeri.'
  } finally {
    isGalleryUploading.value = false
  }
}

const removeGalleryImage = async (url: string) => {
  if (!confirm('Hapus foto ini dari galeri?')) return

  try {
    await $fetch(`/api/admin/villas/${villaId.value}/gallery`, {
      method: 'DELETE',
      body: { url }
    })
    await reloadVilla()
    galleryMessage.value = 'Foto galeri berhasil dihapus.'
  } catch (err: any) {
    galleryMessage.value = err.data?.statusMessage || err.statusMessage || 'Gagal menghapus foto.'
  }
}

const setAsMainImage = async (url: string) => {
  try {
    await updateVilla(villaId.value, { imageUrl: url })
    await reloadVilla()
    showUploadMessage('Foto galeri dijadikan gambar utama.', 'success')
  } catch (err: any) {
    showUploadMessage(err.data?.statusMessage || 'Gagal mengubah gambar utama.', 'error')
  }
}

// ======================================
// [PERBAIKAN AGEN DASHBOARD VILLA] EDIT & DELETE VILLA
// ======================================
const editMode = ref(false)
const isSavingVilla = ref(false)
const editMessage = ref('')
const editForm = reactive({
  slug: '',
  name: '',
  location: '',
  description: '',
  pricePerNight: 100000,
  capacity: 1,
  bedrooms: 1,
  bathrooms: 1,
  amenitiesText: '',
  isActive: 1,
  timezone: 'Asia/Makassar' // [PERBAIKAN AGEN DASHBOARD VILLA]
})

const splitLines = (value: string): string[] =>
  value.split(/[\n,]+/).map((item) => item.trim()).filter(Boolean)

const startEditVilla = () => {
  if (!villa.value) return
  const v = villa.value
  editForm.slug = v.slug
  editForm.name = v.name
  editForm.location = v.location
  editForm.description = v.description
  editForm.pricePerNight = v.pricePerNight
  editForm.capacity = v.capacity
  editForm.bedrooms = v.bedrooms
  editForm.bathrooms = v.bathrooms
  editForm.amenitiesText = (v.amenities ?? []).join(', ')
  editForm.isActive = v.isActive
  editForm.timezone = v.timezone || 'Asia/Makassar'
  editMessage.value = ''
  editMode.value = true
}

const saveVilla = async () => {
  if (!confirm('Simpan perubahan data villa?')) return

  isSavingVilla.value = true
  editMessage.value = ''
  try {
    await updateVilla(villaId.value, {
      slug: editForm.slug,
      name: editForm.name,
      location: editForm.location,
      description: editForm.description,
      pricePerNight: editForm.pricePerNight,
      capacity: editForm.capacity,
      bedrooms: editForm.bedrooms,
      bathrooms: editForm.bathrooms,
      amenities: splitLines(editForm.amenitiesText),
      isActive: editForm.isActive,
      timezone: editForm.timezone
    })
    editMode.value = false
    await reloadVilla()
    editMessage.value = 'Data villa berhasil disimpan.'
  } catch (err: any) {
    editMessage.value = err.data?.statusMessage || err.statusMessage || 'Gagal menyimpan data villa.'
  } finally {
    isSavingVilla.value = false
  }
}

const handleDeleteVilla = async () => {
  if (!villa.value) return
  if (!confirm(`Hapus villa "${villa.value.name}"? Tindakan ini permanen.`)) return

  isSavingVilla.value = true
  editMessage.value = ''
  try {
    await deleteVilla(villaId.value)
    await navigateTo('/admin/villas')
  } catch (err: any) {
    editMessage.value =
      err.data?.statusMessage ||
      err.statusMessage ||
      'Villa tidak bisa dihapus (mungkin masih punya reservasi).'
  } finally {
    isSavingVilla.value = false
  }
}
</script>

<template>
  <main class="admin-page">
    <div class="admin-container">
      
      <!-- Header -->
      <div class="page-header">
        <div>
          <h1>Detail & Edit Villa</h1>
          <NuxtLink to="/admin/villas" class="btn-back">← Kembali ke Daftar Villa</NuxtLink>
        </div>
        <!-- [PERBAIKAN AGEN DASHBOARD VILLA] Aksi edit & hapus villa -->
        <div v-if="villa && !editMode" class="header-actions">
          <button type="button" class="btn-upload" @click="startEditVilla">✏️ Edit Data</button>
          <button type="button" class="btn-delete" :disabled="isSavingVilla" @click="handleDeleteVilla">
            🗑️ Hapus Villa
          </button>
        </div>
      </div>

      <!-- Loading State -->
      <div v-if="loading" class="loading-state">
        <span class="spinner"></span>
        <p>Memuat data villa...</p>
      </div>

      <!-- Error State -->
      <div v-else-if="error" class="error-state" role="alert">
        <p>❌ {{ error }}</p>
      </div>

      <!-- Villa Data Display -->
      <div v-else-if="villa" class="villa-details">

        <!-- [PERBAIKAN AGEN DASHBOARD VILLA] FORM EDIT DATA VILLA -->
        <section v-if="editMode" class="detail-section edit-villa-section">
          <h2>Edit Data Villa</h2>

          <div class="edit-villa-grid">
            <div class="form-group">
              <label for="edit-slug">Slug</label>
              <input id="edit-slug" v-model="editForm.slug" type="text" />
            </div>
            <div class="form-group">
              <label for="edit-name">Nama Villa</label>
              <input id="edit-name" v-model="editForm.name" type="text" />
            </div>
            <div class="form-group full-width-edit">
              <label for="edit-location">Lokasi</label>
              <input id="edit-location" v-model="editForm.location" type="text" />
            </div>
            <div class="form-group full-width-edit">
              <label for="edit-description">Deskripsi</label>
              <textarea id="edit-description" v-model="editForm.description" rows="3"></textarea>
            </div>
            <div class="form-group">
              <label for="edit-price">Harga per Malam (Rp)</label>
              <input id="edit-price" v-model.number="editForm.pricePerNight" type="number" min="100000" />
            </div>
            <div class="form-group">
              <label for="edit-capacity">Kapasitas</label>
              <input id="edit-capacity" v-model.number="editForm.capacity" type="number" min="1" max="50" />
            </div>
            <div class="form-group">
              <label for="edit-bedrooms">Kamar Tidur</label>
              <input id="edit-bedrooms" v-model.number="editForm.bedrooms" type="number" min="1" max="20" />
            </div>
            <div class="form-group">
              <label for="edit-bathrooms">Kamar Mandi</label>
              <input id="edit-bathrooms" v-model.number="editForm.bathrooms" type="number" min="1" max="20" />
            </div>
            <div class="form-group full-width-edit">
              <label for="edit-amenities">Fasilitas (pisahkan dengan koma)</label>
              <input id="edit-amenities" v-model="editForm.amenitiesText" type="text" />
            </div>
            <div class="form-group full-width-edit">
              <label for="edit-active">Status</label>
              <select id="edit-active" v-model.number="editForm.isActive">
                <option :value="1">Aktif</option>
                <option :value="0">Nonaktif</option>
              </select>
            </div>
            <!-- [PERBAIKAN AGEN DASHBOARD VILLA] Timezone dipakai validasi booking -->
            <div class="form-group full-width-edit">
              <label for="edit-timezone">Timezone (IANA)</label>
              <input id="edit-timezone" v-model="editForm.timezone" type="text" placeholder="Asia/Makassar" />
            </div>
          </div>

          <div v-if="editMessage" class="upload-message" :class="editMessage.includes('berhasil') ? 'success' : 'error'">
            {{ editMessage }}
          </div>

          <div class="upload-actions">
            <button type="button" class="btn-upload" :disabled="isSavingVilla" @click="saveVilla">
              {{ isSavingVilla ? 'Menyimpan...' : 'Simpan Perubahan' }}
            </button>
            <button type="button" class="btn-cancel" :disabled="isSavingVilla" @click="editMode = false">
              Batal
            </button>
          </div>
        </section>

        <!-- Info Dasar -->
        <section class="detail-section">
          <h2>Informasi Dasar</h2>
          <div class="detail-grid">
            <div class="detail-item">
              <span class="label">ID</span>
              <span class="value">{{ villa.id }}</span>
            </div>
            <div class="detail-item">
              <span class="label">Slug</span>
              <span class="value">{{ villa.slug }}</span>
            </div>
            <div class="detail-item full-width">
              <span class="label">Nama Villa</span>
              <span class="value">{{ villa.name }}</span>
            </div>
            <div class="detail-item full-width">
              <span class="label">Lokasi</span>
              <span class="value">{{ villa.location }}</span>
            </div>
            <!-- [PERBAIKAN AGEN DASHBOARD VILLA] -->
            <div class="detail-item full-width">
              <span class="label">Timezone</span>
              <span class="value">{{ villa.timezone || 'Asia/Makassar' }}</span>
            </div>
          </div>
        </section>

        <!-- Harga & Kapasitas -->
        <section class="detail-section">
          <h2>Harga & Kapasitas</h2>
          <div class="detail-grid">
            <div class="detail-item">
              <span class="label">Harga per Malam</span>
              <!-- [PERBAIKAN AGEN DASHBOARD VILLA] pakai formatter bersama -->
              <span class="value">{{ formatRupiah(villa.pricePerNight) }}</span>
            </div>
            <div class="detail-item">
              <span class="label">Kapasitas</span>
              <span class="value">{{ villa.capacity }} orang</span>
            </div>
            <div class="detail-item">
              <span class="label">Kamar Tidur</span>
              <span class="value">{{ villa.bedrooms }}</span>
            </div>
            <div class="detail-item">
              <span class="label">Kamar Mandi</span>
              <span class="value">{{ villa.bathrooms }}</span>
            </div>
            <div class="detail-item">
              <span class="label">Status</span>
              <!-- [PERBAIKAN AGEN DASHBOARD VILLA] konsisten dengan tipe number 0/1 -->
              <span class="value" :class="villa.isActive === 1 ? 'active' : 'inactive'">
                {{ villa.isActive === 1 ? 'Aktif' : 'Nonaktif' }}
              </span>
            </div>
          </div>
        </section>

        <!-- Deskripsi -->
        <section class="detail-section">
          <h2>Deskripsi</h2>
          <p class="description-text">{{ villa.description }}</p>
        </section>

        <!-- Gambar Utama -->
        <section class="detail-section">
          <h2>Gambar Utama</h2>
          <div class="image-preview">
            <img :src="villa.imageUrl" :alt="villa.name" />
          </div>
          <p class="image-url">{{ villa.imageUrl }}</p>
        </section>

        <!-- Galeri -->
        <!-- [PERBAIKAN AGEN] Galeri kini bisa di-upload, dijadikan utama, & dihapus -->
        <section class="detail-section">
          <h2>Galeri ({{ villa.gallery?.length ?? 0 }} foto)</h2>

          <div v-if="villa.gallery && villa.gallery.length > 0" class="gallery-grid">
            <div v-for="(img, index) in villa.gallery" :key="`${img}-${index}`" class="gallery-item">
              <img :src="img" :alt="`${villa.name} - ${Number(index) + 1}`" />
              <div class="gallery-actions">
                <button type="button" title="Jadikan gambar utama" @click="setAsMainImage(img)">⭐</button>
                <button type="button" title="Hapus foto" @click="removeGalleryImage(img)">🗑️</button>
              </div>
            </div>
          </div>
          <p v-else class="upload-hint">Belum ada foto galeri.</p>

          <div class="upload-controls gallery-controls">
            <label for="gallery-upload" class="upload-label">
              <span class="upload-icon">🖼️</span>
              <span>{{ galleryFiles.length ? `${galleryFiles.length} foto dipilih` : 'Pilih foto galeri...' }}</span>
            </label>
            <input
              id="gallery-upload"
              type="file"
              multiple
              accept="image/jpeg,image/png,image/webp"
              class="upload-input"
              @change="handleGallerySelect"
            />
            <p class="upload-hint">Maksimal 10 foto per upload, 5 MB per foto, total 20 foto.</p>
            <button
              type="button"
              class="btn-upload"
              :disabled="galleryFiles.length === 0 || isGalleryUploading"
              @click="uploadGallery"
            >
              {{ isGalleryUploading ? 'Mengupload...' : 'Tambah ke Galeri' }}
            </button>
            <p v-if="galleryMessage" class="upload-message">{{ galleryMessage }}</p>
          </div>
        </section>

        <!-- Amenities -->
        <section class="detail-section" v-if="villa.amenities && villa.amenities.length > 0">
          <h2>Fasilitas</h2>
          <ul class="amenities-list">
            <li v-for="(amenity, index) in villa.amenities" :key="index">{{ amenity }}</li>
          </ul>
        </section>

        <!-- ====================================== -->
        <!-- UPLOAD GAMBAR BARU -->
        <!-- ====================================== -->
        <section class="detail-section upload-section">
          <h2>📤 Upload Gambar Utama Baru</h2>

          <!-- Input File -->
          <div class="upload-controls">
            <label for="image-upload" class="upload-label">
              <span class="upload-icon">📁</span>
              <span>{{ selectedFile ? selectedFile.name : 'Pilih gambar...' }}</span>
            </label>
            <input
              id="image-upload"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              class="upload-input"
              @change="handleFileSelect"
            />
            <p class="upload-hint">Format: JPG, PNG, WebP. Maksimal 5 MB.</p>
          </div>

          <!-- Preview -->
          <div v-if="previewUrl" class="preview-container">
            <img :src="previewUrl" alt="Preview" class="preview-image" />
          </div>

          <!-- Tombol Aksi -->
          <div class="upload-actions">
            <button
              type="button"
              class="btn-upload"
              :disabled="!selectedFile || isUploading"
              @click="handleUpload"
            >
              <span v-if="isUploading" class="spinner-small"></span>
              {{ isUploading ? 'Mengupload...' : 'Upload & Simpan' }}
            </button>
            <button
              v-if="selectedFile && !isUploading"
              type="button"
              class="btn-cancel"
              @click="resetUpload"
            >
              Batal
            </button>
          </div>

          <!-- Pesan Status -->
          <div v-if="uploadMessage" class="upload-message" :class="uploadMessageType">
            {{ uploadMessage }}
          </div>
        </section>

      </div>

    </div>
  </main>
</template>

<style scoped>
.admin-page {
  min-height: 100vh;
  padding: clamp(24px, 4vw, 40px) var(--gutter, 24px);
  background: var(--color-background, #faf6ef);
}

.admin-container {
  max-width: 960px;
  margin: 0 auto;
}

.page-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 16px;
  margin-bottom: 28px;
}

.page-header h1 {
  margin: 0 0 8px;
  color: var(--color-primary, #1b3a31);
  font-family: var(--font-display, Georgia, serif);
  font-size: clamp(28px, 4vw, 34px);
  font-weight: 500;
  line-height: 1.1;
  letter-spacing: -0.02em;
}

.btn-back {
  display: inline-flex;
  align-items: center;
  min-height: 36px;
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

.btn-back:hover {
  background: var(--color-sage, #edf1e9);
  border-color: var(--color-primary, #1b3a31);
}

.header-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.btn-upload {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 42px;
  padding: 10px 18px;
  background: var(--color-primary, #1b3a31);
  color: #fff;
  border: 1px solid transparent;
  border-radius: var(--radius-pill, 999px);
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: background var(--duration, 0.28s) var(--ease, ease),
    transform var(--duration, 0.28s) var(--ease, ease);
}

.btn-upload:hover:not(:disabled) {
  background: var(--color-primary-deep, #122820);
  transform: translateY(-1px);
}

.btn-upload:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.btn-delete {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 42px;
  padding: 10px 18px;
  background: #fff0f0;
  color: var(--color-danger, #a8322a);
  border: 1px solid #f0cccc;
  border-radius: var(--radius-pill, 999px);
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: background var(--duration, 0.28s) var(--ease, ease);
}

.btn-delete:hover:not(:disabled) {
  background: #fbe3e3;
}

.btn-delete:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

/* ---------- Form edit villa ---------- */

.edit-villa-section {
  border-left: 4px solid var(--color-secondary, #c8a97e);
}

.edit-villa-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
}

.full-width-edit {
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
.form-group textarea,
.form-group select {
  width: 100%;
  min-height: 44px;
  padding: 10px 12px;
  border: 1px solid #dfe0d5;
  border-radius: 10px;
  font-size: 13.5px;
  background: #fffefb;
  outline: none;
  transition: border-color var(--duration, 0.28s) var(--ease, ease),
    box-shadow var(--duration, 0.28s) var(--ease, ease);
}

.form-group textarea {
  min-height: 84px;
  resize: vertical;
}

.form-group input:focus,
.form-group textarea:focus,
.form-group select:focus {
  border-color: #6f8f7e;
  box-shadow: 0 0 0 3px rgba(27, 58, 49, 0.12);
}

.edit-villa-section .upload-actions {
  margin-top: 18px;
}

/* ---------- Loading & error ---------- */

.loading-state,
.error-state {
  padding: 56px 24px;
  text-align: center;
  background: var(--color-surface, #fffdf9);
  border: 1px solid var(--color-line, #e5e5da);
  border-radius: var(--radius-md, 18px);
  box-shadow: var(--shadow-sm, 0 1px 2px rgba(31, 43, 37, 0.05));
}

.loading-state p {
  margin: 14px 0 0;
  color: var(--color-muted, #6b766f);
  font-size: 14px;
}

.spinner {
  display: inline-block;
  width: 32px;
  height: 32px;
  border: 3px solid rgba(27, 58, 49, 0.16);
  border-top-color: var(--color-primary, #1b3a31);
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

.error-state p {
  margin: 0;
  color: var(--color-danger, #a8322a);
  font-size: 14px;
}

/* ---------- Detail sections ---------- */

.villa-details {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.detail-section {
  padding: clamp(18px, 3vw, 24px);
  background: var(--color-surface, #fffdf9);
  border: 1px solid var(--color-line, #e5e5da);
  border-radius: var(--radius-md, 18px);
  box-shadow: var(--shadow-sm, 0 1px 2px rgba(31, 43, 37, 0.05));
}

.detail-section h2 {
  margin: 0 0 16px;
  padding-bottom: 12px;
  color: var(--color-primary, #1b3a31);
  font-family: var(--font-display, Georgia, serif);
  font-size: 19px;
  font-weight: 500;
  border-bottom: 1px solid var(--color-line, #e5e5da);
}

.detail-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
}

.detail-item {
  display: flex;
  flex-direction: column;
  gap: 5px;
  min-width: 0;
}

.detail-item.full-width {
  grid-column: 1 / -1;
}

.detail-item .label {
  color: var(--color-muted, #6b766f);
  font-size: 10.5px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.08em;
}

.detail-item .value {
  color: var(--color-text, #1f2b25);
  font-size: 14px;
  font-weight: 600;
  overflow-wrap: anywhere;
}

.detail-item .value.active {
  color: #226b45;
  font-weight: 700;
}

.detail-item .value.inactive {
  color: var(--color-danger, #a8322a);
  font-weight: 700;
}

.description-text {
  margin: 0;
  color: var(--color-muted, #6b766f);
  font-size: 14px;
  line-height: 1.75;
}

/* ---------- Images ---------- */

.image-preview {
  margin-bottom: 12px;
  overflow: hidden;
  border: 1px solid var(--color-line, #e5e5da);
  border-radius: 12px;
  background: var(--color-sage, #edf1e9);
}

.image-preview img {
  display: block;
  width: 100%;
  height: auto;
  max-height: 420px;
  object-fit: cover;
}

.image-url {
  margin: 0;
  color: var(--color-muted, #6b766f);
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 11.5px;
  word-break: break-all;
}

/* ---------- Gallery ---------- */

.gallery-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
}

.gallery-item {
  position: relative;
  overflow: hidden;
  aspect-ratio: 4 / 3;
  border: 1px solid var(--color-line, #e5e5da);
  border-radius: 12px;
  background: var(--color-sage, #edf1e9);
}

.gallery-item img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform 0.5s var(--ease, ease);
}

.gallery-item:hover img {
  transform: scale(1.04);
}

.gallery-actions {
  position: absolute;
  inset: auto 0 0 0;
  display: flex;
  justify-content: flex-end;
  gap: 6px;
  padding: 8px;
  background: linear-gradient(transparent, rgba(0, 0, 0, 0.55));
}

.gallery-actions button {
  border: none;
  background: rgba(255, 255, 255, 0.92);
  border-radius: 8px;
  padding: 4px 7px;
  cursor: pointer;
  font-size: 12px;
  line-height: 1.4;
  transition: background var(--duration, 0.28s) var(--ease, ease);
}

.gallery-actions button:hover {
  background: #fff;
}

.gallery-controls {
  margin-top: 16px;
  margin-bottom: 0;
}

.gallery-controls .btn-upload {
  align-self: flex-start;
}

/* ---------- Amenities ---------- */

.amenities-list {
  list-style: none;
  padding: 0;
  margin: 0;
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.amenities-list li {
  padding: 6px 12px;
  background: var(--color-sage, #edf1e9);
  color: var(--color-text, #1f2b25);
  border: 1px solid var(--color-line, #e5e5da);
  border-radius: var(--radius-pill, 999px);
  font-size: 12.5px;
}

/* ---------- Upload ---------- */

.upload-section {
  border: 1.5px dashed var(--color-line-strong, #d3d5c8);
  background: #faf8f1;
}

.upload-controls {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-bottom: 16px;
}

.upload-label {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  max-width: fit-content;
  padding: 12px 16px;
  background: var(--color-surface, #fffdf9);
  border: 1.5px dashed var(--color-line-strong, #d3d5c8);
  border-radius: 12px;
  cursor: pointer;
  color: var(--color-text, #1f2b25);
  font-size: 13.5px;
  transition: background var(--duration, 0.28s) var(--ease, ease),
    border-color var(--duration, 0.28s) var(--ease, ease);
}

.upload-label:hover {
  border-color: var(--color-primary, #1b3a31);
  background: var(--color-sage, #edf1e9);
}

.upload-input {
  display: none;
}

.upload-hint {
  margin: 0;
  color: var(--color-muted, #6b766f);
  font-size: 12px;
  line-height: 1.5;
}

.preview-container {
  max-width: 400px;
  margin: 16px 0;
  overflow: hidden;
  border: 1px solid var(--color-line, #e5e5da);
  border-radius: 12px;
}

.preview-image {
  display: block;
  width: 100%;
  height: auto;
}

.upload-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 16px;
}

.btn-cancel {
  min-height: 42px;
  padding: 10px 22px;
  background: transparent;
  color: var(--color-primary, #1b3a31);
  border: 1px solid var(--color-line-strong, #d3d5c8);
  border-radius: var(--radius-pill, 999px);
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: background var(--duration, 0.28s) var(--ease, ease),
    border-color var(--duration, 0.28s) var(--ease, ease);
}

.btn-cancel:hover {
  background: var(--color-sage, #edf1e9);
  border-color: var(--color-primary, #1b3a31);
}

.spinner-small {
  display: inline-block;
  width: 14px;
  height: 14px;
  border: 2px solid rgba(255, 255, 255, 0.4);
  border-top-color: #fff;
  border-radius: 50%;
  animation: spin 0.7s linear infinite;
}

.upload-message {
  margin-top: 16px;
  padding: 12px 16px;
  border-radius: 10px;
  font-size: 13px;
  line-height: 1.6;
}

.upload-message.success {
  background: #e5f4e9;
  color: #226b45;
  border: 1px solid #cfe8d6;
}

.upload-message.error {
  background: #fff0f0;
  color: var(--color-danger, #a8322a);
  border: 1px solid #f0cccc;
}

@media (max-width: 600px) {
  .page-header {
    align-items: flex-start;
  }

  .header-actions {
    width: 100%;
  }

  .header-actions > * {
    flex: 1;
  }

  .detail-grid {
    grid-template-columns: 1fr;
  }

  .gallery-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .edit-villa-grid {
    grid-template-columns: 1fr;
  }

  .upload-actions > * {
    flex: 1;
  }
}
</style>
