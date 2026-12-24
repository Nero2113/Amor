-- Launch prep: "Download my data" returns your own data, and nothing private about anyone else.
begin;
select plan(10);

update public.app_settings set require_verification = false;
create or replace function pg_temp.u(n text) returns uuid language sql as $$ select ('00000000-0000-0000-0000-0000000132' || n)::uuid $$;
create or replace function pg_temp.area(n text) returns int language sql as $$ select id from public.areas where city_id = 'lagos' and name = n $$;
insert into auth.users (id, email) select pg_temp.u(n), n || '@test.amor' from unnest(array['a1','b1']) n;
insert into public.profiles (id, first_name, dob, gender, interested_in, city_id, area_id, status) values
  (pg_temp.u('a1'), 'Ada', '1997-02-02', 'woman', '{men}', 'lagos', pg_temp.area('Yaba'), 'active'),
  (pg_temp.u('b1'), 'Bayo', '1991-07-07', 'man', '{women}', 'lagos', pg_temp.area('Ikeja'), 'active');
insert into public.prompt_answers (user_id, position, prompt_id, answer) values (pg_temp.u('a1'), 1, 2, 'Suya and a sea breeze');
insert into public.matches (id, user_a, user_b, first_message_at) values (pg_temp.u('f1'), pg_temp.u('a1'), pg_temp.u('b1'), now());
insert into public.messages (match_id, sender, kind, body) values
  (pg_temp.u('f1'), pg_temp.u('a1'), 'text', 'Hi Bayo, from Ada'),
  (pg_temp.u('f1'), pg_temp.u('b1'), 'text', 'Bayo private reply');
insert into public.plus_memberships (user_id, ends_at, auto_renew, authorization_code, card_label)
  values (pg_temp.u('a1'), now() + interval '20 days', true, 'AUTH_secret_token', 'visa •••• 4081');
create or replace function pg_temp.as_user(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
end $$;
create temp table x (j jsonb);
grant select, insert on x to authenticated;

select pg_temp.as_user(pg_temp.u('a1'));
insert into x select public.my_data_export();
select is((select j #>> '{profile,first_name}' from x), 'Ada', 'your profile is in it');
select is((select j #>> '{profile,dob}' from x), '1997-02-02', 'including your own birthday');
select is((select j #>> '{prompts,0,answer}' from x), 'Suya and a sea breeze', 'your prompt answers');
select ok((select j::text like '%Hi Bayo, from Ada%' from x), 'the messages you sent');
select ok((select j::text not like '%Bayo private reply%' from x), 'not messages other people sent');
select ok((select j::text not like '%1991-07-07%' from x), 'not other people''s birthdays');
select is((select j #>> '{matches,0,with}' from x), 'Bayo', 'your matches, by first name');
select is((select j #>> '{plus,card_label}' from x), 'visa •••• 4081', 'your Plus membership');
select ok((select j::text not like '%AUTH_secret_token%' from x), 'but never the card token');
reset role;
select throws_ok($$ set local role anon; select public.my_data_export() $$, '42501', null, 'signed-out visitors get nothing');

select * from finish();
rollback;
