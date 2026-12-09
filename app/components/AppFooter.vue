
<template>
  <footer class="footer">
    <div class="footer-container">

      <div>
        <h3>VILLA<span>STAY</span></h3>

        <p>
          Your peaceful escape starts here.
          Discover comfort, privacy, and beautiful stays.
        </p>
      </div>


      <div class="footer-links">

        <NuxtLink
          :to="{ path: '/', hash: '#home' }"
        >
          Home
        </NuxtLink>

        <NuxtLink
          :to="{ path: '/', hash: '#villas' }"
        >
          Our Villas
        </NuxtLink>

        <NuxtLink
          :to="{ path: '/', hash: '#facilities' }"
        >
          Facilities
        </NuxtLink>

        <NuxtLink
          :to="{ path: '/', hash: '#booking' }"
        >
          Contact
        </NuxtLink>

      </div>


    </div>

    <div class="footer-bottom">
      © 2026 VillaStay. All rights reserved.
    </div>
  </footer>
</template>

<style scoped>
.footer {
  position: relative;
  margin-top: 0;
  padding: clamp(48px, 8vw, 76px) var(--gutter, 24px) 24px;
  overflow: hidden;
  color: #f6f2ea;
  background:
    radial-gradient(120% 140% at 88% -20%, #2b5848 0%, transparent 58%),
    var(--color-primary, #1b3a31);
}

.footer-container {
  position: relative;
  z-index: 1;
  max-width: 1240px;
  margin: auto;
  display: grid;
  grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr);
  align-items: start;
  gap: 48px;
}

.footer h3 {
  margin: 0 0 14px;
  font-family: var(--font-display, Georgia, serif);
  font-size: 26px;
  font-weight: 600;
  letter-spacing: 0.05em;
}

.footer h3 span {
  color: var(--color-secondary, #c8a97e);
  font-weight: 400;
}

.footer-container p {
  max-width: 380px;
  margin: 0;
  color: #b9c7bf;
  font-size: 14px;
  line-height: 1.8;
}

.footer-links {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 12px 30px;
  padding-top: 6px;
}

.footer-links a {
  position: relative;
  color: #dbe3dd;
  text-decoration: none;
  font-size: 14px;
  padding-bottom: 3px;
  transition: color var(--duration, 0.28s) var(--ease, ease);
}

.footer-links a::after {
  content: "";
  position: absolute;
  left: 0;
  bottom: 0;
  width: 100%;
  height: 1px;
  background: var(--color-secondary, #c8a97e);
  transform: scaleX(0);
  transform-origin: right;
  transition: transform var(--duration, 0.28s) var(--ease, ease);
}

.footer-links a:hover {
  color: #fff;
}

.footer-links a:hover::after {
  transform: scaleX(1);
  transform-origin: left;
}

.footer-bottom {
  position: relative;
  z-index: 1;
  max-width: 1240px;
  margin: clamp(34px, 6vw, 56px) auto 0;
  padding-top: 22px;
  border-top: 1px solid rgba(255, 255, 255, 0.14);
  color: #9fb0a7;
  text-align: center;
  font-size: 12px;
  letter-spacing: 0.02em;
}

@media (max-width: 720px) {
  .footer-container {
    grid-template-columns: 1fr;
    gap: 30px;
  }

  .footer-links {
    justify-content: flex-start;
    padding-top: 0;
  }
}
</style>
