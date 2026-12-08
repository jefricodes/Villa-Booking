-- Migration number: 0008
-- [PERBAIKAN AGEN PRODUKSI] Backfill quoted_price_per_night untuk booking lama.
-- Migrasi 0007 menambah kolom dengan DEFAULT 0 tanpa backfill. Tanpa ini,
-- PATCH admin (status saja) bisa menimpa total_price menjadi 0.

UPDATE bookings
SET quoted_price_per_night = CAST(
  ROUND(total_price / MAX(1, julianday(check_out) - julianday(check_in)))
  AS INTEGER
)
WHERE quoted_price_per_night = 0
  AND total_price > 0;
