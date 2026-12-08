<script setup lang="ts">
// [PERBAIKAN AGEN] Pakai composable yang sama dengan beranda agar key
// useFetch tidak bentrok ('public-villas') dan default konsisten.
const { villas } = useVillas()
useHead({
  title: 'Booking | VillaStay',
  meta: [
    {
      name: 'description',
      content: 'Book your villa stay now.'
    }
  ]
})
</script>

<template>
  <main>
    <BookingForm :villas="villas" />
  </main>
</template>