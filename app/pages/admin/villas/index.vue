<script setup lang="ts">
import { computed, ref } from 'vue'
import { formatRupiah } from '~/utils/formatRupiah'
import { useAdminVillas } from '~/composables/useAdminVillas'

definePageMeta({
  // Gunakan middleware bersama: useRequestFetch() meneruskan cookie
  // saat middleware dijalankan di server (SSR).
  middleware: 'admin-auth',
})

// [PERBAIKAN AGEN DASHBOARD VILLA] Sekarang memakai stats + CRUD penuh
const { villas, stats, pending, error, updateVilla, deleteVilla } = useAdminVillas()

const search = ref('')
const statusFilter = ref<'all' | 'active' | 'inactive'>('all')
const editingVillaId = ref<number | null>(null)
const editingPrice = ref<number>(0)
const updatingId = ref<number | null>(null)
const actionError = ref('')

const filteredVillas = computed(() => {
  const q = search.value.trim().toLowerCase()
  return villas.value.filter((villa) => {
    const matchStatus =
      statusFilter.value === 'all' ||
      (statusFilter.value === 'active' && villa.isActive === 1) ||
      (statusFilter.value === 'inactive' && villa.isActive === 0)

    const matchSearch =
      !q ||
      villa.name.toLowerCase().includes(q) ||
      villa.location.toLowerCase().includes(q) ||
      villa.slug.toLowerCase().includes(q)

    return matchStatus && matchSearch
  })
})

function startEditPrice(id: number, currentPrice: number) {
  actionError.value = ''
  editingVillaId.value = id
  editingPrice.value = currentPrice
}

function cancelEditPrice() {
  editingVillaId.value = null
  editingPrice.value = 0
}

async function savePrice(id: number) {
  if (updatingId.value !== null) return

  if (!Number.isInteger(editingPrice.value) || editingPrice.value < 100000) {
    actionError.value = 'Harga minimal Rp100.000.'
    return
  }

  updatingId.value = id
  actionError.value = ''
  try {
    await updateVilla(id, { pricePerNight: editingPrice.value })
    cancelEditPrice()
  } catch {
    actionError.value = 'Gagal menyimpan harga. Coba lagi.'
  } finally {
    updatingId.value = null
  }
}

async function toggleStatus(id: number, currentStatus: number) {
  if (updatingId.value !== null) return

  const newStatus = currentStatus === 1 ? 0 : 1

  updatingId.value = id
  actionError.value = ''
  try {
    await updateVilla(id, { isActive: newStatus })
  } catch {
    actionError.value = 'Gagal mengubah status. Coba lagi.'
  } finally {
    updatingId.value = null
  }
}

// [PERBAIKAN AGEN] Hapus villa dengan konfirmasi + tangani 409 booking
async function handleDelete(id: number, name: string) {
  if (!confirm(`Hapus villa "${name}"? Tindakan ini permanen.`)) return

  updatingId.value = id
  actionError.value = ''
  try {
    await deleteVilla(id)
  } catch (err: any) {
    actionError.value =
      err.data?.statusMessage ||
      err.statusMessage ||
      'Villa tidak bisa dihapus (mungkin masih punya reservasi).'
  } finally {
    updatingId.value = null
  }
}
</script>

