<script setup lang="ts">
import { formatRupiah } from '~/utils/formatRupiah'
import { useAdminVillas } from '~/composables/useAdminVillas'

definePageMeta({
  // Gunakan middleware bersama: useRequestFetch() meneruskan cookie
  // saat middleware dijalankan di server (SSR). $fetch biasa tidak.
  middleware: 'admin-auth',
})

const { villas, pending, error, updateVilla } = useAdminVillas()

const editingVillaId = ref<number | null>(null)
const editingPrice = ref<number>(0)
const updatingId = ref<number | null>(null)

function startEditPrice(id: number, currentPrice: number) {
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
    alert('Harga minimal Rp100.000')
    return
  }

  updatingId.value = id
  try {
    await updateVilla(id, { pricePerNight: editingPrice.value })
    cancelEditPrice()
  } catch {
    alert('Gagal menyimpan harga. Coba lagi.')
  } finally {
    updatingId.value = null
  }
}

async function toggleStatus(id: number, currentStatus: number) {
  if (updatingId.value !== null) return

  const newStatus = currentStatus === 1 ? 0 : 1

  updatingId.value = id
  try {
    await updateVilla(id, { isActive: newStatus })
  } catch {
    alert('Gagal mengubah status. Coba lagi.')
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
        <p>Kelola data villa yang tersedia.</p>
      </div>

      <div class="header-actions">
        <NuxtLink to="/admin" class="btn btn-dashboard">
          ← Dashboard
        </NuxtLink>
      </div>
    </div>

    <div v-if="pending" class="state-box">Memuat data villa...</div>

    <div v-else-if="error" class="state-box error">
      Gagal memuat daftar villa.
    </div>

    <div v-else-if="villas.length === 0" class="state-box">
      Belum ada villa yang tersedia.
    </div>

    <div v-else class="table-wrap">
      <table class="villa-table">
        <thead>
          <tr>
            <th>Nama Villa</th>
            <th>Harga / Malam</th>
            <th>Kapasitas</th>
            <th>Kamar Tidur</th>
            <th>Status</th>
            <th>Aksi</th>
          </tr>
        </thead>

        <tbody>
          <tr v-for="villa in villas" :key="villa.id">
            <td>
              <p class="villa-name">{{ villa.name }}</p>
              <p class="villa-loc">{{ villa.location }}</p>
            </td>

            <td>
              <div v-if="editingVillaId === villa.id" class="edit-row">
                <input
                  v-model.number="editingPrice"
                  type="number"
                  min="0"
                  step="1000"
                  class="price-input"
                />
                <button
                  class="btn btn-save"
                  :disabled="updatingId === villa.id"
                  @click="savePrice(villa.id)"
                >
                  Simpan
                </button>
                <button
                  class="btn btn-cancel"
                  :disabled="updatingId === villa.id"
                  @click="cancelEditPrice"
                >
                  Batal
                </button>
              </div>

              <div v-else class="price-row">
                <span>{{ formatRupiah(villa.pricePerNight) }}</span>
                <button
                  class="link-edit"
                  @click="startEditPrice(villa.id, villa.pricePerNight)"
                >
                  Edit
                </button>
              </div>
            </td>

            <td>{{ villa.capacity }} orang</td>
            <td>{{ villa.bedrooms }}</td>

            <td>
              <span :class="villa.isActive === 1 ? 'status-on' : 'status-off'">
                {{ villa.isActive === 1 ? 'Aktif' : 'Nonaktif' }}
              </span>
            </td>

            <td>
              <button
                :class="villa.isActive === 1 ? 'btn btn-disable' : 'btn btn-enable'"
                :disabled="updatingId === villa.id"
                @click="toggleStatus(villa.id, villa.isActive)"
              >
                {{ updatingId === villa.id ? '...' : (villa.isActive === 1 ? 'Nonaktifkan' : 'Aktifkan') }}
              </button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </main>
</template>

<style scoped>
.admin-page {
  max-width: 1100px;
  margin: 0 auto;
  padding: 40px 24px;
}

.admin-header {
  margin-bottom: 28px;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
}

.header-actions {
  display: flex;
  gap: 10px;
  flex-shrink: 0;
}

.btn-dashboard {
  background: #183d32;
  color: white;
  padding: 9px 16px;
  border-radius: 8px;
  font-weight: 600;
  font-size: 13px;
  text-decoration: none;
  transition: background 0.2s;
}

.btn-dashboard:hover {
  background: #235a4a;
}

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

.admin-header p {
  color: #778078;
  font-size: 14px;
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

.table-wrap {
  overflow-x: auto;
  background: white;
  border: 1px solid #e9eee9;
  border-radius: 12px;
}

.villa-table {
  width: 100%;
  border-collapse: collapse;
  text-align: left;
}

.villa-table thead {
  background: #f5f7f3;
}

.villa-table th {
  padding: 16px;
  color: #183d32;
  font-size: 13px;
  font-weight: 700;
  border-bottom: 1px solid #e9eee9;
}

.villa-table td {
  padding: 16px;
  font-size: 14px;
  color: #26352c;
  border-bottom: 1px solid #eef2ee;
}

.villa-table tr:last-child td {
  border-bottom: none;
}

.villa-name {
  font-weight: 600;
  color: #183d32;
}

.villa-loc {
  font-size: 12px;
  color: #89918b;
}

.price-row {
  display: flex;
  align-items: center;
  gap: 10px;
}

.link-edit {
  background: none;
  border: none;
  color: #286c4a;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  text-decoration: underline;
}

.edit-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.price-input {
  width: 120px;
  padding: 7px 9px;
  border: 1px solid #dfe7df;
  border-radius: 6px;
  font-size: 13px;
  outline: none;
}

.price-input:focus {
  border-color: #38765c;
}

.btn {
  padding: 7px 14px;
  border: none;
  border-radius: 6px;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
  color: white;
  transition: background 0.2s, opacity 0.2s;
}

.btn:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.btn-save {
  background: #286c4a;
}

.btn-save:hover:not(:disabled) {
  background: #31855a;
}

.btn-cancel {
  background: #89918b;
}

.btn-disable {
  background: #b42318;
}

.btn-disable:hover:not(:disabled) {
  background: #a52d2d;
}

.btn-enable {
  background: #286c4a;
}

.btn-enable:hover:not(:disabled) {
  background: #31855a;
}

.status-on {
  color: #286c4a;
  font-weight: 600;
}

.status-off {
  color: #b42318;
  font-weight: 600;
}
</style>