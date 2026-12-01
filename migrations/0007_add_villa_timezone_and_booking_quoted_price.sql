-- Migration number: 0007    2026-11-30T00:00:00.000Z


-- TAMBAH KOLOM timezone DI TABEL villas
-- Default: Asia/Makassar (WITA, UTC+8) untuk villa di Bali
-- Villa di timezone lain bisa di-update manual via admin

ALTER TABLE villas
ADD COLUMN timezone TEXT NOT NULL DEFAULT 'Asia/Makassar';

-- TAMBAH KOLOM quoted_price_per_night DI TABEL bookings
-- Menyimpan harga per malam SAAT user cek availability
-- Digunakan untuk validasi: kalau harga berubah sebelum confirm, tolak booking

ALTER TABLE bookings
ADD COLUMN quoted_price_per_night INTEGER NOT NULL DEFAULT 0;