-- Uji 021: kapasitas tim per jam. Semua data uji dibatalkan lagi (raise 'UJI_OK'). Gagal = ada error.
do $t$
declare c uuid; a uuid; long uuid; short uuid; d date; s08 uuid; s10 uuid; s12 uuid; b public.bookings; first public.bookings; n int; hit boolean; st text;
begin
  begin
    select id into c from public.profiles where role = 'customer' and is_active and coalesce(phone,'') <> '' limit 1;
    select id into a from public.profiles where role = 'admin' and is_active limit 1;
    select id into long from public.service_packages where name = 'Wedding Villa';
    select id into short from public.service_packages where name = 'Birthday Villa';
    update public.service_packages set duration_minutes = 480 where id = long;
    update public.service_packages set duration_minutes = 30 where id = short;
    update public.site_settings set value = '4' where key = 'slot_capacity';
    update public.bookings set status = 'cancelled' where customer_id = c and status = 'pending';
    select slot_date into d from public.schedule_slots where status = 'available' and booked_count = 0 and slot_date > current_date + 3 group by 1 having count(*) = 6 order by 1 limit 1;
    select id into s08 from public.schedule_slots where slot_date = d and start_time = '08:00';
    select id into s10 from public.schedule_slots where slot_date = d and start_time = '10:00';
    select id into s12 from public.schedule_slots where slot_date = d and start_time = '12:00';
    perform set_config('request.jwt.claims', json_build_object('sub', c, 'role', 'authenticated')::text, true);

    -- 4 pesanan di jam yang sama diterima, yang ke-5 ditolak
    for i in 1..4 loop
      b := public.create_booking(short, s08, 'tempat ' || i, null, 'dp', '08:00');
      if i = 1 then first := b; end if;
      select status::text, booked_count into st, n from public.schedule_slots where id = s08;
      assert n = i and st = case when i < 4 then 'available' else 'held' end, format('pesanan ke-%s: %s/%s', i, n, st);
      update public.bookings set status = 'confirmed' where id = b.id and i > 1;  -- lewati batas 3 pesanan belum bayar
    end loop;
    hit := false; begin perform public.create_booking(short, s08, null, null, 'dp', '08:30'); exception when raise_exception then hit := sqlerrm like 'Jadwal sudah penuh%'; end;
    assert hit, 'pesanan ke-5 harus ditolak';
    hit := false; begin perform public.create_booking(long, s08, null, null, 'dp', '08:00'); exception when raise_exception then hit := true; end;
    assert hit, 'paket panjang yang menyentuh jam penuh ditolak';

    -- yang belum bayar selesai membayar → penuh (booked); batal → satu tim kosong lagi
    update public.bookings set status = 'confirmed' where id = first.id;
    select status::text into st from public.schedule_slots where id = s08; assert st = 'booked', 'semua terbayar = booked';
    perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
    perform public.admin_cancel_booking(first.id);
    select status::text, booked_count into st, n from public.schedule_slots where id = s08;
    assert st = 'available' and n = 3, 'batal satu: ' || st || n;

    -- pindah jadwal: hitungan pindah dari jam lama ke jam baru; pindah di jam yang sama tidak menghitung dirinya sendiri
    b := public.reschedule_booking(b.id, s10, '10:30');
    select booked_count into n from public.schedule_slots where id = s08; assert n = 2, 'jam lama berkurang';
    select booked_count into n from public.schedule_slots where id = s10; assert n = 1, 'jam baru bertambah';
    update public.site_settings set value = '1' where key = 'slot_capacity';
    select status::text into st from public.schedule_slots where id = s10; assert st = 'booked', 'kapasitas 1 → langsung penuh';
    b := public.reschedule_booking(b.id, s10, '11:00'); assert b.start_time = '11:00', 'geser di slot sendiri walau penuh';
    update public.site_settings set value = '10' where key = 'slot_capacity';
    select status::text into st from public.schedule_slots where id = s10; assert st = 'available', 'kapasitas 10 → terbuka lagi';

    -- hari ditutup tetap tertutup walau ada pesanan batal, dan menolak pesanan
    perform public.set_date_closed(d, true);
    perform public.admin_cancel_booking(b.id);
    select status::text, booked_count into st, n from public.schedule_slots where id = s10; assert st = 'closed' and n = 0, 'tetap tutup';
    perform set_config('request.jwt.claims', json_build_object('sub', c, 'role', 'authenticated')::text, true);
    hit := false; begin perform public.create_booking(short, s12, null, null, 'dp'); exception when raise_exception then hit := true; end;
    assert hit, 'slot tutup menolak pesanan';
    perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
    perform public.set_date_closed(d, false);

    -- kedaluwarsa dan pembayaran lunas menghitung ulang
    perform set_config('request.jwt.claims', json_build_object('sub', c, 'role', 'authenticated')::text, true);
    b := public.create_booking(long, s08, null, null, 'full');
    select count(*) into n from public.schedule_slots where id = any(b.slot_ids) and booked_count >= 1; assert n = 4, '8 jam memakai 4 slot';
    update public.bookings set payment_deadline = now() - interval '1 minute' where id = b.id;
    perform public.release_expired_bookings();
    select booked_count into n from public.schedule_slots where id = s12; assert n = 0, 'kedaluwarsa melepas tim';
    b := public.create_booking(short, s12, null, null, 'full');
    insert into public.payments(booking_id, payment_type, amount, status, gateway_order_id) values (b.id, 'full', b.total_price, 'pending', 'UJI-021');
    perform public.apply_payment_result('UJI-021', 'paid', 'x', 'va');
    select status::text, booked_count into st, n from public.schedule_slots where id = s12;
    assert st = 'available' and n = 1, 'lunas satu dari 10: masih terbuka, ' || st;
    raise exception 'UJI_OK';
  exception when raise_exception then
    if sqlerrm <> 'UJI_OK' then raise; end if;
  end;
end $t$;
