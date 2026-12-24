-- Timed jobs from Supabase (2026-12-22, for Vercel's free plan, whose own scheduler runs once a day):
-- call_app_job() asks the app to run a job, using the app address and job password kept in Supabase's
-- Vault. Without them it does nothing (no half-configured calls). Server-only.
begin;
select plan(4);

select is(public.call_app_job('expire-matches'), false, 'not set up yet: nothing is called');
select throws_ok($$ select public.call_app_job('../../etc') $$, '22023', null, 'only known job names');
set local role authenticated;
select throws_ok($$ select public.call_app_job('plus') $$, '42501', null, 'members can''t trigger jobs');
reset role;
select ok(public.amor_job_names() @> array['expire-matches','date-reminders','mixers','cities','plus','date-night','erase-accounts'],
  'all seven jobs are known');

select * from finish();
rollback;
