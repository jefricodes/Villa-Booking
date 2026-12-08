
import {
  createError,
  getRequestHeader,
  getRequestURL,
  type H3Event,
} from 'h3'

export function requireSameOrigin(event: H3Event): void {
  // Ambil Origin dari HTTP request.
  const origin = getRequestHeader(event, 'origin')

  if (!origin) {
    throw createError({
      statusCode: 403,
      statusMessage: 'Origin header wajib disertakan.',
    })
  }

  let originUrl: URL

  try {
    originUrl = new URL(origin)
  } catch {
    throw createError({
      statusCode: 403,
      statusMessage: 'Origin tidak valid.',
    })
  }

  // Ambil URL request menggunakan fungsi resmi H3.
  const applicationUrl = getRequestURL(event)

  // [PERBAIKAN AGEN PRODUKSI] Bandingkan protokol + hostname, bukan `origin`
  // utuh. Di `wrangler dev`/preview port bukan 80/443, Origin membawa port
  // (http://localhost:8787) sedangkan getRequestURL dari Nitro Cloudflare
  // hanya hostname (http://localhost) → sebelumnya semua mutasi admin 403.
  if (
    originUrl.hostname !== applicationUrl.hostname ||
    originUrl.protocol !== applicationUrl.protocol ||
    // Jika aplikasi punya port eksplisit, port harus sama persis.
    (applicationUrl.port && originUrl.port !== applicationUrl.port)
  ) {
    throw createError({
      statusCode: 403,
      statusMessage: 'Permintaan berasal dari origin yang tidak diizinkan.',
    })
  }
}
