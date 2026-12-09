<script setup lang="ts">

import { computed } from 'vue'
import type { Villa } from '~/types/villa'
import { formatRupiah } from '~/utils/formatRupiah'

const props = defineProps<{
  villa: Villa
}>()


const displayedAmenities = computed(() => {
  return props.villa.amenities?.slice(0, 3) || []
})

const remainingAmenitiesCount = computed(() => {
  const total = props.villa.amenities?.length || 0
  return total > 3 ? total - 3 : 0
})
</script>

<template>
  <article class="villa-card">

    <!-- Villa Image -->
    <div class="villa-image">
      <img
        :src="props.villa.imageUrl"
        :alt="`Foto ${props.villa.name}`"
        loading="lazy"
      />

      <span class="villa-capacity">
        Up to {{ props.villa.capacity }} Guests
      </span>
    </div>

    <!-- Villa Information -->
    <div class="villa-content">

      <p class="villa-location">
        {{ props.villa.location }}
      </p>

      <h3>
        {{ props.villa.name }}
      </h3>

      <!-- PERUBAHAN 4: Tingkatkan kontras dan ukuran font untuk readability -->
      <p class="villa-description">
        {{ props.villa.description }}
      </p>

      <!-- Villa Details -->
      <div class="villa-details">
        <span>
          🛏 {{ props.villa.bedrooms }} Bedrooms
        </span>

        <span>
          🚿 {{ props.villa.bathrooms }} Bathrooms
        </span>
      </div>

      <!-- Amenities -->
      <div class="villa-amenities">
        <!-- PERUBAHAN 5: Gunakan computed property 'displayedAmenities', BUKAN props.villa.amenities.slice(0, 3) -->
        <span
          v-for="amenity in displayedAmenities"
          :key="amenity"
          class="amenity"
        >
          {{ amenity }}
        </span>
        
        <!-- PERUBAHAN 6: Tampilkan info jika ada amenities yang tersembunyi -->
        <span v-if="remainingAmenitiesCount > 0" class="amenity-more">
          + {{ remainingAmenitiesCount }} lainnya
        </span>
      </div>

      <!-- Price and Booking -->
      <div class="villa-bottom">

        <div class="villa-price">
          <strong>
            {{ formatRupiah(props.villa.pricePerNight) }}
          </strong>
          <!-- PERUBAHAN 7: Perbaiki kontras warna dan ukuran font -->
          <span>/ night</span>
        </div>

      <NuxtLink
        :to="`/villas/${props.villa.slug}`"
        class="villa-button"
      >
        View Details ↗
      </NuxtLink>

      </div>

    </div>
  </article>
</template>

<style scoped>
.villa-card {
  display: flex;
  flex-direction: column;
  height: 100%;
  overflow: hidden;
  background: var(--color-surface, #fffdf9);
  border: 1px solid var(--color-line, #e5e5da);
  border-radius: var(--radius-md, 18px);
  transition: transform var(--duration, 0.28s) var(--ease, ease),
    box-shadow var(--duration, 0.28s) var(--ease, ease),
    border-color var(--duration, 0.28s) var(--ease, ease);
}

.villa-card:hover {
  transform: translateY(-6px);
  border-color: var(--color-line-strong, #d3d5c8);
  box-shadow: var(--shadow-md, 0 18px 40px -24px rgba(31, 43, 37, 0.28));
}

.villa-image {
  position: relative;
  aspect-ratio: 4 / 3;
  overflow: hidden;
  background: var(--color-sage, #edf1e9);
}

.villa-image img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
  transition: transform 0.7s var(--ease, ease);
}

.villa-card:hover .villa-image img {
  transform: scale(1.05);
}

.villa-capacity {
  position: absolute;
  left: 14px;
  bottom: 14px;
  padding: 7px 12px;
  color: var(--color-primary, #1b3a31);
  background: rgba(255, 253, 249, 0.92);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  border-radius: var(--radius-pill, 999px);
  font-size: 10.5px;
  font-weight: 700;
  letter-spacing: 0.07em;
  text-transform: uppercase;
  box-shadow: var(--shadow-sm, 0 1px 2px rgba(31, 43, 37, 0.05));
}

.villa-content {
  display: flex;
  flex-direction: column;
  flex: 1;
  padding: 22px 22px 24px;
}

.villa-location {
  margin: 0;
  color: var(--color-accent, #a9814f);
  font-size: 10.5px;
  text-transform: uppercase;
  letter-spacing: 0.16em;
  font-weight: 700;
}

.villa-content h3 {
  margin: 8px 0 10px;
  color: var(--color-primary, #1b3a31);
  font-family: var(--font-display, Georgia, serif);
  font-size: clamp(22px, 2.4vw, 26px);
  font-weight: 500;
  line-height: 1.15;
  letter-spacing: -0.01em;
}

.villa-description {
  margin: 0;
  color: var(--color-muted, #6b766f);
  font-size: 14px;
  line-height: 1.65;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.villa-details {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 16px;
  margin-top: 16px;
  padding: 16px 0;
  color: #46554b;
  font-size: 12.5px;
  font-weight: 500;
  border-bottom: 1px solid var(--color-line, #e5e5da);
}

.villa-amenities {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin: 14px 0 18px;
}

.amenity {
  padding: 6px 10px;
  background: var(--color-sage, #edf1e9);
  border-radius: var(--radius-pill, 999px);
  font-size: 11px;
  color: #3c5044;
  font-weight: 600;
}

.amenity-more {
  padding: 6px 10px;
  background: #efe7d9;
  border-radius: var(--radius-pill, 999px);
  font-size: 11px;
  color: #7d5c33;
  font-weight: 700;
}

.villa-bottom {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-top: auto;
  padding-top: 16px;
  border-top: 1px solid var(--color-line, #e5e5da);
}

.villa-price strong {
  display: block;
  color: var(--color-primary, #1b3a31);
  font-family: var(--font-display, Georgia, serif);
  font-size: 21px;
  font-weight: 600;
  line-height: 1.2;
}

.villa-price span {
  color: var(--color-muted, #6b766f);
  font-size: 11px;
  letter-spacing: 0.04em;
}

.villa-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 40px;
  padding: 10px 16px;
  background: var(--color-primary, #1b3a31);
  color: #fff;
  border-radius: var(--radius-pill, 999px);
  text-decoration: none;
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
  transition: background var(--duration, 0.28s) var(--ease, ease),
    transform var(--duration, 0.28s) var(--ease, ease);
}

.villa-button:hover {
  background: var(--color-primary-deep, #122820);
  transform: translateY(-1px);
}

@media (max-width: 420px) {
  .villa-content {
    padding: 18px;
  }

  .villa-content h3 {
    font-size: 22px;
  }

  .villa-button {
    padding: 9px 13px;
    font-size: 11px;
  }
}
</style>