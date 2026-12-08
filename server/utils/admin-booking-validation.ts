import { z } from 'zod'
import { createError } from 'h3'
import { isValidDateOnly } from './booking-validation'

/**
 * [PERBAIKAN AGEN] Schema Zod bersama untuk CRUD booking admin.
 * Dipakai endpoint POST dan PATCH agar aturan validasi tidak diduplikasi.
 */
const dateField = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal harus YYYY-MM-DD.')
  .refine(isValidDateOnly, 'Tanggal tidak valid.')

const guestNameField = z.string().trim().min(2, 'Nama minimal 2 karakter.').max(100)
const guestPhoneField = z.string().trim().min(8, 'Nomor telepon minimal 8 karakter.').max(20)
const guestEmailField = z
  .string()
  .trim()
  .max(254)
  .refine((value) => value === '' || z.email().safeParse(value).success, 'Format email tidak valid.')
  .nullable()
  .optional()

const baseFields = {
  villaId: z.number().int().positive(),
  guestName: guestNameField,
  guestEmail: guestEmailField,
  guestPhone: guestPhoneField,
  checkIn: dateField,
  checkOut: dateField,
  guestCount: z.number().int().positive(),
  specialRequest: z.string().trim().max(1000).nullable().optional(),
  quotedPricePerNight: z.number().int().positive().optional(),
  status: z.enum(['pending', 'confirmed', 'cancelled', 'completed']).optional(),
  allowOverlap: z.boolean().optional()
}

export const adminBookingCreateSchema = z.strictObject(baseFields)

// PATCH: semua field edit opsional, tetapi currentStatus wajib untuk locking.
export const adminBookingUpdateSchema = z.strictObject({
  ...baseFields,
  villaId: z.number().int().positive().optional(),
  guestName: guestNameField.optional(),
  guestPhone: guestPhoneField.optional(),
  checkIn: dateField.optional(),
  checkOut: dateField.optional(),
  guestCount: z.number().int().positive().optional(),
  currentStatus: z.enum(['pending', 'confirmed', 'cancelled', 'completed'])
})

export type AdminBookingCreateInput = z.infer<typeof adminBookingCreateSchema>
export type AdminBookingUpdateInput = z.infer<typeof adminBookingUpdateSchema>

/** [PERBAIKAN AGEN] Parsing ID ketat: tolak "1.5", "1e2", spasi, dll. */
export function parseBookingId(raw: string | undefined): number {
  if (!raw || !/^[1-9]\d*$/.test(raw)) {
    throw createError({
      statusCode: 400,
      statusMessage: 'ID booking tidak valid. Harus berupa angka positif.'
    })
  }

  const id = Number(raw)
  if (!Number.isSafeInteger(id)) {
    throw createError({
      statusCode: 400,
      statusMessage: 'ID booking berada di luar batas yang valid.'
    })
  }

  return id
}
