
<script setup lang="ts">
import { ref } from 'vue'

definePageMeta({
  layout: false,
})

const email = ref('')
const password = ref('')
const showPassword = ref(false)
const loading = ref(false)
const errorMessage = ref('')

async function handleLogin() {
  errorMessage.value = ''

  if (!email.value.trim() || !password.value) {
    errorMessage.value = 'Email dan password wajib diisi.'
    return
  }

  loading.value = true

  try {
    await $fetch('/api/admin/login', {
      method: 'POST',
      body: {
        email: email.value,
        password: password.value,
      },
    })

    await navigateTo('/admin')
  } catch (error: unknown) {
    const fetchError = error as {
      data?: {
        statusMessage?: string
        message?: string
      }
    }

    errorMessage.value =
      fetchError.data?.statusMessage ||
      fetchError.data?.message ||
      'Login gagal. Silakan coba kembali.'
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <main class="login-page">
    <section class="login-card">
      <div class="login-heading">
        <h1>Admin Login</h1>
        <p>Silakan masuk untuk mengelola Villa Booking.</p>
      </div>

      <form @submit.prevent="handleLogin">
        <div class="form-group">
          <label for="email">Email</label>
          <input
            id="email"
            v-model="email"
            type="email"
            placeholder="admin@example.com"
            autocomplete="username"
            required
          >
        </div>

        <div class="form-group">
          <label for="password">Password</label>

          <div class="password-wrapper">
            <input
              id="password"
              v-model="password"
              :type="showPassword ? 'text' : 'password'"
              placeholder="Masukkan password"
              autocomplete="current-password"
              required
            >

            <button
              type="button"
              class="toggle-password"
              @click="showPassword = !showPassword"
            >
              {{ showPassword ? 'Sembunyikan' : 'Tampilkan' }}
            </button>
          </div>
        </div>

        <p v-if="errorMessage" class="error-message" role="alert">
          {{ errorMessage }}
        </p>

        <button
          type="submit"
          class="login-button"
          :disabled="loading"
        >
          {{ loading ? 'Memproses...' : 'Masuk' }}
        </button>
      </form>
    </section>
  </main>
</template>

<style scoped>
.login-page {
  min-height: 100dvh;
  display: grid;
  place-items: center;
  padding: 24px;
  background:
    radial-gradient(70% 55% at 100% 0%, rgba(200, 169, 126, 0.16) 0%, transparent 60%),
    radial-gradient(60% 55% at 0% 100%, rgba(27, 58, 49, 0.08) 0%, transparent 65%),
    var(--color-background, #faf6ef);
}

.login-card {
  width: 100%;
  max-width: 420px;
  padding: clamp(24px, 5vw, 40px);
  background: var(--color-surface, #fffdf9);
  border: 1px solid var(--color-line, #e5e5da);
  border-radius: var(--radius-lg, 26px);
  box-shadow: var(--shadow-md, 0 18px 40px -24px rgba(31, 43, 37, 0.28));
}

.login-heading {
  margin-bottom: 26px;
  text-align: center;
}

.login-heading h1 {
  margin: 0 0 8px;
  color: var(--color-primary, #1b3a31);
  font-family: var(--font-display, Georgia, serif);
  font-size: 28px;
  font-weight: 500;
  letter-spacing: -0.01em;
}

.login-heading p {
  margin: 0;
  color: var(--color-muted, #6b766f);
  font-size: 14px;
}

.form-group {
  margin-bottom: 18px;
}

.form-group label {
  display: block;
  margin-bottom: 7px;
  color: var(--color-primary, #1b3a31);
  font-size: 12.5px;
  font-weight: 700;
}

.form-group input {
  width: 100%;
  min-height: 48px;
  padding: 12px 14px;
  color: var(--color-text, #1f2b25);
  background: #fffefb;
  border: 1px solid #dfe0d5;
  border-radius: 11px;
  outline: none;
  font-size: 14.5px;
  box-sizing: border-box;
  transition: border-color var(--duration, 0.28s) var(--ease, ease),
    box-shadow var(--duration, 0.28s) var(--ease, ease);
}

.form-group input:focus {
  border-color: #6f8f7e;
  box-shadow: 0 0 0 3px rgba(27, 58, 49, 0.12);
}

.password-wrapper {
  display: flex;
  gap: 8px;
}

.password-wrapper input {
  min-width: 0;
  flex: 1;
}

.toggle-password {
  padding: 8px 4px;
  border: 0;
  background: transparent;
  color: var(--color-accent, #a9814f);
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;
  transition: color var(--duration, 0.28s) var(--ease, ease);
}

.toggle-password:hover {
  color: var(--color-primary, #1b3a31);
}

.login-button {
  width: 100%;
  min-height: 50px;
  padding: 13px;
  border: 0;
  border-radius: var(--radius-pill, 999px);
  background: var(--color-primary, #1b3a31);
  color: #fff;
  font-size: 14px;
  font-weight: 700;
  cursor: pointer;
  transition: background var(--duration, 0.28s) var(--ease, ease),
    transform var(--duration, 0.28s) var(--ease, ease);
}

.login-button:hover:not(:disabled) {
  background: var(--color-primary-deep, #122820);
  transform: translateY(-1px);
}

.login-button:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.error-message {
  margin: 0 0 14px;
  padding: 12px 14px;
  color: var(--color-danger, #a8322a);
  background: #fff0f0;
  border: 1px solid #f0cccc;
  border-radius: 10px;
  font-size: 13px;
  line-height: 1.5;
}
</style>
