-- Migration number: 0009
-- [PERBAIKAN AGEN] Rate limit sederhana untuk endpoint publik (tanpa login).
-- Mencegah spam booking dan brute-force kode booking pada halaman pembayaran.

CREATE TABLE IF NOT EXISTS public_rate_limits (
  bucket TEXT NOT NULL,
  identifier TEXT NOT NULL,
  window_started_at INTEGER NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 1,
  PRIMARY KEY (bucket, identifier)
);

CREATE INDEX IF NOT EXISTS idx_public_rate_limits_window
ON public_rate_limits(window_started_at);
