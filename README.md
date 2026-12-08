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

## [PERBAIKAN AGEN] Cloudflare R2 (upload gambar villa)

Binding R2 bernama `R2_BUCKET` didefinisikan di `wrangler.jsonc`. Karena binding
hanya tersedia di runtime Cloudflare, **upload gambar tidak bisa diuji dengan
`npm run dev`**. Gunakan:

```bash
npm run preview   # build + wrangler dev (D1 & R2 lokal tersedia)
```

Alur gambar:

1. Admin mengupload lewat `/admin/villas/:id` → `POST /api/admin/upload-image`.
2. Server menyimpan objek ke R2 dengan key `villas/<timestamp>-<uuid>.<ext>`
   (validasi signature biner, maks. 5 MB per file).
3. URL kanonik yang disimpan di D1 adalah path proxy
   `/api/villa-image/villas/...` agar bekerja di lokal maupun produksi.
4. `R2_PUBLIC_URL` dikembalikan sebagai `data.publicUrl` (opsional) dan
   terdaftar di `nuxt.config.ts` (`image.domains`) untuk `<NuxtImg>`.
5. Gambar lama otomatis dihapus dari R2 saat diganti/dihapus.

Endpoint R2/admin tambahan:

- `POST /api/admin/villas/:id/gallery` — upload banyak foto galeri.
- `DELETE /api/admin/villas/:id/gallery` — hapus foto galeri.
- `DELETE /api/admin/upload-image` — rollback/hapus objek R2.

Semua perubahan ditandai dengan komentar `[PERBAIKAN AGEN]`.

### [PERBAIKAN AGEN] Deploy production (WAJIB)

`npm run deploy` **tidak** menjalankan migrasi D1. Kode produksi memakai kolom
`timezone` dan `quoted_price_per_night` (0007) serta backfill (0008), jadi
jalankan:

```bash
npm run deploy:production
# atau manual:
npm run build
npm run db:migrate:remote
npx wrangler d1 execute DB --remote --command="SELECT timezone, quoted_price_per_night FROM villas LIMIT 1"
npx wrangler deploy
```

Sebelum deploy, pastikan `database_id` di `wrangler.jsonc` benar-benar
merujuk database produksi (nama `villa-booking-dev` di config hanya label).
Jika ada `<NuxtImg :src="publicUrl">` dengan domain R2 berbeda, tambahkan
domain tersebut ke `image.domains` di `nuxt.config.ts`.
