<script setup lang="ts">
import { ref } from 'vue'
// [PERBAIKAN AGEN] hapus import mati yang menyertakan halaman booking ke bundle header

const isMenuOpen = ref(false)

const closeMenu = () => {
  isMenuOpen.value = false
}
</script>

<template>
  <header class="header">
    <div class="header-container">

      <NuxtLink to="/" class="brand" @click="closeMenu">
        <span class="brand-icon">V</span>
        <span class="brand-name">
          VILLA<span>STAY</span>
        </span>
      </NuxtLink>

      <!-- Navigation -->

      <nav
        id="main-navigation"
        class="navigation"
        :class="{ 'is-open': isMenuOpen }"
      >

        <NuxtLink
          :to="{ path: '/', hash: '#home' }"
          @click="closeMenu"
        >
          Home
        </NuxtLink>


        <NuxtLink
          :to="{ path: '/', hash: '#villas' }"
          @click="closeMenu"
        >
          Our Villas
        </NuxtLink>


        <NuxtLink
          :to="{ path: '/', hash: '#facilities' }"
          @click="closeMenu"
        >
          Facilities
        </NuxtLink>


        <NuxtLink
          :to="{ path: '/', hash: '#booking' }"
          @click="closeMenu"
        >
          Contact
        </NuxtLink>

      </nav>

      <NuxtLink
        :to="{ path: '/booking' }"
        class="header-booking"
        @click="closeMenu"
      >
        Book Your Stay
      </NuxtLink>


      <!-- Mobile Menu Button -->
      <button
        class="menu-toggle"
        type="button"
        aria-label="Toggle navigation"
        :aria-expanded="isMenuOpen"
        @click="isMenuOpen = !isMenuOpen"
      >
        {{ isMenuOpen ? '✕' : '☰' }}
      </button>

    </div>
  </header>
</template>

<style scoped>
.header {
  position: sticky;
  top: 0;
  z-index: 100;
  background: rgba(250, 246, 239, 0.86);
  border-bottom: 1px solid rgba(31, 43, 37, 0.07);
  backdrop-filter: blur(18px) saturate(140%);
  -webkit-backdrop-filter: blur(18px) saturate(140%);
}

.header-container {
  max-width: 1240px;
  min-height: 76px;
  margin: auto;
  padding: 0 var(--gutter, 24px);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
}

/* ---------- Brand ---------- */

.brand {
  display: flex;
  align-items: center;
  gap: 11px;
  text-decoration: none;
  color: var(--color-primary, #1b3a31);
  flex-shrink: 0;
}

.brand-icon {
  width: 40px;
  height: 40px;
  display: grid;
  place-items: center;
  background: var(--color-primary, #1b3a31);
  color: #fff;
  border-radius: 13px;
  font-family: var(--font-display, Georgia, serif);
  font-size: 22px;
  line-height: 1;
  box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.14);
}

.brand-name {
  font-weight: 800;
  letter-spacing: 0.13em;
  font-size: 16px;
  line-height: 1;
}

.brand-name span {
  font-weight: 500;
  color: var(--color-accent, #a9814f);
}

/* ---------- Navigation ---------- */

.navigation {
  display: flex;
  align-items: center;
  gap: 2px;
  padding: 4px;
  border-radius: var(--radius-pill, 999px);
}

.navigation a {
  position: relative;
  padding: 9px 14px;
  color: #56635b;
  text-decoration: none;
  font-size: 14px;
  font-weight: 500;
  border-radius: var(--radius-pill, 999px);
  transition: color var(--duration, 0.28s) var(--ease, ease),
    background var(--duration, 0.28s) var(--ease, ease);
}

.navigation a:hover {
  color: var(--color-primary, #1b3a31);
  background: rgba(27, 58, 49, 0.06);
}

.navigation a::after {
  display: none;
}

/* ---------- Header CTA ---------- */

.header-booking {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 44px;
  padding: 11px 20px;
  background: var(--color-primary, #1b3a31);
  color: #fff;
  border-radius: var(--radius-pill, 999px);
  text-decoration: none;
  font-size: 13px;
  font-weight: 600;
  letter-spacing: 0.01em;
  white-space: nowrap;
  box-shadow: 0 10px 24px -14px rgba(18, 40, 32, 0.6);
  transition: background var(--duration, 0.28s) var(--ease, ease),
    transform var(--duration, 0.28s) var(--ease, ease),
    box-shadow var(--duration, 0.28s) var(--ease, ease);
}

.header-booking:hover {
  background: var(--color-primary-deep, #122820);
  transform: translateY(-1px);
  box-shadow: 0 16px 28px -16px rgba(18, 40, 32, 0.65);
}

/* ---------- Mobile toggle ---------- */

.menu-toggle {
  display: none;
  place-items: center;
  width: 44px;
  height: 44px;
  padding: 0;
  border: 1px solid var(--color-line, #e5e5da);
  border-radius: 13px;
  background: var(--color-surface, #fffdf9);
  color: var(--color-primary, #1b3a31);
  font-size: 19px;
  line-height: 1;
  cursor: pointer;
  transition: background var(--duration, 0.28s) var(--ease, ease);
}

.menu-toggle:hover {
  background: var(--color-sage, #edf1e9);
}

/* ---------- Responsive ---------- */

@media (max-width: 900px) {
  .header-container {
    min-height: 68px;
    gap: 10px;
  }

  .navigation {
    position: absolute;
    top: 100%;
    left: 0;
    right: 0;
    display: none;
    flex-direction: column;
    align-items: stretch;
    gap: 2px;
    padding: 10px var(--gutter, 20px) 18px;
    background: var(--color-surface, #fffdf9);
    border-bottom: 1px solid var(--color-line, #e5e5da);
    border-radius: 0 0 18px 18px;
    box-shadow: 0 28px 48px -32px rgba(18, 40, 32, 0.45);
    animation: nav-in 0.24s var(--ease, ease);
  }

  .navigation.is-open {
    display: flex;
  }

  .navigation a {
    padding: 14px 12px;
    border-radius: 10px;
    font-size: 15px;
  }

  .navigation a + a {
    border-top: 1px solid rgba(31, 43, 37, 0.06);
  }

  .header-booking {
    display: inline-flex;
    min-height: 40px;
    margin-left: auto;
    padding: 9px 14px;
    font-size: 12px;
  }

  .menu-toggle {
    display: grid;
    flex-shrink: 0;
  }
}

@media (max-width: 420px) {
  .brand-name {
    display: none;
  }

  .header-booking {
    padding: 9px 12px;
    font-size: 11px;
  }
}

@keyframes nav-in {
  from {
    opacity: 0;
    transform: translateY(-8px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}
</style>