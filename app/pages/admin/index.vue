<script setup lang="ts">
import { ref, onMounted } from 'vue'

definePageMeta({
  middleware: 'admin-auth',
})

interface DashboardStats {
  totalVillas: number
  totalBookings: number
  pendingBookings: number
  confirmedBookings: number
}

const stats = ref<DashboardStats>({
  totalVillas: 0,
  totalBookings: 0,
  pendingBookings: 0,
  confirmedBookings: 0,
})

const loading = ref(true)
const errorMessage = ref('')

async function loadDashboard() {
  loading.value = true
  errorMessage.value = ''

  try {
    const response = await $fetch<{
      success: boolean
      data: DashboardStats
    }>('/api/admin/dashboard')

    stats.value = response.data
  } catch {
    errorMessage.value =
      'Gagal memuat statistik dashboard. Silakan coba kembali.'
  } finally {
    loading.value = false
  }
}

async function logout() {
  try {
    await $fetch('/api/admin/logout', {
      method: 'POST',
    })

    await navigateTo('/admin/login')
  } catch (error) {
    console.error('Logout gagal:', error)

    errorMessage.value = 'Logout gagal. Silakan coba kembali.'
  }
}

onMounted(() => {
  loadDashboard()
})
</script>

<template>
  <main class="dashboard">
    <header class="dashboard-header">
      <div>
        <!-- ✅ PERBAIKAN 1: Tambah eyebrow untuk konsistensi dengan halaman publik -->
        <span class="eyebrow">ADMIN PANEL</span>
        <h1>Dashboard</h1>
        <p>Selamat datang di sistem pengelolaan VillaStay.</p>
      </div>

      <div class="dashboard-actions">
        <!-- ✅ PERBAIKAN 2: Tambah link ke halaman booking admin -->
        <NuxtLink to="/admin/bookings" class="action-link">
          Kelola Booking
        </NuxtLink>

        <NuxtLink to="/admin/villas" class="action-link action-link-primary">
          Kelola Villa
        </NuxtLink>

        <button type="button" class="logout-button" @click="logout">
          Logout
        </button>
      </div>
    </header>

    <!-- ✅ PERBAIKAN 3: Loading state dengan spinner yang lebih baik -->
    <div v-if="loading" class="loading-state">
      <span class="loading-spinner"></span>
      <p>Memuat statistik dashboard...</p>
    </div>

    <div v-else-if="errorMessage" class="error-state" role="alert">
      <p>{{ errorMessage }}</p>
      <button type="button" class="retry-button" @click="loadDashboard">
        Coba Lagi
      </button>
    </div>

    <!-- ✅ PERBAIKAN 4: Stats grid dengan ikon & styling premium -->
    <section v-else class="stats-grid">
      <article class="stat-card stat-card-villa">
        <div class="stat-icon">🏡</div>
        <div class="stat-content">
          <h2>Total Villa</h2>
          <p>{{ stats.totalVillas }}</p>
        </div>
      </article>

      <article class="stat-card stat-card-booking">
        <div class="stat-icon">📋</div>
        <div class="stat-content">
          <h2>Total Booking</h2>
          <p>{{ stats.totalBookings }}</p>
        </div>
      </article>

      <article class="stat-card stat-card-pending">
        <div class="stat-icon">⏳</div>
        <div class="stat-content">
          <h2>Menunggu Konfirmasi</h2>
          <p>{{ stats.pendingBookings }}</p>
        </div>
      </article>

      <article class="stat-card stat-card-confirmed">
        <div class="stat-icon">✓</div>
        <div class="stat-content">
          <h2>Booking Dikonfirmasi</h2>
          <p>{{ stats.confirmedBookings }}</p>
        </div>
      </article>
    </section>
  </main>
</template>

