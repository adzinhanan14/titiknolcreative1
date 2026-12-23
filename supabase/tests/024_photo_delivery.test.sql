-- Uji 024: link hasil foto. Semua data uji dibatalkan lagi (raise 'UJI_OK'). Gagal = ada error.
do $t$
declare a uuid; pk uuid; s uuid; st time; b public.bookings; bad text; hit boolean;
begin
  begin
    select id into a from public.profiles where role = 'admin' and is_active limit 1;
    select id into pk from public.service_packages where name = 'Birthday Villa';
    select id, start_time into s, st from public.schedule_slots where status = 'available' and booked_count = 0 and slot_date > current_date + 3 order by slot_date, start_time limit 1;
    perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
    b := public.create_manual_booking('Uji', '081234567890', pk, s, st, 'Studio', null, null, 'full', 'cash');
    update public.bookings set photo_url = 'https://drive.google.com/drive/folders/abc?usp=sharing' where id = b.id returning * into b;
    assert b.photo_url is not null and b.status = 'paid', 'link tersimpan, status tetap';
    foreach bad in array array['javascript:alert(1)', 'http://contoh.test/a', 'https://', 'https://a b', E'https://a\nb', ''] loop
      hit := false; begin update public.bookings set photo_url = bad where id = b.id; exception when check_violation then hit := true; end;
      assert hit, 'harus ditolak: ' || bad;
    end loop;
    update public.bookings set photo_url = null where id = b.id;
    raise exception 'UJI_OK';
  exception when raise_exception then
    if sqlerrm <> 'UJI_OK' then raise; end if;
  end;
end $t$;
