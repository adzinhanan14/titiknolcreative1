-- Uji 020: semua data uji dibatalkan lagi (raise 'UJI_OK'). Gagal = ada error.
do $t$
declare c uuid; a uuid; long uuid; short uuid; d date; s08 uuid; s10 uuid; s12 uuid; s18 uuid; b public.bookings; n int; hit boolean;
begin
  begin
    update public.site_settings set value = '1' where key = 'slot_capacity';  -- aturan lama: satu pesanan per jam
    select id into c from public.profiles where role = 'customer' and is_active and coalesce(phone,'') <> '' limit 1;
    select id into a from public.profiles where role = 'admin' and is_active limit 1;
    select id into long from public.service_packages where name = 'Wedding Villa';
    select id into short from public.service_packages where name = 'Birthday Villa';
    update public.service_packages set duration_minutes = 480 where id = long;
    update public.service_packages set duration_minutes = 30 where id = short;
    select slot_date into d from public.schedule_slots where status = 'available' and slot_date > current_date + 3 group by 1 having count(*) = 6 order by 1 limit 1;
    select id into s08 from public.schedule_slots where slot_date = d and start_time = '08:00';
    select id into s10 from public.schedule_slots where slot_date = d and start_time = '10:00';
    select id into s12 from public.schedule_slots where slot_date = d and start_time = '12:00';
    select id into s18 from public.schedule_slots where slot_date = d and start_time = '18:00';
    perform set_config('request.jwt.claims', json_build_object('sub', c, 'role', 'authenticated')::text, true);

    b := public.create_booking(long, s08, 'uji', null, 'dp', '09:30');
    assert b.start_time = '09:30' and b.slot_id = s08 and cardinality(b.slot_ids) = 5, '09.30-17.30 menyentuh 5 slot';
    hit := false; begin perform public.create_booking(short, s10, null, null, 'dp', '11:15'); exception when raise_exception then hit := sqlerrm like 'Jadwal sudah penuh%'; end;
    assert hit, 'jam di tengah sesi lain harus tertolak';
    perform public.create_booking(short, s18, null, null, 'dp', '19:30');
    hit := false; begin perform public.create_booking(short, s18, null, null, 'dp', '18:00'); exception when raise_exception then hit := true; end;
    assert hit, 'slot terpakai harus tertolak';
    perform public.cancel_booking(b.id);

    b := public.create_booking(short, s08, null, null, 'dp', '09:45');
    assert cardinality(b.slot_ids) = 2, '09.45-10.15 menyentuh 2 slot';
    perform public.cancel_booking(b.id);
    b := public.create_booking(long, s08, null, null, 'dp');   -- panggilan tampilan lama
    assert b.start_time = '08:00' and cardinality(b.slot_ids) = 4, 'tanpa jam = awal slot';

    perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
    perform public.admin_cancel_booking(x.id) from public.bookings x where x.booking_date = d and x.status = 'pending' and x.id <> b.id;
    b := public.reschedule_booking(b.id, s10, '11:30');
    assert b.start_time = '11:30' and cardinality(b.slot_ids) = 5, 'admin pindah ke 11.30-19.30';
    hit := false; begin perform public.reschedule_booking(b.id, s12, '12:15'); exception when raise_exception then hit := sqlerrm like 'Paket ini butuh 8 jam%'; end;
    assert hit, 'melewati jam tutup harus tertolak';
    hit := false; begin perform public.reschedule_booking(b.id, s08, '10:30'); exception when raise_exception then hit := sqlerrm like 'Jam mulai tidak valid%'; end;
    assert hit, 'jam di luar slot harus tertolak';
    select count(*) into n from public.schedule_slots where slot_date = d and status = 'held';
    assert n = 5, 'pindah yang gagal tidak mengubah jadwal';
    raise exception 'UJI_OK';
  exception when raise_exception then
    if sqlerrm <> 'UJI_OK' then raise; end if;
  end;
end $t$;
