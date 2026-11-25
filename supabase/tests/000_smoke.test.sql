begin;
select plan(3);

select has_schema('public', 'public schema exists');
select has_extension('pgcrypto', 'pgcrypto is installed (hashing and random UUIDs)');

-- auth.uid() returns the caller's user id from the JWT, as on Supabase
set local request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
select is(auth.uid(), '11111111-1111-1111-1111-111111111111'::uuid, 'auth.uid() reads the JWT subject');

select * from finish();
rollback;
