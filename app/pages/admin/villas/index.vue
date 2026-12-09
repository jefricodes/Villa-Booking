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
  padding: clamp(24px, 4vw, 40px) var(--gutter, 24px);
}

.admin-header {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 16px;
  margin-bottom: 24px;
}

.header-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  flex-shrink: 0;
}

.btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  min-height: 40px;
  padding: 9px 16px;
  border: 1px solid transparent;
  border-radius: var(--radius-pill, 999px);
  font-weight: 600;
  font-size: 12.5px;
  text-decoration: none;
  cursor: pointer;
  transition: background var(--duration, 0.28s) var(--ease, ease),
    border-color var(--duration, 0.28s) var(--ease, ease),
    transform var(--duration, 0.28s) var(--ease, ease);
}

.btn:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.btn-dashboard {
  background: var(--color-surface, #fffdf9);
  color: var(--color-primary, #1b3a31);
  border-color: var(--color-line-strong, #d3d5c8);
}

.btn-dashboard:hover {
  background: var(--color-sage, #edf1e9);
}

.btn-create {
  background: var(--color-primary, #1b3a31);
  color: #fff;
  box-shadow: 0 12px 24px -16px rgba(18, 40, 32, 0.7);
}

.btn-create:hover {
  background: var(--color-primary-deep, #122820);
  transform: translateY(-1px);
}

.eyebrow {
  color: var(--color-accent, #a9814f);
  font-weight: 700;
  font-size: 11px;
  letter-spacing: 0.2em;
}

.admin-header h1 {
  margin: 6px 0;
  color: var(--color-primary, #1b3a31);
  font-family: var(--font-display, Georgia, serif);
  font-size: clamp(28px, 4vw, 34px);
  font-weight: 500;
  line-height: 1.1;
  letter-spacing: -0.02em;
}

.admin-header p {
  margin: 0;
  color: var(--color-muted, #6b766f);
  font-size: 14px;
}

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
  background: var(--color-surface, #fffdf9);
  border: 1px solid var(--color-line, #e5e5da);
  border-radius: var(--radius-md, 18px);
  transition: transform var(--duration, 0.28s) var(--ease, ease),
    box-shadow var(--duration, 0.28s) var(--ease, ease);
}

.stat-card:hover {
  transform: translateY(-2px);
  box-shadow: var(--shadow-md, 0 18px 40px -24px rgba(31, 43, 37, 0.28));
}

.stat-icon {
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  flex-shrink: 0;
  background: var(--color-sage, #edf1e9);
  border-radius: 12px;
  font-size: 20px;
  line-height: 1;
}

.stat-card p {
  margin: 0 0 4px;
  color: var(--color-muted, #6b766f);
  font-size: 10.5px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.08em;
}

.stat-card strong {
  color: var(--color-primary, #1b3a31);
  font-family: var(--font-display, Georgia, serif);
  font-size: 23px;
  font-weight: 500;
  line-height: 1.1;
}

.state-box {
  padding: 32px 24px;
  text-align: center;
  color: var(--color-muted, #6b766f);
  background: var(--color-surface, #fffdf9);
  border: 1px dashed var(--color-line-strong, #d3d5c8);
  border-radius: var(--radius-md, 18px);
}

.state-box.error {
  color: var(--color-danger, #a8322a);
  background: #fff0f0;
  border-color: #f0cccc;
}

.filter-bar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
  margin-bottom: 16px;
  padding: 12px 14px;
  background: var(--color-surface, #fffdf9);
  border: 1px solid var(--color-line, #e5e5da);
  border-radius: var(--radius-md, 18px);
}

.filter-bar input,
.filter-bar select {
  min-height: 42px;
  padding: 9px 13px;
  border: 1px solid #dfe0d5;
  border-radius: 10px;
  font-size: 13px;
  background: #fffefb;
  outline: none;
  transition: border-color var(--duration, 0.28s) var(--ease, ease),
    box-shadow var(--duration, 0.28s) var(--ease, ease);
}

.filter-bar input {
  min-width: 260px;
  flex: 1;
}

.filter-bar input:focus,
.filter-bar select:focus {
  border-color: #6f8f7e;
  box-shadow: 0 0 0 3px rgba(27, 58, 49, 0.12);
}

.result-count {
  margin-left: auto;
  color: var(--color-muted, #6b766f);
  font-size: 12px;
}

.table-wrap {
  overflow-x: auto;
  background: var(--color-surface, #fffdf9);
  border: 1px solid var(--color-line, #e5e5da);
  border-radius: var(--radius-md, 18px);
  box-shadow: var(--shadow-sm, 0 1px 2px rgba(31, 43, 37, 0.05));
}

.villa-table {
  width: 100%;
  border-collapse: collapse;
  text-align: left;
}

.villa-table thead {
  background: #f3f2ea;
}

.villa-table th {
  padding: 14px 16px;
  color: var(--color-primary, #1b3a31);
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.07em;
  text-transform: uppercase;
  border-bottom: 1px solid var(--color-line, #e5e5da);
  white-space: nowrap;
}

.villa-table td {
  padding: 14px 16px;
  font-size: 13.5px;
  color: var(--color-text, #1f2b25);
  border-bottom: 1px solid var(--color-line, #e5e5da);
  vertical-align: middle;
}

.villa-table tbody tr {
  transition: background var(--duration, 0.28s) var(--ease, ease);
}

.villa-table tbody tr:hover {
  background: #faf8f2;
}

.villa-table tr:last-child td {
  border-bottom: none;
}

.villa-identity {
  display: flex;
  align-items: center;
  gap: 12px;
}

.villa-thumb {
  width: 64px;
  height: 48px;
  object-fit: cover;
  border-radius: 9px;
  border: 1px solid var(--color-line, #e5e5da);
  background: var(--color-sage, #edf1e9);
  flex-shrink: 0;
}

.villa-name {
  font-weight: 600;
  color: var(--color-primary, #1b3a31);
  text-decoration: none;
}

.villa-name:hover {
  text-decoration: underline;
}

.villa-loc {
  margin: 3px 0 0;
  font-size: 12px;
  color: var(--color-muted, #6b766f);
}

.price-row {
  display: flex;
  align-items: center;
  gap: 10px;
}

.link-edit {
  background: none;
  border: none;
  color: #7d6a50;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  text-decoration: underline;
  text-underline-offset: 2px;
}

.link-edit:hover {
  color: var(--color-primary, #1b3a31);
}

.edit-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.price-input {
  width: 120px;
  min-height: 36px;
  padding: 7px 9px;
  border: 1px solid #dfe0d5;
  border-radius: 8px;
  font-size: 13px;
  outline: none;
}

.price-input:focus {
  border-color: #6f8f7e;
  box-shadow: 0 0 0 3px rgba(27, 58, 49, 0.12);
}

.btn-save {
  background: #2f7a54;
  color: #fff;
}

.btn-save:hover:not(:disabled) {
  background: #276646;
}

.btn-cancel {
  background: #8b918a;
  color: #fff;
}

.btn-cancel:hover:not(:disabled) {
  background: #767d75;
}

.btn-detail {
  background: var(--color-sage, #edf1e9);
  color: var(--color-primary, #1b3a31);
}

.btn-detail:hover {
  background: #dfe8db;
}

.btn-disable {
  background: #fff0f0;
  color: var(--color-danger, #a8322a);
  border-color: #f0cccc;
}

.btn-disable:hover:not(:disabled) {
  background: #fbe3e3;
}

.btn-enable {
  background: #e5f4e9;
  color: #226b45;
}

.btn-enable:hover:not(:disabled) {
  background: #d3ecda;
}

.btn-delete {
  background: #fff0f0;
  color: var(--color-danger, #a8322a);
  border-color: #f0cccc;
}

.btn-delete:hover:not(:disabled) {
  background: #fbe3e3;
}

.row-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.status-on,
.status-off {
  display: inline-block;
  padding: 3px 9px;
  border-radius: var(--radius-pill, 999px);
  font-size: 11.5px;
  font-weight: 600;
}

.status-on {
  color: #226b45;
  background: #e5f4e9;
}

.status-off {
  color: var(--color-danger, #a8322a);
  background: #fdecec;
}

@media (max-width: 768px) {
  .admin-header {
    flex-direction: column;
    align-items: flex-start;
  }

  .header-actions {
    width: 100%;
  }

  .header-actions > * {
    flex: 1;
  }

  .result-count {
    margin-left: 0;
  }

  .filter-bar input {
    min-width: 0;
    width: 100%;
  }
}
</style>
