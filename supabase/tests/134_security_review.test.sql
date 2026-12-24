-- Launch prep: fixes from the security review of chats and moderation.
begin;
select plan(16);

update public.app_settings set require_verification = false;
create or replace function pg_temp.u(n text) returns uuid language sql as $$ select ('00000000-0000-0000-0000-0000000134' || n)::uuid $$;
create or replace function pg_temp.area(n text) returns int language sql as $$ select id from public.areas where city_id = 'lagos' and name = n $$;
insert into auth.users (id, email) values
  (pg_temp.u('a1'), 'ada@test.amor'), (pg_temp.u('b1'), 'bayo@test.amor'), (pg_temp.u('c1'), 'chi@test.amor'),
  (pg_temp.u('d1'), 'mod.dayo@test.amor'), (pg_temp.u('d2'), 'mod.efe@test.amor'), (pg_temp.u('d3'), 'mod.funmi@test.amor'),
  (pg_temp.u('e1'), 'john.doe@gmail.com');
insert into public.profiles (id, first_name, dob, gender, interested_in, city_id, area_id, status) values
  (pg_temp.u('a1'), 'Ada', '1997-02-02', 'woman', '{men}', 'lagos', pg_temp.area('Yaba'), 'active'),
  (pg_temp.u('b1'), 'Bayo', '1995-01-01', 'man', '{women}', 'lagos', pg_temp.area('Ikeja'), 'active'),
  (pg_temp.u('c1'), 'Chi', '1995-01-01', 'man', '{women}', 'lagos', pg_temp.area('Ikeja'), 'active'),
  (pg_temp.u('d1'), 'Dayo', '1995-01-01', 'man', '{women}', 'lagos', pg_temp.area('Ikeja'), 'active'),
  (pg_temp.u('d2'), 'Efe', '1995-01-01', 'woman', '{men}', 'lagos', pg_temp.area('Ikeja'), 'active'),
  (pg_temp.u('d3'), 'Funmi', '1995-01-01', 'woman', '{men}', 'lagos', pg_temp.area('Ikeja'), 'active');