<template>
  <main class="admin-page">
    <div class="admin-header">
      <div>
        <span class="eyebrow">ADMIN PANEL</span>
        <h1>Manajemen Villa</h1>
        <p>Kelola data villa, harga, status, dan galeri foto.</p>
      </div>

      <div class="header-actions">
        <NuxtLink to="/admin" class="btn btn-dashboard">← Dashboard</NuxtLink>
        <!-- [PERBAIKAN AGEN] CREATE villa -->
        <NuxtLink to="/admin/villas/new" class="btn btn-create">+ Tambah Villa</NuxtLink>
      </div>
    </div>

    <!-- [PERBAIKAN AGEN] Kartu statistik ala dashboard admin -->
    <section class="stats-grid">
      <article class="stat-card">
        <span class="stat-icon">🏡</span>
        <div>
          <p>Total Villa</p>
          <strong>{{ stats.total }}</strong>
        </div>
      </article>
      <article class="stat-card">
        <span class="stat-icon">✅</span>
        <div>
          <p>Aktif</p>
          <strong>{{ stats.active }}</strong>
        </div>
      </article>
      <article class="stat-card">
        <span class="stat-icon">⛔</span>
        <div>
          <p>Nonaktif</p>
          <strong>{{ stats.inactive }}</strong>
        </div>
      </article>
      <article class="stat-card">
        <span class="stat-icon">👥</span>
        <div>
          <p>Total Kapasitas</p>
          <strong>{{ stats.totalCapacity }}</strong>
        </div>
      </article>
      <article class="stat-card">
        <span class="stat-icon">💰</span>
        <div>
          <p>Rata-rata Harga</p>
          <strong>{{ formatRupiah(stats.averagePrice) }}</strong>
        </div>
      </article>
    </section>

    <div v-if="actionError" class="state-box error" role="alert">{{ actionError }}</div>
    <div v-if="pending" class="state-box">Memuat data villa...</div>
    <div v-else-if="error" class="state-box error">Gagal memuat daftar villa.</div>

    <!-- [PERBAIKAN AGEN] Filter & pencarian -->
    <div v-else class="filter-bar">
      <input
        v-model="search"
        type="search"
        placeholder="Cari nama, lokasi, atau slug villa..."
        aria-label="Cari villa"
      />
      <select v-model="statusFilter" aria-label="Filter status villa">
        <option value="all">Semua Status</option>
        <option value="active">Aktif</option>
        <option value="inactive">Nonaktif</option>
      </select>
      <span class="result-count">{{ filteredVillas.length }} dari {{ villas.length }} villa</span>
    </div>

    <div v-if="!pending && !error && filteredVillas.length === 0" class="state-box">
      Tidak ada villa yang cocok dengan filter.
    </div>

    <div v-else-if="!pending && !error" class="table-wrap">
      <table class="villa-table">
        <thead>
          <tr>
            <th>Villa</th>
            <th>Harga / Malam</th>
            <th>Kapasitas</th>
            <th>Kamar</th>
            <th>Status</th>
            <th>Aksi</th>
          </tr>
        </thead>

        <tbody>
          <tr v-for="villa in filteredVillas" :key="villa.id">
            <td>
              <div class="villa-identity">
                <!-- [PERBAIKAN AGEN] thumbnail villa -->
                <img :src="villa.imageUrl" :alt="villa.name" class="villa-thumb" loading="lazy" />
                <div>
                  <NuxtLink :to="`/admin/villas/${villa.id}`" class="villa-name">
                    {{ villa.name }}
                  </NuxtLink>
                  <p class="villa-loc">{{ villa.location }}</p>
                </div>
              </div>
            </td>

            <td>
              <div v-if="editingVillaId === villa.id" class="edit-row">
                <input
                  v-model.number="editingPrice"
                  type="number"
                  min="100000"
                  step="1000"
                  class="price-input"
                />
                <button class="btn btn-save" :disabled="updatingId === villa.id" @click="savePrice(villa.id)">
                  Simpan
                </button>
                <button class="btn btn-cancel" :disabled="updatingId === villa.id" @click="cancelEditPrice">
                  Batal
                </button>
              </div>
              <div v-else class="price-row">
                <span>{{ formatRupiah(villa.pricePerNight) }}</span>
                <button class="link-edit" @click="startEditPrice(villa.id, villa.pricePerNight)">
                  Edit
                </button>
              </div>
            </td>

            <td>{{ villa.capacity }} orang</td>
            <td>{{ villa.bedrooms }} KT / {{ villa.bathrooms }} KM</td>

            <td>
              <span :class="villa.isActive === 1 ? 'status-on' : 'status-off'">
                {{ villa.isActive === 1 ? 'Aktif' : 'Nonaktif' }}
              </span>
            </td>

            <td>
              <div class="row-actions">
                <NuxtLink :to="`/admin/villas/${villa.id}`" class="btn btn-detail">Detail</NuxtLink>
                <button
                  :class="villa.isActive === 1 ? 'btn btn-disable' : 'btn btn-enable'"
                  :disabled="updatingId === villa.id"
                  @click="toggleStatus(villa.id, villa.isActive)"
                >
                  {{ updatingId === villa.id ? '...' : (villa.isActive === 1 ? 'Nonaktifkan' : 'Aktifkan') }}
                </button>
                <button
                  class="btn btn-delete"
                  :disabled="updatingId === villa.id"
                  @click="handleDelete(villa.id, villa.name)"
                >
                  Hapus
                </button>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </main>
</template>

<style scoped>
.admin-page {
  max-width: 1240px;
  margin: 0 auto;
  padding: 40px 24px;
}

.admin-header {
  margin-bottom: 24px;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
}

.header-actions { display: flex; gap: 10px; flex-shrink: 0; }

.btn {
  padding: 9px 16px;
  border-radius: 8px;
  font-weight: 600;
  font-size: 13px;
  text-decoration: none;
  border: none;
  cursor: pointer;
  transition: background 0.2s, opacity 0.2s;
}

