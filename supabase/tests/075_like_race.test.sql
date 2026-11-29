-- Two likes at the same moment (Phase 3 final review). Needs two real connections, so the
-- people are committed through dblink and removed at the end.
begin;
create extension if not exists dblink;
select plan(6);

create or replace function pg_temp.conn() returns text language sql as $$
  -- Locally (a throwaway cluster, superuser) over the socket. On the Supabase stack `postgres`
  -- isn't a superuser, so dblink must really log in: TCP with the local stack's standard dev
  -- password (CI's throwaway `supabase start`, not a secret).
  select case when (select rolsuper from pg_roles where rolname = current_user)
    then format('dbname=%s user=postgres host=%s port=%s', current_database(),
      split_part(current_setting('unix_socket_directories'), ',', 1), current_setting('port'))
    else format('dbname=%s user=postgres password=postgres host=127.0.0.1 port=%s',
      current_database(), current_setting('port'))
  end
$$;
create or replace function pg_temp.as_user_sql(uid text) returns text language sql as $$
  select format($f$begin; set local role authenticated;
    set local request.jwt.claims = '{"sub":"%s","role":"authenticated"}';$f$, uid)
$$;
select dblink_connect('setup', pg_temp.conn());
select dblink_exec('setup', $s$
  delete from auth.users where email like 'race-%@test.amor';
  update public.app_settings set require_verification = false;
  insert into auth.users (id, email) values
    ('00000000-0000-0000-0000-0000000075a1', 'race-ada@test.amor'),
    ('00000000-0000-0000-0000-0000000075b2', 'race-bayo@test.amor'),
    ('00000000-0000-0000-0000-0000000075c3', 'race-chidi@test.amor');
  insert into public.profiles (id, first_name, dob, gender, interested_in, city_id, status) values
    ('00000000-0000-0000-0000-0000000075a1', 'Ada', '1997-02-02', 'woman', '{men}', 'lagos', 'active'),
    ('00000000-0000-0000-0000-0000000075b2', 'Bayo', '1995-05-05', 'man', '{women}', 'lagos', 'active'),
    ('00000000-0000-0000-0000-0000000075c3', 'Chidi', '1994-04-04', 'man', '{women}', 'lagos', 'active');
$s$);
select dblink_connect('ada', pg_temp.conn());
select dblink_connect('bayo', pg_temp.conn());

-- Ada and Bayo like each other at once: Ada's like is still in flight when Bayo's arrives.
select dblink_exec('ada', pg_temp.as_user_sql('00000000-0000-0000-0000-0000000075a1'));
select * from dblink('ada', $$select public.like_user('00000000-0000-0000-0000-0000000075b2')::text$$) as r(t text);
select dblink_exec('bayo', pg_temp.as_user_sql('00000000-0000-0000-0000-0000000075b2'));
select dblink_send_query('bayo', $$select (public.like_user('00000000-0000-0000-0000-0000000075a1') ->> 'matched')::boolean$$);
select pg_sleep(0.3);
select is(dblink_is_busy('bayo'), 1, 'Bayo''s like waits for Ada''s to finish');
select dblink_exec('ada', 'commit');
select is((select m from dblink_get_result('bayo') as r(m boolean)), true, 'then it sees her like: it''s a match');
select count(*) from dblink_get_result('bayo') as r(x text); -- drain
select dblink_exec('bayo', 'commit');
select is((select n from dblink('setup', $$select count(*) from public.matches
  where user_a = '00000000-0000-0000-0000-0000000075a1'$$) as r(n bigint)), 1::bigint, 'exactly one match');

-- Ada likes Chidi twice at once (two tabs, a retry): one like is counted.
select dblink_exec('ada', pg_temp.as_user_sql('00000000-0000-0000-0000-0000000075a1'));
select * from dblink('ada', $$select public.like_user('00000000-0000-0000-0000-0000000075c3')::text$$) as r(t text);
select dblink_exec('bayo', pg_temp.as_user_sql('00000000-0000-0000-0000-0000000075a1'));
select dblink_send_query('bayo', $$select public.like_user('00000000-0000-0000-0000-0000000075c3')$$);
select pg_sleep(0.3);
select is(dblink_is_busy('bayo'), 1, 'the second like waits');
select dblink_exec('ada', 'commit');
select ok((select r is not null from dblink_get_result('bayo') as t(r jsonb)), 'and goes through');
select count(*) from dblink_get_result('bayo') as r(x text); -- drain
select dblink_exec('bayo', 'commit');
select is((select n from dblink('setup', $$select likes from public.daily_usage
  where user_id = '00000000-0000-0000-0000-0000000075a1'$$) as r(n int)), 2, 'Ada used 2 likes (Bayo, Chidi), not 3');

select dblink_disconnect('ada');
select dblink_disconnect('bayo');
select dblink_exec('setup', $$delete from auth.users where email like 'race-%@test.amor'$$);
select dblink_disconnect('setup');
select * from finish();
rollback;