insert into public.staff (user_id, role) values (pg_temp.u('d1'), 'moderator'), (pg_temp.u('d2'), 'moderator'), (pg_temp.u('d3'), 'moderator');
create or replace function pg_temp.as_user(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
end $$;
create temp table kv (k text primary key, v text);
grant select, insert on kv to authenticated;

-- I-1: a banned or suspended moderator loses staff powers; nobody decides their own appeal, or one they're tied to.
reset role;
update public.profiles set suspended_until = now() + interval '3 days' where id = pg_temp.u('d3');
select ok(not public.is_staff(pg_temp.u('d3')), 'a suspended moderator is not staff');
update public.profiles set suspended_until = null where id = pg_temp.u('d3');
-- Ada reports moderator Dayo; Efe bans him; Dayo appeals.
select pg_temp.as_user(pg_temp.u('a1'));
insert into kv select 'r1', (public.report_user(pg_temp.u('d1'), 'harassment', null))::text;
select pg_temp.as_user(pg_temp.u('d2'));
select public.mod_act((select v from kv where k = 'r1')::uuid, 'ban', 'Repeated harassment');
reset role;
select ok(not public.is_staff(pg_temp.u('d1')), 'a banned moderator is not staff');
select pg_temp.as_user(pg_temp.u('d1'));
select public.appeal_ban('I would like this looked at again, please.');
reset role;
insert into kv select 'ap', id::text from public.appeals where member = pg_temp.u('d1');
select pg_temp.as_user(pg_temp.u('d1'));
select throws_ok($$ select public.mod_decide_appeal((select v from kv where k = 'ap')::uuid, 'lifted', 'mine') $$,
  '42501', null, 'a banned moderator can''t decide their own appeal');
-- Funmi is matched with Dayo: she can't decide it either.
reset role;
insert into public.matches (user_a, user_b) values (least(pg_temp.u('d1'), pg_temp.u('d3')), greatest(pg_temp.u('d1'), pg_temp.u('d3')));
select pg_temp.as_user(pg_temp.u('d3'));
select throws_ok($$ select public.mod_decide_appeal((select v from kv where k = 'ap')::uuid, 'lifted', 'friend') $$,
  'P0003', null, 'nor can a moderator matched with them');

-- M-3: staff don't see reports about themselves or filed by themselves in the queue.
select pg_temp.as_user(pg_temp.u('b1'));
select public.report_user(pg_temp.u('d2'), 'other', 'rude');
select pg_temp.as_user(pg_temp.u('d2'));
select is((select count(*)::int from public.mod_queue() where reported_id = pg_temp.u('d2')), 0, 'a moderator doesn''t see reports about themselves');

-- M-1: members can't ask about other people's standing.
select pg_temp.as_user(pg_temp.u('a1'));
select throws_ok($$ select public.can_see_people(pg_temp.u('d1')) $$, '42501', null, 'members can''t check someone else''s standing');
select throws_ok($$ select public.is_visible_profile(pg_temp.u('d1')) $$, '42501', null, 'or whether they''re visible');

-- I-2: the export doesn't reveal who blocked you or whose account was banned.
reset role;
insert into public.matches (id, user_a, user_b, first_message_at) values
  (pg_temp.u('f1'), pg_temp.u('a1'), pg_temp.u('b1'), now()),
  (pg_temp.u('f2'), pg_temp.u('a1'), pg_temp.u('c1'), now());
insert into public.blocks (blocker, blocked) values (pg_temp.u('c1'), pg_temp.u('a1'));
update public.matches set expired_at = now() where id = pg_temp.u('f2');
select pg_temp.as_user(pg_temp.u('a1'));
create temp table x as select public.my_data_export() as j;
select ok((select j::text like '%Bayo%' from x), 'a live match is in your export by name');
select ok((select j::text not like '%Chi%' from x), 'someone who blocked you is not named');
select ok((select j::text not like '%expired_at%' from x), 'and no match end times are given');
select is((select (j ->> 'past_matches')::int from x), 1, 'ended matches are just counted');

-- M-2: no "12 hours left" push about (or to) a match whose chat is hidden.
reset role;
insert into public.profiles (id, first_name, dob, gender, interested_in, city_id, area_id, status)
  values (pg_temp.u('e1'), 'John', '1994-01-01', 'man', '{women}', 'lagos', pg_temp.area('Yaba'), 'active');
insert into public.matches (id, user_a, user_b, created_at) values (pg_temp.u('f3'), pg_temp.u('b1'), pg_temp.u('e1'), now() - interval '62 hours');
update public.profiles set suspended_until = now() + interval '1 day' where id = pg_temp.u('e1');
select is((select count(*)::int from public.matches_needing_warning() where match_id = pg_temp.u('f3')), 0,
  'no 12-hours-left push while one of them is suspended');

-- M-5: a banned Gmail address can't come back with dots or a +tag.
insert into public.banned_emails (email, reason) values ('john.doe@gmail.com', 'banned');
select ok(public.email_refused('JohnDoe+again@googlemail.com'), 'gmail dots and +tags don''t get round a ban');
select ok(not public.email_refused('john.doe@yahoo.com'), 'other addresses are unaffected');

-- M-6: at most 20 messages a minute from one sender.
select ok((select count(*) from (select public.send_message(pg_temp.u('a1'), pg_temp.u('f1'), 'text', 'hi ' || g, null, null, '{}')
           from generate_series(1, 20) g) s) = 20, 'twenty messages in a minute go through');
select throws_ok($$ select public.send_message(pg_temp.u('a1'), pg_temp.u('f1'), 'text', 'one more', null, null, '{}') $$,
  'P0001', null, 'the 21st is refused');

select * from finish();
rollback;
