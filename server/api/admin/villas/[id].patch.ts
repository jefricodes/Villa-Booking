import { getD1 } from '../../../utils/d1'
import { requireAdmin } from '../../../utils/admin-session-auth'
import { requireSameOrigin } from '../../../utils/admin-security'
import { readBody, createError, getRouterParam } from 'h3'
// [PERBAIKAN AGEN #9/#10] Parsing ID ketat + tangkap pelanggaran UNIQUE
// agar slug duplikat konsekuen menghasilkan 409, bukan 500 mentah.
import { parseVillaId } from '../../../utils/parse-villa-id'
import { isD1UniqueConstraintError } from '../../../utils/d1-errors'
// [PERBAIKAN AGEN] cleanup objek R2 lama saat gambar/galeri diganti
import { deleteR2ObjectByUrl, getR2KeyFromUrl, normalizeR2Key } from '../../../utils/r2'
// [PERBAIKAN AGEN] kembalikan kontrak AdminVilla (camelCase), bukan row DB mentah
import { mapVillaRow, VILLA_SELECT_COLUMNS, type VillaRow } from '../../../utils/villa-mapper'
import type { AdminVilla } from '#shared/types/admin-villa'
// [PERBAIKAN AGEN] validasi timezone IANA agar tidak menyimpan nilai yang membuat Intl error.
import { isValidTimeZone } from '#shared/utils/date'

/**
 * [PERBAIKAN AGEN DASHBOARD VILLA] PATCH admin sekarang menerima seluruh field
 * villa yang bisa diedit (sebelumnya hanya pricePerNight/isActive/imageUrl/gallery),
 * sehingga panel admin bisa melakukan Update penuh seperti CRUD booking.
 * Field yang tidak dikirim tidak diubah (partial update tetap kompatibel).
 */
interface UpdateVillaBody {
  slug?: string
  name?: string
  location?: string
  description?: string
  pricePerNight?: number
  capacity?: number
  bedrooms?: number
  bathrooms?: number
  amenities?: string[]
  imageUrl?: string
  gallery?: string[]
  isActive?: number
  timezone?: string // [PERBAIKAN AGEN DASHBOARD VILLA] kolom dari migrasi 0007
}

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const PROXY_PREFIX = '/api/villa-image/'

function isValidImageUrl(value: unknown): value is string {
  if (typeof value !== 'string' || value.length === 0 || value.length > 2048) return false
  if (/^https?:\/\/.+/.test(value)) return true

  // [PERBAIKAN AGEN PRODUKSI] Samakan dengan proxy gambar: menolak path
  // seperti /api/villa-image/foo/bar.jpg yang akan 400 saat ditampilkan.
  if (value.startsWith(PROXY_PREFIX)) {
    return normalizeR2Key(value.slice(PROXY_PREFIX.length)) !== null
  }
  return false
}

function isText(value: unknown, min: number, max: number): value is string {
  return typeof value === 'string' && value.trim().length >= min && value.trim().length <= max
}

function isCount(value: unknown, min: number, max: number): value is number {
  return Number.isInteger(value) && (value as number) >= min && (value as number) <= max
}

