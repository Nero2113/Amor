-- Phase 7B, task 3: a closed city stays hidden both ways, except between matched people, and ticket
-- holders keep their mixer.
begin;
select plan(24);

update public.app_settings set require_verification = false;
create or replace function pg_temp.u(n text) returns uuid language sql as $$ select ('00000000-0000-0000-0000-0000000125' || n)::uuid $$;
create or replace function pg_temp.area(c text, n text) returns int language sql as $$ select id from public.areas where city_id = c and name = n $$;
insert into auth.users (id, email) select pg_temp.u(n), n || '@test.amor' from unnest(array['a1','b1','c1','d1','e1']) n;
insert into public.profiles (id, first_name, dob, gender, interested_in, city_id, area_id, status) values
  (pg_temp.u('a1'), 'Ada', '1997-02-02', 'woman', '{men}', 'lagos', pg_temp.area('lagos', 'Yaba'), 'active'),
  (pg_temp.u('b1'), 'Bayo', '1995-01-01', 'man', '{women}', 'lagos', pg_temp.area('lagos', 'Ikeja'), 'active'),
  (pg_temp.u('c1'), 'Chidi', '1995-01-01', 'man', '{women}', 'lagos', pg_temp.area('lagos', 'Yaba'), 'active'),
  (pg_temp.u('e1'), 'Emeka', '1995-01-01', 'man', '{women}', 'abuja', pg_temp.area('abuja', 'Wuse'), 'active');
insert into public.staff (user_id, role) values (pg_temp.u('d1'), 'admin');
insert into public.matches (id, user_a, user_b) values (pg_temp.u('f1'), pg_temp.u('a1'), pg_temp.u('b1'));
insert into public.photos (user_id, position, storage_path) values
  (pg_temp.u('a1'), 1, pg_temp.u('a1') || '/1.webp'), (pg_temp.u('b1'), 1, pg_temp.u('b1') || '/1.webp'),
  (pg_temp.u('c1'), 1, pg_temp.u('c1') || '/1.webp');
insert into storage.objects (bucket_id, name) values
  ('photos', pg_temp.u('a1') || '/1.webp'), ('photos', pg_temp.u('b1') || '/1.webp'), ('photos', pg_temp.u('c1') || '/1.webp');
insert into public.prompt_answers (user_id, position, prompt_id, answer)
  select pg_temp.u('b1'), 1, (select min(id) from public.prompts), 'Suya by the lagoon';
insert into public.voice_intros (user_id, storage_path, duration_s) values (pg_temp.u('b1'), pg_temp.u('b1') || '/v.webm', 10);
insert into public.profile_tastes (user_id, taste_id, kind) values (pg_temp.u('b1'), 'suya', 'love');
-- a Lagos mixer Ada holds a paid ticket for
insert into public.mixers (id, name, venue, area_id, starts_at, ends_at) values
  (pg_temp.u('aa'), 'Lagos Mixer', 'The Garden Room', pg_temp.area('lagos', 'Ikoyi'), now() + interval '3 days', now() + interval '3 days 4 hours');
insert into public.mixer_classes (id, mixer_id, name, price_kobo, places) values (pg_temp.u('ab'), pg_temp.u('aa'), 'Standard', 1000000, 50);
insert into public.tickets (mixer_id, class_id, user_id, status, qr_token, paid_at)
  values (pg_temp.u('aa'), pg_temp.u('ab'), pg_temp.u('a1'), 'paid', 'tok125ada', now());

-- Ada moves to Abuja, which is closed.
update public.profiles set city_id = 'abuja', area_id = pg_temp.area('abuja', 'Wuse') where id = pg_temp.u('a1');

