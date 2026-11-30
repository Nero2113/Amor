-- The deck's daily shuffle never breaks on an unlucky hash (Phase 3 final review).
begin;
select plan(3);
select lives_ok($$select public.shuffle_minutes('80000000abcdef')$$, 'the hash 0x80000000… doesn''t overflow');
select ok(public.shuffle_minutes('80000000abcdef') between 0 and 30, 'and still gives 0-30 minutes');
select ok((select bool_and(public.shuffle_minutes(md5(n::text)) between 0 and 30) from generate_series(1, 2000) n),
  'every shuffle is 0-30 minutes');
select * from finish();
rollback;
