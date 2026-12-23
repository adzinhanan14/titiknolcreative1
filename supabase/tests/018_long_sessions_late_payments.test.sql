-- Uji 018: semua data uji dibatalkan lagi lewat subtransaksi (raise 'UJI_OK'). Gagal = ada error.
do $t$
declare c uuid; a uuid; pk uuid; short uuid; old uuid; d date; s08 uuid; s10 uuid; s16 uuid; b public.bookings; r jsonb; n int; p public.payments; hit boolean;
begin
  begin
    update public.site_settings set value = '1' where key = 'slot_capacity';  -- aturan lama: satu pesanan per jam
    select id into c from public.profiles where role = 'customer' and is_active and coalesce(phone,'') <> '' limit 1;
    select id into a from public.profiles where role = 'admin' and is_active limit 1;
    select id into pk from public.service_packages where name = 'Wedding Villa';
    select id into short from public.service_packages where name = 'Birthday Villa';
    update public.service_packages set duration_minutes = 480 where id = pk;
    select slot_date into d from public.schedule_slots where status = 'available' and slot_date > current_date + 3 group by 1 having count(*) = 6 order by 1 limit 1;
    assert d is not null, 'tanggal uji tidak ada';
    select id into s08 from public.schedule_slots where slot_date = d and start_time = '08:00';
    select id into s10 from public.schedule_slots where slot_date = d and start_time = '10:00';
    select id into s16 from public.schedule_slots where slot_date = d and start_time = '16:00';
    perform set_config('request.jwt.claims', json_build_object('sub', c, 'role', 'authenticated')::text, true);

    b := public.create_booking(pk, s08, null, null, 'dp');
    select count(*) into n from public.schedule_slots where slot_date = d and status = 'held';
    assert n = 4 and cardinality(b.slot_ids) = 4, 'harus menahan 4 slot';
    hit := false; begin perform public.create_booking(short, s10, null, null, 'dp'); exception when raise_exception then hit := sqlerrm like 'Jadwal sudah penuh%'; end;
    assert hit, 'slot tengah harus tertolak';
    hit := false; begin perform public.create_booking(pk, s16, null, null, 'dp'); exception when raise_exception then hit := sqlerrm like 'Paket ini butuh 8 jam%'; end;
    assert hit, 'mulai 16.00 harus tertolak';
    insert into public.payments(booking_id, amount, payment_type, provider, gateway_order_id, status) values (b.id, 1000, 'dp', 'midtrans', 'UJI-1', 'pending');
    perform public.cancel_booking(b.id);
    select count(*) into n from public.schedule_slots where slot_date = d and status = 'available';
    assert n = 6, 'batal harus melepas semua slot';

    -- uang masuk setelah pesanan dibatalkan
    perform public.apply_payment_result('UJI-1', 'expired');
    perform public.apply_payment_result('UJI-1', 'paid'); perform public.apply_payment_result('UJI-1', 'paid');
    select * into p from public.payments where gateway_order_id = 'UJI-1';
    assert p.status = 'paid' and p.needs_review and p.refund_status = 'requested' and p.refund_amount = 1000, 'uang terlambat harus ditandai';
    select count(*) into n from public.notifications where booking_id = b.id and type = 'admin_needs_review';
    assert n = 1, 'admin dikabari sekali';

    -- tagihan lama yang dibayar tetap mengonfirmasi; tagihan kedua yang ikut dibayar ditandai refund
    b := public.create_booking(pk, s08, null, null, 'dp');
    insert into public.payments(booking_id, amount, payment_type, provider, gateway_order_id, status) values (b.id, 1000, 'dp', 'midtrans', 'UJI-2', 'expired'), (b.id, 1000, 'dp', 'midtrans', 'UJI-3', 'pending');
    perform public.apply_payment_result('UJI-2', 'paid');
    select * into b from public.bookings where id = b.id;
    assert b.status = 'confirmed', 'tagihan lama yang dibayar harus mengonfirmasi';
    select count(*) into n from public.schedule_slots where slot_date = d and status = 'booked';
    assert n = 4, 'harus booked 4 slot';
    perform public.apply_payment_result('UJI-3', 'paid');
    select * into p from public.payments where gateway_order_id = 'UJI-3';
    assert p.needs_review and p.refund_status = 'requested', 'bayar dobel harus ditandai';
    insert into public.payments(booking_id, amount, payment_type, provider, gateway_order_id, status) values (b.id, 1000, 'settlement', 'midtrans', 'UJI-4', 'pending');

    hit := false; begin update public.profiles set is_active = false where id = c; exception when raise_exception then hit := true; end;
    assert hit, 'is_active harus terkunci untuk pelanggan';
    select package_id into old from public.bookings where id = b.id;
    perform set_config('role', 'authenticated', true);
    select count(*) into n from public.service_packages where id = old;
    perform set_config('role', 'none', true);
    assert n = 1, 'paket aktif terbaca';
    update public.service_packages set is_active = false where id in (old, short);
    perform set_config('role', 'authenticated', true);
    select count(*) filter (where id = old) * 10 + count(*) filter (where id = short) into n from public.service_packages;
    perform set_config('role', 'none', true);
    assert n = 10, 'hanya paket nonaktif milik pesanan sendiri yang terbaca';

    perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
    update public.profiles set is_active = false where id = c;  -- admin boleh
    b := public.reschedule_booking(b.id, s10);
    select count(*) into n from public.schedule_slots where slot_date = d and status = 'booked' and start_time between '10:00' and '16:00';
    assert n = 4 and (select status from public.schedule_slots where id = s08) = 'available', 'pindah jadwal yang beririsan';
    perform public.apply_payment_result('UJI-4', 'paid');
    assert (select status from public.bookings where id = b.id) = 'paid', 'pelunasan';
    r := public.admin_cancel_booking(b.id, 'uji', 50);
    assert (r->>'refund_total')::numeric = 1000, 'refund 50% dari DP + pelunasan';
    assert (select refund_amount from public.payments where gateway_order_id = 'UJI-3') = 1000, 'refund bayar dobel tetap penuh';
    select count(*) into n from public.schedule_slots where slot_date = d and status = 'available';
    assert n = 6, 'batal admin melepas semua';

    update public.profiles set is_active = true where id = c;
    update public.service_packages set is_active = true where id = pk;
    perform set_config('request.jwt.claims', json_build_object('sub', c, 'role', 'authenticated')::text, true);
    b := public.create_booking(pk, s08, null, null, 'full');
    update public.bookings set payment_deadline = now() - interval '1 minute' where id = b.id;
    perform public.release_expired_bookings();
    select count(*) into n from public.schedule_slots where slot_date = d and status = 'available';
    assert n = 6 and (select status from public.bookings where id = b.id) = 'expired', 'kedaluwarsa melepas semua';
    raise exception 'UJI_OK';
  exception when raise_exception then
    if sqlerrm <> 'UJI_OK' then raise; end if;
  end;
end $t$;
