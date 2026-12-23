-- Uji 022: pembagian tim. Semua data uji dibatalkan lagi (raise 'UJI_OK'). Gagal = ada error.
do $t$
declare c uuid; a uuid; short uuid; d date; s08 uuid; s10 uuid; b1 public.bookings; b2 public.bookings; b3 public.bookings; rina uuid; budi uuid; n int; hit boolean;
begin
  begin
    select id into c from public.profiles where role = 'customer' and is_active and coalesce(phone,'') <> '' limit 1;
    select id into a from public.profiles where role = 'admin' and is_active limit 1;
    select id into short from public.service_packages where name = 'Birthday Villa';
    update public.service_packages set duration_minutes = 60 where id = short;
    update public.site_settings set value = '4' where key = 'slot_capacity';
    update public.bookings set status = 'cancelled' where customer_id = c and status = 'pending';
    select slot_date into d from public.schedule_slots where status = 'available' and booked_count = 0 and slot_date > current_date + 3 group by 1 having count(*) = 6 order by 1 limit 1;
    select id into s08 from public.schedule_slots where slot_date = d and start_time = '08:00';
    select id into s10 from public.schedule_slots where slot_date = d and start_time = '10:00';
    insert into public.crew_members(name) values ('Rina Uji') returning id into rina;
    insert into public.crew_members(name) values ('Budi Uji') returning id into budi;
    perform set_config('request.jwt.claims', json_build_object('sub', c, 'role', 'authenticated')::text, true);
    b1 := public.create_booking(short, s08, 'A', null, 'dp', '08:00');
    b2 := public.create_booking(short, s08, 'B', null, 'dp', '08:30');
    b3 := public.create_booking(short, s08, 'C', null, 'dp', '09:00');

    -- pelanggan ditolak
    hit := false; begin perform public.set_booking_crew(b1.id, array[rina]); exception when raise_exception then hit := sqlerrm = 'Hanya admin'; end;
    assert hit, 'pelanggan tidak boleh mengatur tim';
    perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);

    -- dua kru di satu pesanan; bentrok ditolak dan tidak mengubah apa pun; sesi yang bersambung boleh
    perform public.set_booking_crew(b1.id, array[rina, budi, rina]);
    select count(*) into n from public.booking_crew where booking_id = b1.id; assert n = 2, 'dua kru';
    hit := false; begin perform public.set_booking_crew(b2.id, array[rina]); exception when raise_exception then hit := sqlerrm like 'Rina Uji sudah bertugas%'; end;
    assert hit, '08:30 bentrok dengan 08:00-09:00';
    select count(*) into n from public.booking_crew where booking_id = b2.id; assert n = 0, 'tidak ada sisa tugas';
    perform public.set_booking_crew(b3.id, array[rina]);

    -- mengganti tim membebaskan kru lama
    perform public.set_booking_crew(b1.id, array[rina]);
    perform public.set_booking_crew(b2.id, array[budi]);

    -- pindah jam: hanya kru yang bentrok yang dilepas
    update public.bookings set status = 'confirmed' where id in (b1.id, b2.id, b3.id);
    select count(*) into n from public.booking_crew where booking_id in (b1.id, b2.id, b3.id); assert n = 3, 'ganti status tidak melepas kru';
    b1 := public.reschedule_booking(b1.id, s10, '10:00');
    select count(*) into n from public.booking_crew where booking_id = b1.id; assert n = 1, 'jam kosong: kru ikut pindah';
    b1 := public.reschedule_booking(b1.id, s08, '09:15');
    select count(*) into n from public.booking_crew where booking_id = b1.id; assert n = 0, 'bentrok dengan b3: kru dilepas';
    select count(*) into n from public.booking_crew where booking_id = b3.id; assert n = 1, 'pesanan lain tidak berubah';

    -- pesanan batal membebaskan kru dan tidak bisa diatur
    perform public.admin_cancel_booking(b3.id);
    perform public.set_booking_crew(b1.id, array[rina]);
    hit := false; begin perform public.set_booking_crew(b3.id, array[budi]); exception when raise_exception then hit := true; end;
    assert hit, 'pesanan batal ditolak';

    -- kru nonaktif tidak bisa ditugaskan baru, tugas lama tetap; kru bertugas tidak bisa dihapus
    update public.crew_members set is_active = false where id in (rina, budi);
    perform public.set_booking_crew(b1.id, array[rina]);
    hit := false; begin perform public.set_booking_crew(b1.id, array[rina, budi]); exception when raise_exception then hit := sqlerrm like '%nonaktif%'; end;
    assert hit, 'kru nonaktif ditolak';
    hit := false; begin delete from public.crew_members where id = rina; exception when foreign_key_violation then hit := true; end;
    assert hit, 'kru yang punya tugas tidak bisa dihapus';
    hit := false; begin perform public.set_booking_crew(b1.id, array[gen_random_uuid()]); exception when raise_exception then hit := true; end;
    assert hit, 'kru tak dikenal ditolak';
    perform public.set_booking_crew(b1.id, null);
    select count(*) into n from public.booking_crew where booking_id = b1.id; assert n = 0, 'tim dikosongkan';

    -- paket tanpa durasi dianggap sampai akhir slot
    update public.service_packages set duration_minutes = null where id = short;
    select * into b2 from public.bookings where id = b2.id;
    assert upper(public.session_range(b2)) = d + time '10:00', 'akhir slot';
    raise exception 'UJI_OK';
  exception when raise_exception then
    if sqlerrm <> 'UJI_OK' then raise; end if;
  end;
end $t$;
-- hak akses
do $$ begin
  assert not has_function_privilege('anon', 'public.set_booking_crew(uuid,uuid[])', 'execute');
  assert not has_table_privilege('anon', 'public.crew_members', 'select');
  assert not has_table_privilege('authenticated', 'public.booking_crew', 'insert');
end $$;
