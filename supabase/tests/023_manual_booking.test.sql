-- Uji 023: pesanan manual. Semua data uji dibatalkan lagi (raise 'UJI_OK'). Gagal = ada error.
do $t$
declare c uuid; a uuid; short uuid; d date; s08 uuid; b public.bookings; o public.bookings; p public.payments; n int; hit boolean; msg text; r jsonb;
begin
  begin
    select id into c from public.profiles where role = 'customer' and is_active and coalesce(phone,'') <> '' limit 1;
    select id into a from public.profiles where role = 'admin' and is_active limit 1;
    select id into short from public.service_packages where name = 'Birthday Villa';
    update public.service_packages set duration_minutes = 60, price = 500000 where id = short;
    update public.site_settings set value = '3' where key = 'slot_capacity';
    update public.bookings set status = 'cancelled' where customer_id = c and status = 'pending';
    select slot_date into d from public.schedule_slots where status = 'available' and booked_count = 0 and slot_date > current_date + 3 group by 1 having count(*) = 6 order by 1 limit 1;
    select id into s08 from public.schedule_slots where slot_date = d and start_time = '08:00';

    -- pelanggan ditolak
    perform set_config('request.jwt.claims', json_build_object('sub', c, 'role', 'authenticated')::text, true);
    o := public.create_booking(short, s08, 'Online', null, 'dp', '08:00');
    hit := false; begin perform public.create_manual_booking('X', '081234567890', short, s08, '08:00', 'A'); exception when raise_exception then hit := sqlerrm = 'Hanya admin'; end;
    assert hit, 'pelanggan tidak boleh membuat pesanan manual';
    hit := false; begin perform public.record_manual_payment(o.id, 'full', 'cash'); exception when raise_exception then hit := sqlerrm = 'Hanya admin'; end;
    assert hit, 'pelanggan tidak boleh melunasi sendiri';
    perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);

    -- data tidak lengkap ditolak dan tidak meninggalkan pesanan
    hit := false; begin perform public.create_manual_booking(' ', '081234567890', short, s08, '08:00', 'A'); exception when raise_exception then hit := sqlerrm like 'Nama%'; end; assert hit, 'nama';
    hit := false; begin perform public.create_manual_booking('X', '123', short, s08, '08:00', 'A'); exception when raise_exception then hit := sqlerrm like 'Nomor%'; end; assert hit, 'nomor';
    hit := false; begin perform public.create_manual_booking('X', '081234567890', short, s08, '08:00', 'A', null, 0); exception when raise_exception then hit := sqlerrm like 'Harga%'; end; assert hit, 'harga';
    hit := false; begin perform public.create_manual_booking('X', '081234567890', short, s08, '08:00', 'A', null, null, 'dp', null); exception when raise_exception then hit := sqlerrm like 'Metode%'; end; assert hit, 'metode';
    select count(*) into n from public.bookings where booking_date = d and customer_id is null; assert n = 0, 'tidak ada sisa';

    -- belum bayar: tidak kedaluwarsa, memakai kapasitas, tanpa notifikasi
    b := public.create_manual_booking(' Bu Sari ', '+62 812-3456-7890', short, s08, '08:30', 'Studio', '', 400000);
    assert b.status = 'pending' and b.payment_deadline is null and b.customer_name = 'Bu Sari' and b.total_price = 400000 and b.notes is null, 'belum bayar';
    perform public.release_expired_bookings();
    select * into b from public.bookings where id = b.id; assert b.status = 'pending', 'tidak kedaluwarsa';
    select booked_count into n from public.schedule_slots where id = s08; assert n = 2, 'kapasitas terhitung';

    -- DP lalu pelunasan; pembayaran yang tidak cocok atau dobel ditolak
    hit := false; begin perform public.record_manual_payment(b.id, 'settlement', 'cash'); exception when raise_exception then hit := true; end; assert hit, 'belum DP';
    b := public.record_manual_payment(b.id, 'dp', 'cash');
    assert b.status = 'confirmed' and b.payment_status = 'dp_paid' and b.payment_scheme = 'dp' and b.settlement_due_at is not null, 'DP';
    hit := false; begin perform public.record_manual_payment(b.id, 'dp', 'cash'); exception when raise_exception then hit := true; end; assert hit, 'DP dobel';
    b := public.record_manual_payment(b.id, 'settlement', 'transfer');
    assert b.status = 'paid' and b.payment_status = 'paid', 'lunas';
    select count(*), sum(amount) into n, msg from public.payments where booking_id = b.id and status = 'paid' and provider = 'manual' and paid_at is not null and not needs_review;
    assert n = 2 and msg::numeric = 400000, 'jumlah uang cocok';
    select count(*) into n from public.notifications where booking_id = b.id; assert n = 0, 'tanpa notifikasi otomatis';
    assert (select sum(net) from public.admin_revenue('day', current_date - 1)) >= 400000, 'masuk laporan';

    -- langsung lunas, dan penuh pada kapasitas 3
    b := public.create_manual_booking('Pak Edi', '081234567891', short, s08, '08:00', 'Villa', null, null, 'full', 'transfer');
    assert b.status = 'paid' and b.total_price = 500000, 'langsung lunas harga paket';
    hit := false; begin perform public.create_manual_booking('Y', '081234567890', short, s08, '08:00', 'A'); exception when raise_exception then hit := sqlerrm like '%penuh%'; end;
    assert hit, 'kapasitas berlaku untuk pesanan manual';

    -- batal: refund manual, bukan lewat Midtrans
    r := public.admin_cancel_booking(b.id, null, 50);
    assert (r->>'refund_total')::numeric = 250000, 'refund 50%';
    select * into p from public.payments where booking_id = b.id; assert p.refund_status = 'manual_needed', 'refund manual';
    perform public.mark_refund_manual_done(p.id);

    -- pesanan online dibayar tunai: tagihan Midtrans gugur; bila tetap terbayar, ditandai untuk refund. Notifikasi tetap jalan.
    insert into public.payments(booking_id, amount, payment_type, provider, gateway_order_id, status) values (o.id, o.dp_amount, 'dp', 'midtrans', 'UJI-MID', 'pending');
    o := public.record_manual_payment(o.id, 'full', 'cash');
    assert o.status = 'paid' and o.payment_scheme = 'full', 'online dibayar tunai';
    select * into p from public.payments where gateway_order_id = 'UJI-MID'; assert p.status = 'expired', 'tagihan lama gugur';
    perform public.apply_payment_result('UJI-MID', 'paid');
    select * into p from public.payments where gateway_order_id = 'UJI-MID'; assert p.needs_review and p.refund_status = 'requested', 'uang dobel ditandai';
    select count(*) into n from public.notifications where booking_id = o.id and type = 'status_paid'; assert n = 1, 'notifikasi pesanan online tetap ada';
    r := public.admin_cancel_booking(o.id, null, 100);
    assert (select count(*) from public.payments where booking_id = o.id and refund_status = 'requested' and provider = 'midtrans') = 1, 'refund midtrans tetap lewat Midtrans';
    raise exception 'UJI_OK';
  exception when raise_exception then
    if sqlerrm <> 'UJI_OK' then raise; end if;
  end;
end $t$;
-- hak akses
do $$ begin
  assert not has_function_privilege('anon', 'public.create_manual_booking(text,text,uuid,uuid,time,text,text,numeric,text,text)', 'execute');
  assert not has_function_privilege('anon', 'public.record_manual_payment(uuid,text,text)', 'execute');
end $$;
