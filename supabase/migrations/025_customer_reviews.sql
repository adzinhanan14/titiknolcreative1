-- 025: ulasan pelanggan. Pelanggan memberi bintang dan komentar setelah sesinya selesai; hasilnya masuk testimoni sebagai draf.
-- Draf tidak pernah tampil sendiri: admin yang menerbitkannya dari menu Konten.
-- Jalankan SEBELUM tampilan baru online. Aman dijalankan ulang.

-- rating terisi = ulasan asli pelanggan; kosong = testimoni yang ditulis admin
alter table public.testimonials add column if not exists rating int;
alter table public.testimonials drop constraint if exists testimonials_rating_check;
alter table public.testimonials add constraint testimonials_rating_check check (rating between 1 and 5);

-- Kaitannya disimpan di pesanan, supaya id pesanan tidak ikut terbaca publik lewat testimoni.
alter table public.bookings add column if not exists testimonial_id uuid references public.testimonials(id) on delete set null;
create unique index if not exists idx_bookings_testimonial on public.bookings(testimonial_id) where testimonial_id is not null;

drop policy if exists "Customer reads own review" on public.testimonials;
create policy "Customer reads own review" on public.testimonials for select to authenticated
  using (exists (select 1 from public.bookings b where b.testimonial_id = testimonials.id and b.customer_id = auth.uid()));

-- Satu ulasan per pesanan, hanya pemilik pesanan, hanya setelah sesi selesai.
create or replace function public.submit_review(p_booking_id uuid, p_rating int, p_quote text) returns void
language plpgsql security definer set search_path = 'public' as $$
declare v_b public.bookings; v_id uuid; v_quote text := btrim(coalesce(p_quote, ''));
begin
  select * into v_b from public.bookings where id = p_booking_id and customer_id = auth.uid() for update;
  if not found then raise exception 'Pesanan tidak ditemukan'; end if;
  if v_b.testimonial_id is not null then raise exception 'Pesanan ini sudah diberi ulasan.'; end if;
  if v_b.status not in ('paid','completed')
     or (v_b.status = 'paid' and upper(public.session_range(v_b)) > (now() at time zone 'Asia/Jakarta')) then
    raise exception 'Ulasan bisa diisi setelah sesi selesai.';
  end if;
  if p_rating is null or p_rating not between 1 and 5 then raise exception 'Pilih 1 sampai 5 bintang.'; end if;
  if length(v_quote) not between 10 and 300 then raise exception 'Tulis ulasan 10 sampai 300 huruf.'; end if;
  insert into public.testimonials(customer_name, role_label, quote, rating, is_published, sort_order)
  values (v_b.customer_name, (select name from public.service_packages where id = v_b.package_id), v_quote, p_rating, false,
          (select coalesce(max(sort_order), 0) + 1 from public.testimonials))
  returning id into v_id;
  update public.bookings set testimonial_id = v_id where id = v_b.id;
end; $$;
revoke all on function public.submit_review(uuid,int,text) from public, anon;
grant execute on function public.submit_review(uuid,int,text) to authenticated;
notify pgrst, 'reload schema';
