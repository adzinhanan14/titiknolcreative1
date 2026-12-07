-- Jalankan terpisah dari file berikutnya (nilai enum baru tidak boleh dipakai dalam transaksi yang sama).
alter type public.booking_status add value if not exists 'paid';     -- Lunas
alter type public.booking_status add value if not exists 'expired';  -- Kedaluwarsa