<style scoped>
.dashboard {
  min-height: 100vh;
  max-width: 1240px;
  margin-inline: auto;
  padding: clamp(24px, 4vw, 40px) var(--gutter, 24px);
  background: var(--color-background, #faf6ef);
}

.dashboard-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  flex-wrap: wrap;
  gap: 24px;
  margin-bottom: clamp(24px, 4vw, 36px);
  padding-bottom: 24px;
  border-bottom: 1px solid var(--color-line, #e5e5da);
}

.eyebrow {
  display: inline-block;
  margin-bottom: 8px;
  color: var(--color-accent, #a9814f);
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.2em;
}

.dashboard-header h1 {
  margin: 0 0 8px;
  color: var(--color-primary, #1b3a31);
  font-family: var(--font-display, Georgia, serif);
  font-size: clamp(30px, 4vw, 38px);
  font-weight: 500;
  line-height: 1.1;
  letter-spacing: -0.02em;
}

.dashboard-header p {
  margin: 0;
  color: var(--color-muted, #6b766f);
  font-size: 14px;
}

.dashboard-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
}

.action-link {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 44px;
  padding: 10px 18px;
  border-radius: var(--radius-pill, 999px);
  background: transparent;
  color: var(--color-primary, #1b3a31);
  border: 1px solid var(--color-line-strong, #d3d5c8);
  text-decoration: none;
  font-size: 13px;
  font-weight: 600;
  white-space: nowrap;
  transition: background var(--duration, 0.28s) var(--ease, ease),
    border-color var(--duration, 0.28s) var(--ease, ease),
    transform var(--duration, 0.28s) var(--ease, ease);
}

.action-link:hover {
  background: var(--color-surface, #fffdf9);
  border-color: var(--color-primary, #1b3a31);
  transform: translateY(-1px);
}

.action-link-primary {
  background: var(--color-primary, #1b3a31);
  border-color: var(--color-primary, #1b3a31);
  color: #fff;
  box-shadow: 0 12px 24px -16px rgba(18, 40, 32, 0.7);
}

.action-link-primary:hover {
  background: var(--color-primary-deep, #122820);
  border-color: var(--color-primary-deep, #122820);
}

.logout-button {
  min-height: 44px;
  padding: 10px 18px;
  border: 1px solid #f0cccc;
  border-radius: var(--radius-pill, 999px);
  background: #fff0f0;
  color: var(--color-danger, #a8322a);
  cursor: pointer;
  font-size: 13px;
  font-weight: 600;
  transition: background var(--duration, 0.28s) var(--ease, ease);
}

.logout-button:hover {
  background: #fbe3e3;
}

.loading-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 16px;
  padding: 64px 24px;
  background: var(--color-surface, #fffdf9);
  border: 1px dashed var(--color-line-strong, #d3d5c8);
  border-radius: var(--radius-lg, 26px);
  text-align: center;
}

.loading-state p {
  margin: 0;
  color: var(--color-muted, #6b766f);
  font-size: 14px;
}

.error-state {
  padding: 24px;
  background: #fff0f0;
  border: 1px solid #f0cccc;
  border-radius: var(--radius-md, 18px);
  text-align: center;
}

.error-state p {
  margin: 0 0 16px;
  color: var(--color-danger, #a8322a);
  font-size: 14px;
}

.retry-button {
  min-height: 44px;
  padding: 10px 22px;
  background: var(--color-primary, #1b3a31);
  color: #fff;
  border: none;
  border-radius: var(--radius-pill, 999px);
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: background var(--duration, 0.28s) var(--ease, ease);
}

.retry-button:hover {
  background: var(--color-primary-deep, #122820);
}

.stats-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: clamp(14px, 2vw, 20px);
}

.stat-card {
  display: flex;
  align-items: center;
  gap: 18px;
  padding: 24px;
  background: var(--color-surface, #fffdf9);
  border: 1px solid var(--color-line, #e5e5da);
  border-radius: var(--radius-md, 18px);
  transition: transform var(--duration, 0.28s) var(--ease, ease),
    box-shadow var(--duration, 0.28s) var(--ease, ease),
    border-color var(--duration, 0.28s) var(--ease, ease);
}

.stat-card:hover {
  transform: translateY(-3px);
  border-color: var(--color-line-strong, #d3d5c8);
  box-shadow: var(--shadow-md, 0 18px 40px -24px rgba(31, 43, 37, 0.28));
}

.stat-icon {
  display: grid;
  place-items: center;
  width: 52px;
  height: 52px;
  flex-shrink: 0;
  background: var(--color-sage, #edf1e9);
  border-radius: 14px;
  font-size: 22px;
  line-height: 1;
}

.stat-card-pending .stat-icon {
  background: #fbf0dc;
}

.stat-card-confirmed .stat-icon {
  background: #e5f3e8;
}

.stat-content h2 {
  margin: 0 0 6px;
  color: var(--color-muted, #6b766f);
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
}

.stat-content p {
  margin: 0;
  color: var(--color-primary, #1b3a31);
  font-family: var(--font-display, Georgia, serif);
  font-size: 34px;
  font-weight: 500;
  line-height: 1;
}

.loading-spinner {
  display: inline-block;
  width: 30px;
  height: 30px;
  border: 3px solid rgba(27, 58, 49, 0.16);
  border-top-color: var(--color-primary, #1b3a31);
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

@media (max-width: 768px) {
  .dashboard {
    padding: 24px 16px;
  }

  .dashboard-header {
    flex-direction: column;
    align-items: flex-start;
    gap: 20px;
  }

  .dashboard-actions {
    width: 100%;
  }

  .dashboard-actions > * {
    flex: 1;
    min-width: 120px;
    text-align: center;
  }

  .stats-grid {
    grid-template-columns: 1fr;
  }
}
</style>