create or replace function pg_temp.as_user(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
end $$;

-- Ada (closed city) still sees her match in full...
select pg_temp.as_user(pg_temp.u('a1'));
select is((select count(*)::int from public.profiles where id = pg_temp.u('b1')), 1, 'a moved member still sees her match''s profile');
select is((select count(*)::int from public.photos where user_id = pg_temp.u('b1')), 1, '...their photos');
select is((select count(*)::int from storage.objects where bucket_id = 'photos' and name = pg_temp.u('b1') || '/1.webp'), 1, '...the photo files');
select is((select count(*)::int from public.prompt_answers where user_id = pg_temp.u('b1')), 1, '...their prompts');
select is((select count(*)::int from public.voice_intros where user_id = pg_temp.u('b1')), 1, '...their voice intro');
select is((select count(*)::int from public.profile_tastes where user_id = pg_temp.u('b1')), 1, '...their loves');
select ok(public.person_age(pg_temp.u('b1')) is not null, '...and their age');
-- ...but nobody else.
select is((select count(*)::int from public.profiles where id = pg_temp.u('c1')), 0, 'but not anyone else in Lagos');
select is((select count(*)::int from public.photos where user_id = pg_temp.u('c1')), 0, 'nor their photos');
select is((select count(*)::int from public.discover_deck(20)), 0, 'her deck is empty while Abuja is closed');
select is((select count(*)::int from public.my_top_picks()), 0, 'no Top Picks');
select is((select count(*)::int from public.whats_on()), 0, 'no events');
select is((select count(*)::int from public.mixers_on()), 0, 'no mixer listings');
-- Her ticket still works.
select is((select count(*)::int from public.my_tickets() where mixer_id = pg_temp.u('aa')), 1, 'her Lagos ticket is still hers');

-- Bayo (Lagos) still sees Ada, but she is never in his deck.
select pg_temp.as_user(pg_temp.u('b1'));
select is((select count(*)::int from public.profiles where id = pg_temp.u('a1')), 1, 'the match still sees the moved member');
select is((select count(*)::int from public.photos where user_id = pg_temp.u('a1')), 1, 'and her photos');
reset role;
delete from public.matches where id = pg_temp.u('f1');
select pg_temp.as_user(pg_temp.u('b1'));
select is((select count(*)::int from public.discover_deck(50) d where d.id = pg_temp.u('a1')), 0, 'a closed-city member never appears in a deck');
select is((select count(*)::int from public.profiles where id = pg_temp.u('a1')), 0, 'once not matched, she is hidden again');
reset role;
insert into public.matches (id, user_a, user_b) values (pg_temp.u('f1'), pg_temp.u('a1'), pg_temp.u('b1'));

-- Chidi (Lagos, not matched) and Emeka (Abuja, closed, not matched) see nothing of Ada.
select pg_temp.as_user(pg_temp.u('c1'));
select is((select count(*)::int from public.profiles where id = pg_temp.u('a1')), 0, 'others in Lagos can''t see a closed-city member');
select is((select count(*)::int from storage.objects where bucket_id = 'photos' and name = pg_temp.u('a1') || '/1.webp'), 0, 'nor her photo files');
select ok(public.person_age(pg_temp.u('a1')) is null, 'nor her age');

-- A block hides matched people from each other again.
reset role;
insert into public.blocks (blocker, blocked) values (pg_temp.u('b1'), pg_temp.u('a1'));
select pg_temp.as_user(pg_temp.u('a1'));
select is((select count(*)::int from public.profiles where id = pg_temp.u('b1')), 0, 'a block hides the match');
reset role;
delete from public.blocks where blocker = pg_temp.u('b1');

-- The door still checks her in.
select pg_temp.as_user(pg_temp.u('d1'));
select is((select result from public.admin_scan(pg_temp.u('aa'), 'tok125ada')), 'ok', 'a closed-city ticket holder is checked in at the door');

-- Emeka in closed Abuja sees no Lagos mixer.
select pg_temp.as_user(pg_temp.u('e1'));
select is((select count(*)::int from public.mixer_photos(pg_temp.u('aa'))), 0, 'someone without a ticket sees nothing of the mixer');

select * from finish();
rollback;
