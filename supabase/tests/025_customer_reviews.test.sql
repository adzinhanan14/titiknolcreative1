-- Uji 025: ulasan pelanggan. Semua data uji dibatalkan lagi (raise 'UJI_OK'). Gagal = ada error.
do $t$
declare c uuid; a uuid; pk uuid; s uuid; st time; b public.bookings; t public.testimonials; n int; msg text;
begin
  begin
    select id into c from public.profiles where role = 'customer' and is_active limit 1;
    select id into a from public.profiles where role = 'admin' and is_active limit 1;
    select id into pk from public.service_packages where name = 'Birthday Villa';
    select id, start_time into s, st from public.schedule_slots where status = 'available' and booked_count = 0 and slot_date > current_date + 3 order by slot_date, start_time limit 1;
    perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
    b := public.create_manual_booking('Uji', '081234567890', pk, s, st, 'Studio', null, null, 'full', 'cash');
    update public.bookings set customer_id = c where id = b.id;
    -- bukan pemilik
    begin perform public.submit_review(b.id, 5, 'Bagus sekali fotonya'); msg := ''; exception when others then msg := sqlerrm; end;
    assert msg like 'Pesanan tidak ditemukan%', 'bukan pemilik: ' || msg;
    perform set_config('request.jwt.claims', json_build_object('sub', c, 'role', 'authenticated')::text, true);
    -- sesi belum berlangsung
    begin perform public.submit_review(b.id, 5, 'Bagus sekali fotonya'); msg := ''; exception when others then msg := sqlerrm; end;
    assert msg like '%setelah sesi selesai%', 'sesi belum lewat: ' || msg;
    -- sudah dibatalkan
    update public.bookings set booking_date = current_date - 3 where id = b.id;
    begin -- status batal ikut dikembalikan saat blok ini gagal
      update public.bookings set status = 'cancelled' where id = b.id;
      perform public.submit_review(b.id, 5, 'Bagus sekali fotonya'); msg := ''; exception when others then msg := sqlerrm; end;
    assert msg like '%setelah sesi selesai%', 'dibatalkan: ' || msg;
    begin perform public.submit_review(b.id, 6, 'Bagus sekali fotonya'); msg := ''; exception when others then msg := sqlerrm; end;
    assert msg like '%bintang%', 'bintang: ' || msg;
    begin perform public.submit_review(b.id, 5, '   ok   '); msg := ''; exception when others then msg := sqlerrm; end;
    assert msg like '%10 sampai 300%', 'terlalu pendek: ' || msg;
    -- berhasil: masuk sebagai draf
    perform public.submit_review(b.id, 5, '  Bagus sekali fotonya  ');
    select x.* into t from public.testimonials x join public.bookings y on y.testimonial_id = x.id where y.id = b.id;
    assert t.rating = 5 and not t.is_published and t.quote = 'Bagus sekali fotonya' and t.role_label = 'Birthday Villa', 'draf tersimpan';
    begin perform public.submit_review(b.id, 1, 'Ulasan kedua kalinya'); msg := ''; exception when others then msg := sqlerrm; end;
    assert msg like '%sudah diberi ulasan%', 'dobel: ' || msg;
    -- hak akses: pemilik membaca drafnya tapi tidak bisa menerbitkan; pengunjung tidak melihat draf
    execute 'set local role authenticated';
    select count(*) into n from public.testimonials where id = t.id; assert n = 1, 'pemilik membaca';
    update public.testimonials set is_published = true where id = t.id; get diagnostics n = row_count; assert n = 0, 'pemilik tidak menerbitkan';
    perform set_config('request.jwt.claims', json_build_object('sub', gen_random_uuid(), 'role', 'authenticated')::text, true);
    select count(*) into n from public.testimonials where id = t.id; assert n = 0, 'akun lain tidak melihat draf';
    execute 'reset role'; execute 'set local role anon';
    select count(*) into n from public.testimonials where id = t.id; assert n = 0, 'pengunjung tidak melihat draf';
    execute 'reset role';
    assert not has_function_privilege('anon', 'public.submit_review(uuid,int,text)', 'execute'), 'anon tidak boleh';
    -- ulasan dihapus admin: pesanan tetap ada
    delete from public.testimonials where id = t.id;
    select count(*) into n from public.bookings where id = b.id and testimonial_id is null; assert n = 1, 'pesanan tetap ada';
    raise exception 'UJI_OK';
  exception when raise_exception then
    if sqlerrm <> 'UJI_OK' then raise; end if;
  end;
end $t$;
