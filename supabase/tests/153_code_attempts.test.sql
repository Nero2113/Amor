-- Guessing the sign-in code (owner's video, 2026-12-22): after 5 wrong codes for an email within
-- 15 minutes, Amor stops checking codes for it until a new code is asked for. Server-only.
begin;
select plan(8);

select set_config('amor.now', '2026-12-22 12:00:00+01', true);
select is(public.code_tries_left('Ada@Example.com '), 5, 'a fresh email has 5 tries');
select public.note_code_result('ada@example.com', false) from generate_series(1, 4);
select is(public.code_tries_left('ada@example.com'), 1, 'each wrong code uses one (same email, any case or spaces)');
select public.note_code_result('ada@example.com', false);
select is(public.code_tries_left('ada@example.com'), 0, 'after 5 wrong codes: none left');
select is(public.code_tries_left('bayo@example.com'), 5, 'other emails aren''t affected');
select set_config('amor.now', '2026-12-22 12:16:00+01', true);
select is(public.code_tries_left('ada@example.com'), 5, 'after 15 minutes the tries come back');
select public.note_code_result('ada@example.com', false);
select public.note_code_result('ada@example.com', true);
select is(public.code_tries_left('ada@example.com'), 5, 'signing in (or asking for a new code) clears the count');
select is((select count(*)::int from public.code_attempts where email_hash like '%@%'), 0, 'emails are stored only as a hash');
set local role authenticated;
select throws_ok($$ select public.code_tries_left('ada@example.com') $$, '42501', null, 'members and visitors can''t read or reset the count');
reset role;

select * from finish();
rollback;
