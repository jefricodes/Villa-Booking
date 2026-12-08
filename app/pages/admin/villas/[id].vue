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
  padding: 40px 32px;
  background: #f5f6f0;
  min-height: 100vh;
}

.admin-container {
  max-width: 900px;
  margin: 0 auto;
}

.page-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 32px;
}

.page-header h1 {
  color: #183d32;
  font-family: Georgia, serif;
  font-size: 28px;
  margin: 0;
}

.btn-back {
  color: #38765c;
  text-decoration: none;
  font-size: 14px;
  font-weight: 600;
  transition: color 0.2s;
}

.btn-back:hover {
  color: #183d32;
}

/* [PERBAIKAN AGEN DASHBOARD VILLA] Aksi header & form edit */
.header-actions {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
}

.btn-delete {
  padding: 12px 20px;
  background: #fff0f0;
  color: #a52d2d;
  border: 1px solid #f0cccc;
  border-radius: 7px;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
}

.btn-delete:disabled { opacity: 0.6; cursor: not-allowed; }

.edit-villa-section { border-left: 4px solid #a17d54; }

.edit-villa-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 14px;
}

.full-width-edit { grid-column: 1 / -1; }

.form-group {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.form-group label {
  color: #183d32;
  font-size: 12px;
  font-weight: 600;
}

.form-group input,
.form-group textarea,
.form-group select {
  width: 100%;
  padding: 10px;
  border: 1px solid #dfe7df;
  border-radius: 6px;
  font-size: 13px;
  background: #fbfcfa;
  outline: none;
}

.form-group input:focus,
.form-group textarea:focus,
.form-group select:focus { border-color: #38765c; }

.edit-villa-section .upload-actions { margin-top: 18px; }

@media (max-width: 600px) {
  .edit-villa-grid { grid-template-columns: 1fr; }
}

/* Loading & Error States */
.loading-state, .error-state {
  text-align: center;
  padding: 60px 20px;
  background: white;
  border-radius: 12px;
}

.spinner {
  display: inline-block;
  width: 32px;
  height: 32px;
  border: 3px solid #e4eae3;
  border-top-color: #38765c;
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

.error-state p {
  color: #a52d2d;
  font-size: 14px;
}

/* Detail Sections */
.villa-details {
  display: flex;
  flex-direction: column;
  gap: 24px;
}

.detail-section {
  background: white;
  padding: 24px;
  border-radius: 12px;
  border: 1px solid #e9eee9;
}

.detail-section h2 {
  color: #183d32;
  font-family: Georgia, serif;
  font-size: 18px;
  margin: 0 0 16px 0;
  padding-bottom: 12px;
  border-bottom: 1px solid #e9eee9;
}

.detail-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 16px;
}

.detail-item {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.detail-item.full-width {
  grid-column: 1 / -1;
}

.detail-item .label {
  color: #89918b;
  font-size: 12px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

.detail-item .value {
  color: #26352c;
  font-size: 14px;
  font-weight: 500;
}

.detail-item .value.active {
  color: #31855a;
  font-weight: 700;
}

.detail-item .value.inactive {
  color: #a52d2d;
  font-weight: 700;
}

.description-text {
  color: #556058;
  font-size: 14px;
  line-height: 1.7;
  margin: 0;
}

/* Image Preview (existing) */
.image-preview {
  margin-bottom: 12px;
  border-radius: 8px;
  overflow: hidden;
  border: 1px solid #e9eee9;
}

.image-preview img {
  width: 100%;
  height: auto;
  display: block;
  max-height: 400px;
  object-fit: cover;
}

.image-url {
  color: #89918b;
  font-size: 12px;
  word-break: break-all;
  margin: 0;
}

/* Gallery */
.gallery-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 12px;
}

.gallery-item {
  position: relative; /* [PERBAIKAN AGEN] anchor untuk tombol aksi */
  border-radius: 8px;
  overflow: hidden;
  border: 1px solid #e9eee9;
  aspect-ratio: 4/3;
}

.gallery-item img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

/* [PERBAIKAN AGEN] Tombol aksi pada tiap foto galeri */
.gallery-actions {
  position: absolute;
  inset: auto 0 0 0;
  display: flex;
  justify-content: flex-end;
  gap: 6px;
  padding: 6px;
  background: linear-gradient(transparent, rgba(0, 0, 0, 0.55));
}

.gallery-actions button {
  border: none;
  background: rgba(255, 255, 255, 0.9);
  border-radius: 5px;
  padding: 4px 7px;
  cursor: pointer;
  font-size: 12px;
}

.gallery-controls {
  margin-top: 16px;
  margin-bottom: 0;
}

.gallery-controls .btn-upload {
  align-self: flex-start;
}

/* Amenities */
.amenities-list {
  list-style: none;
  padding: 0;
  margin: 0;
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.amenities-list li {
  background: #f5f7f3;
  color: #26352c;
  padding: 6px 12px;
  border-radius: 6px;
  font-size: 13px;
  border: 1px solid #e4eae3;
}

/* ====================================== */
/* UPLOAD SECTION */
/* ====================================== */
.upload-section {
  border: 2px dashed #cbd8cd;
  background: #fafcf9;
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
  gap: 8px;
  padding: 12px 16px;
  background: #f5f7f3;
  border: 2px dashed #cbd8cd;
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.2s;
  color: #26352c;
  font-size: 14px;
  max-width: fit-content;
}

.upload-label:hover {
  border-color: #38765c;
  background: #edf5ef;
}

.upload-input {
  display: none;
}

.upload-hint {
  color: #89918b;
  font-size: 12px;
  margin: 0;
}

/* Preview Upload */
.preview-container {
  margin: 16px 0;
  border-radius: 8px;
  overflow: hidden;
  border: 1px solid #e9eee9;
  max-width: 400px;
}

.preview-image {
  width: 100%;
  height: auto;
  display: block;
}

/* Upload Actions */
.upload-actions {
  display: flex;
  gap: 12px;
  margin-top: 16px;
}

.btn-upload {
  padding: 12px 24px;
  background: #183d32;
  color: white;
  border: none;
  border-radius: 7px;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  transition: background 0.2s;
}

.btn-upload:hover:not(:disabled) {
  background: #0f2820;
}

.btn-upload:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.btn-cancel {
  padding: 12px 24px;
  background: transparent;
  color: #183d32;
  border: 2px solid #183d32;
  border-radius: 7px;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s;
}

.btn-cancel:hover {
  background: #183d32;
  color: white;
}

/* Spinner kecil untuk tombol */
.spinner-small {
  display: inline-block;
  width: 14px;
  height: 14px;
  border: 2px solid rgba(255, 255, 255, 0.4);
  border-top-color: white;
  border-radius: 50%;
  animation: spin 0.7s linear infinite;
}

/* Upload Message */
.upload-message {
  margin-top: 16px;
  padding: 12px 16px;
  border-radius: 7px;
  font-size: 13px;
  line-height: 1.6;
}

.upload-message.success {
  background: #edf7ef;
  color: #286c4a;
  border: 1px solid #d0e8d5;
}

.upload-message.error {
  background: #fff0f0;
  color: #a52d2d;
  border: 1px solid #f0cccc;
}

@media (max-width: 600px) {
  .detail-grid {
    grid-template-columns: 1fr;
  }
  .gallery-grid {
    grid-template-columns: repeat(2, 1fr);
  }
}
</style>