export default defineEventHandler(async (event) => {
  // 1. [PERBAIKAN AGEN] Pertahanan berlapis seperti endpoint admin lain
  requireSameOrigin(event)
  await requireAdmin(event)

  // 2. [PERBAIKAN AGEN #9] Ambil & validasi ID villa dari URL parameter.
  // Number('1e2') === 100 dan Number('0x10') === 16, sehingga endpoint lain
  // sudah memakai parseVillaId yang ketat. Samakan di sini.
  const villaId = parseVillaId(getRouterParam(event, 'id'))

  // 3. Baca request body
  const body = await readBody<UpdateVillaBody>(event)

  const hasUpdate = (Object.keys(body ?? {}) as (keyof UpdateVillaBody)[]).some(
    (key) => body[key] !== undefined
  )

  if (!hasUpdate) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Minimal satu field villa harus di-update.'
    })
  }

  // 4. Validasi field
  if (body.slug !== undefined && !(isText(body.slug, 2, 80) && SLUG_PATTERN.test(body.slug))) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Slug hanya boleh huruf kecil, angka, dan tanda hubung (2-80 karakter).'
    })
  }
  if (body.name !== undefined && !isText(body.name, 3, 100)) {
    throw createError({ statusCode: 400, statusMessage: 'Nama villa harus 3-100 karakter.' })
  }
  if (body.location !== undefined && !isText(body.location, 3, 200)) {
    throw createError({ statusCode: 400, statusMessage: 'Lokasi harus 3-200 karakter.' })
  }
  if (body.description !== undefined && !isText(body.description, 10, 2000)) {
    throw createError({ statusCode: 400, statusMessage: 'Deskripsi harus 10-2000 karakter.' })
  }
  if (body.pricePerNight !== undefined && !isCount(body.pricePerNight, 100000, 1_000_000_000)) {
    throw createError({ statusCode: 400, statusMessage: 'Harga per malam minimal Rp100.000.' })
  }
  if (body.capacity !== undefined && !isCount(body.capacity, 1, 50)) {
    throw createError({ statusCode: 400, statusMessage: 'Kapasitas harus antara 1 sampai 50 orang.' })
  }
  if (body.bedrooms !== undefined && !isCount(body.bedrooms, 1, 20)) {
    throw createError({ statusCode: 400, statusMessage: 'Jumlah kamar tidur harus 1-20.' })
  }
  if (body.bathrooms !== undefined && !isCount(body.bathrooms, 1, 20)) {
    throw createError({ statusCode: 400, statusMessage: 'Jumlah kamar mandi harus 1-20.' })
  }
  if (body.isActive !== undefined && body.isActive !== 0 && body.isActive !== 1) {
    throw createError({ statusCode: 400, statusMessage: 'Status harus 0 (nonaktif) atau 1 (aktif).' })
  }
  // [PERBAIKAN AGEN DASHBOARD VILLA] validasi timezone IANA yang benar-benar dikenali runtime
  if (body.timezone !== undefined && !isValidTimeZone(body.timezone)) {
    throw createError({ statusCode: 400, statusMessage: 'Timezone tidak valid (gunakan nama IANA, mis. Asia/Makassar).' })
  }
  if (
    body.amenities !== undefined &&
    (!Array.isArray(body.amenities) ||
      body.amenities.length > 30 ||
      !body.amenities.every((item) => isText(item, 1, 60)))
  ) {
    throw createError({
      statusCode: 400,
      statusMessage: 'amenities harus array maksimal 30 fasilitas (masing-masing 1-60 karakter).'
    })
  }

  // imageUrl boleh URL absolute (http/https) ATAU path proxy internal (/api/villa-image/...)
  if (body.imageUrl !== undefined && !isValidImageUrl(body.imageUrl)) {
    throw createError({
      statusCode: 400,
      statusMessage: 'imageUrl harus URL http/https yang valid atau path /api/villa-image/ yang benar.'
    })
  }

  if (
    body.gallery !== undefined &&
    (!Array.isArray(body.gallery) ||
      body.gallery.length > 20 ||
      !body.gallery.every(isValidImageUrl))
  ) {
    throw createError({
      statusCode: 400,
      statusMessage: 'gallery harus berupa array maksimal 20 URL gambar yang valid.'
    })
  }

  // 5. Update database
  const db = getD1(event)

  // Simpan URL lama SEBELUM update untuk cleanup setelah commit
  const oldVilla = await db.prepare(`
    SELECT slug, image_url, gallery_json FROM villas WHERE id = ?
  `).bind(villaId).first<{ slug: string; image_url: string; gallery_json: string }>()

  if (!oldVilla) {
    throw createError({ statusCode: 404, statusMessage: 'Villa tidak ditemukan.' })
  }

  // [PERBAIKAN AGEN] Cegah duplikat slug saat admin mengubah slug
  if (body.slug !== undefined && body.slug !== oldVilla.slug) {
    const duplicate = await db.prepare('SELECT id FROM villas WHERE slug = ? AND id <> ? LIMIT 1')
      .bind(body.slug, villaId)
      .first<{ id: number }>()

    if (duplicate) {
      throw createError({ statusCode: 409, statusMessage: 'Slug villa sudah digunakan.' })
    }
  }

  const updates: string[] = ['updated_at = CURRENT_TIMESTAMP']
  const bindings: (number | string)[] = []

  const set = (column: string, value: string | number) => {
    updates.push(`${column} = ?`)
    bindings.push(value)
  }

  if (body.slug !== undefined) set('slug', body.slug.trim())
  if (body.name !== undefined) set('name', body.name.trim())
  if (body.location !== undefined) set('location', body.location.trim())
  if (body.description !== undefined) set('description', body.description.trim())
  if (body.pricePerNight !== undefined) set('price_per_night', body.pricePerNight)
  if (body.capacity !== undefined) set('capacity', body.capacity)
  if (body.bedrooms !== undefined) set('bedrooms', body.bedrooms)
  if (body.bathrooms !== undefined) set('bathrooms', body.bathrooms)
  if (body.isActive !== undefined) set('is_active', body.isActive)
  if (body.imageUrl !== undefined) set('image_url', body.imageUrl)
  if (body.gallery !== undefined) set('gallery_json', JSON.stringify(body.gallery))
  if (body.amenities !== undefined) set('amenities_json', JSON.stringify(body.amenities))
  if (body.timezone !== undefined) set('timezone', body.timezone.trim()) // [PERBAIKAN AGEN DASHBOARD VILLA]

  bindings.push(villaId)

  // [PERBAIKAN AGEN #10] Cek duplikat di atas bersifat best-effort. Dua request
  // bersamaan bisa sama-sama lolos, lalu salah satu kena UNIQUE constraint.
  // Tangkap dan ubah menjadi 409 seperti endpoint create/update villa lain.
  let result: D1Result
  try {
    result = await db.prepare(`
      UPDATE villas
      SET ${updates.join(', ')}
      WHERE id = ?
    `).bind(...bindings).run()
  } catch (error) {
    if (isD1UniqueConstraintError(error)) {
      throw createError({ statusCode: 409, statusMessage: 'Slug villa sudah digunakan.' })
    }
    throw error
  }

  if (result.meta.changes === 0) {
    throw createError({ statusCode: 404, statusMessage: 'Villa tidak ditemukan.' })
  }

  // [PERBAIKAN AGEN #5] Cleanup R2 (best-effort) setelah DB berhasil di-commit.
  // Bandingkan KEY, bukan string URL mentah: URL proxy (/api/villa-image/...) dan
  // public URL (https://<host>/...) mereferensikan objek yang sama. Jika dibanding
  // sebagai string, objek yang masih dipakai bisa terhapus sehingga gambar rusak.
  try {
    let oldGallery: string[] = []
    try {
      const parsed: unknown = JSON.parse(oldVilla.gallery_json || '[]')
      if (Array.isArray(parsed)) {
        oldGallery = parsed.filter((item): item is string => typeof item === 'string')
      }
    } catch {
      oldGallery = []
    }

    // Kumpulkan semua URL yang masih dipakai setelah update (gambar utama + galeri).
    // [PERBAIKAN AGEN #5] Jangan hapus objek lama yang ternyata masih dipakai
    // sebagai imageUrl baru walaupun tidak tercantum di gallery baru.
    const newUrls = [
      ...(body.imageUrl !== undefined ? [body.imageUrl] : []),
      ...(body.gallery !== undefined ? body.gallery : [])
    ]
    const stillUsedKeys = new Set(
      newUrls
        .map((url) => getR2KeyFromUrl(url))
        .filter((key): key is string => key !== null)
    )

    // Gambar utama lama: hapus hanya jika key-nya tidak dipakai lagi.
    const oldImageKey = getR2KeyFromUrl(oldVilla.image_url)
    if (oldImageKey && !stillUsedKeys.has(oldImageKey)) {
      await deleteR2ObjectByUrl(event, oldVilla.image_url)
    }

    // Galeri lama: sama, bandingkan berdasarkan key yang ternormalisasi.
    const seenKeys = new Set<string>()
    for (const url of oldGallery) {
      const key = getR2KeyFromUrl(url)
      if (!key || stillUsedKeys.has(key) || seenKeys.has(key)) continue
      seenKeys.add(key)
      await deleteR2ObjectByUrl(event, url)
    }
  } catch (cleanupError) {
    console.error('[PERBAIKAN AGEN] Gagal cleanup R2 lama:', cleanupError)
  }

  // 6. Return villa sesuai kontrak AdminVilla
  const updatedRow = await db.prepare(`
    SELECT ${VILLA_SELECT_COLUMNS} FROM villas WHERE id = ?
  `).bind(villaId).first<VillaRow>()

  if (!updatedRow) {
    throw createError({ statusCode: 404, statusMessage: 'Villa tidak ditemukan.' })
  }

  const mapped = mapVillaRow(updatedRow)
  const data: AdminVilla = {
    id: mapped.id,
    slug: mapped.slug,
    name: mapped.name,
    location: mapped.location,
    description: mapped.description,
    pricePerNight: mapped.pricePerNight,
    capacity: mapped.capacity,
    bedrooms: mapped.bedrooms,
    bathrooms: mapped.bathrooms,
    imageUrl: mapped.imageUrl,
    gallery: mapped.gallery,
    amenities: mapped.amenities,
    isActive: mapped.isActive ? 1 : 0
  }

  return {
    success: true,
    message: 'Villa berhasil di-update.',
    data
  }
})
