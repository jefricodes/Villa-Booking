# Nuxt Minimal Starter

Look at the [Nuxt documentation](https://nuxt.com/docs/getting-started/introduction) to learn more.

## Setup

Make sure to install dependencies:

```bash
# npm
npm install

# pnpm
pnpm install

# yarn
yarn install

# bun
bun install
```

## Development Server

Start the development server on `http://localhost:3000`:

```bash
# npm
npm run dev

# pnpm
pnpm dev

# yarn
yarn dev

# bun
bun run dev
```

## Production

Build the application for production:

```bash
# npm
npm run build

# pnpm
pnpm build

# yarn
yarn build

# bun
bun run build
```

Locally preview production build:

```bash
# npm
npm run preview

# pnpm
pnpm preview

# yarn
yarn preview

# bun
bun run preview
```

Check out the [deployment documentation](https://nuxt.com/docs/getting-started/deployment) for more information.

# VillaStay Booking System

Aplikasi manajemen booking villa modern yang dibangun dengan Nuxt 3, Cloudflare D1 (Database), Cloudflare R2 (Storage), dan integrasi Telegram.

## ✨ Fitur Utama

- **Manajemen Villa & Booking**: CRUD lengkap untuk villa dan reservasi tamu.
- **Cloudflare R2 Image Upload**: Upload dan proxy gambar villa dengan validasi MIME type berbasis *binary signature*.
- **Notifikasi Telegram Real-time**: Notifikasi otomatis ke admin saat ada booking baru dan pembayaran sukses.
- **Rate Limiting**: Proteksi endpoint publik dari spam dan brute-force.
- **Simulasi Pembayaran**: Alur pembayaran terintegrasi dengan update status booking otomatis.

## 🛠️ Setup & Development

Pastikan dependencies terinstall:
```bash
npm install