.btn:disabled { opacity: 0.55; cursor: not-allowed; }
.btn-dashboard { background: #183d32; color: white; }
.btn-dashboard:hover { background: #235a4a; }
.btn-create { background: #a17d54; color: white; }
.btn-create:hover { background: #8a6845; }

.eyebrow {
  color: #a17d54;
  font-weight: bold;
  font-size: 11px;
  letter-spacing: 2px;
}

.admin-header h1 {
  color: #183d32;
  font-family: Georgia, serif;
  font-size: 30px;
  font-weight: 500;
  margin: 6px 0;
}

.admin-header p { color: #778078; font-size: 14px; margin: 0; }

/* [PERBAIKAN AGEN] Kartu statistik */
.stats-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: 14px;
  margin-bottom: 24px;
}

.stat-card {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 18px;
  background: white;
  border: 1px solid #e9eee9;
  border-radius: 12px;
}

.stat-icon {
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  background: #f5f7f3;
  border-radius: 10px;
  font-size: 20px;
  flex-shrink: 0;
}

.stat-card p {
  margin: 0 0 4px;
  color: #778078;
  font-size: 11px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

.stat-card strong {
  color: #183d32;
  font-family: Georgia, serif;
  font-size: 22px;
  font-weight: 500;
}

.state-box {
  padding: 30px;
  text-align: center;
  color: #778078;
  background: white;
  border: 1px dashed #cbd8cd;
  border-radius: 10px;
}

.state-box.error {
  color: #a52d2d;
  background: #fff0f0;
  border-color: #f0cccc;
}

/* [PERBAIKAN AGEN] Filter bar */
.filter-bar {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 16px;
  flex-wrap: wrap;
}

.filter-bar input,
.filter-bar select {
  padding: 9px 12px;
  border: 1px solid #dfe7df;
  border-radius: 8px;
  font-size: 13px;
  background: white;
  outline: none;
}

.filter-bar input { min-width: 280px; flex: 1; }
.filter-bar input:focus, .filter-bar select:focus { border-color: #38765c; }
.result-count { color: #89918b; font-size: 12px; margin-left: auto; }

.table-wrap {
  overflow-x: auto;
  background: white;
  border: 1px solid #e9eee9;
  border-radius: 12px;
}

.villa-table { width: 100%; border-collapse: collapse; text-align: left; }
.villa-table thead { background: #f5f7f3; }
.villa-table th {
  padding: 16px;
  color: #183d32;
  font-size: 13px;
  font-weight: 700;
  border-bottom: 1px solid #e9eee9;
  white-space: nowrap;
}
.villa-table td {
  padding: 16px;
  font-size: 14px;
  color: #26352c;
  border-bottom: 1px solid #eef2ee;
}
.villa-table tr:last-child td { border-bottom: none; }

.villa-identity { display: flex; align-items: center; gap: 12px; }
.villa-thumb {
  width: 64px;
  height: 48px;
  object-fit: cover;
  border-radius: 6px;
  border: 1px solid #e9eee9;
  background: #e8eee9;
  flex-shrink: 0;
}
.villa-name { font-weight: 600; color: #183d32; text-decoration: none; }
.villa-name:hover { text-decoration: underline; }
.villa-loc { font-size: 12px; color: #89918b; margin: 4px 0 0; }

.price-row { display: flex; align-items: center; gap: 10px; }
.link-edit {
  background: none;
  border: none;
  color: #286c4a;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  text-decoration: underline;
}
.edit-row { display: flex; align-items: center; gap: 8px; }
.price-input {
  width: 120px;
  padding: 7px 9px;
  border: 1px solid #dfe7df;
  border-radius: 6px;
  font-size: 13px;
  outline: none;
}
.price-input:focus { border-color: #38765c; }

.btn-save { background: #286c4a; color: white; }
.btn-save:hover:not(:disabled) { background: #31855a; }
.btn-cancel { background: #89918b; color: white; }
.btn-detail { background: #edf3ee; color: #183d32; }
.btn-disable { background: #b42318; color: white; }
.btn-enable { background: #286c4a; color: white; }
.btn-delete { background: #fff0f0; color: #a52d2d; border: 1px solid #f0cccc; }
.row-actions { display: flex; gap: 8px; flex-wrap: wrap; }

.status-on { color: #286c4a; font-weight: 600; }
.status-off { color: #b42318; font-weight: 600; }

@media (max-width: 768px) {
  .admin-header { flex-direction: column; }
  .result-count { margin-left: 0; }
}
</style>
