-- Migration number: 0010
-- [PERBAIKAN AGEN #3] Izinkan status 'expired' sehingga booking 'pending'
-- yang tidak dibayar bisa otomatis kedaluwarsa dan tidak memblokir tanggal
-- villa selamanya. SQLite tidak bisa mengubah CHECK via ALTER TABLE, jadi
-- tabel dibuat ulang dengan definisi CHECK yang diperbarui.

PRAGMA foreign_keys = OFF;

CREATE TABLE bookings_new (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  booking_code TEXT NOT NULL UNIQUE,
  villa_id INTEGER NOT NULL,
  guest_name TEXT NOT NULL,
  guest_phone TEXT NOT NULL,
  guest_email TEXT,
  check_in TEXT NOT NULL,
  check_out TEXT NOT NULL,
  guest_count INTEGER NOT NULL CHECK (guest_count > 0),
  special_request TEXT,
  total_price INTEGER NOT NULL CHECK (total_price >= 0),
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (
      status IN (
        'pending',
        'confirmed',
        'cancelled',
        'completed',
        'expired'
      )
    ),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  quoted_price_per_night INTEGER NOT NULL DEFAULT 0,
  CHECK (check_out > check_in),
  FOREIGN KEY (villa_id) REFERENCES villas(id)
    ON UPDATE CASCADE
    ON DELETE RESTRICT
);

INSERT INTO bookings_new (
  id, booking_code, villa_id, guest_name, guest_phone, guest_email,
  check_in, check_out, guest_count, special_request, total_price,
  status, created_at, updated_at, quoted_price_per_night
)
SELECT
  id, booking_code, villa_id, guest_name, guest_phone, guest_email,
  check_in, check_out, guest_count, special_request, total_price,
  status, created_at, updated_at, quoted_price_per_night
FROM bookings;

DROP TABLE bookings;

ALTER TABLE bookings_new RENAME TO bookings;

-- [PERBAIKAN AGEN] Pertahankan counter AUTOINCREMENT agar ID baru tidak
-- bertabrakan dengan ID lama setelah tabel dibuat ulang.
UPDATE sqlite_sequence
SET seq = MAX(seq, (SELECT COALESCE(MAX(id), 0) FROM bookings))
WHERE name = 'bookings';

CREATE INDEX IF NOT EXISTS idx_bookings_villa_dates
ON bookings (villa_id, check_in, check_out);

CREATE INDEX IF NOT EXISTS idx_bookings_status
ON bookings (status);

PRAGMA foreign_keys = ON;
