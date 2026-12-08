/// <reference path="../../worker-configuration.d.ts" />

// [PERBAIKAN AGEN] import eksplisit (tidak bergantung pada auto-import Nitro)
import { createError } from 'h3'
import type { H3Event } from 'h3'

export function getD1(event: H3Event): D1Database {

  // Mengambil Cloudflare environment
  const env = event.context.cloudflare?.env as Env | undefined

  if (!env?.DB) {
    throw createError ({
        statusCode: 500,
        statusMessage: 'Database D1 (DB) tidak ditemukan di Cloudflare context.'
    })
  }

  // Mengambil binding database bernama DB
  return env.DB

}
