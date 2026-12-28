-- "Download my data" includes what the organiser features hold about you (organiser task 9): payout details, event
-- tickets, Pay for me requests, team memberships, your own team, follows and event views. Only yours, and nothing
-- about anyone else beyond your team's first names.
begin;
select plan(17);

update public.app_settings set require_verification = false;
select set_config('amor.now', '2026-12-28 12:00:00+01', true);
create or replace function pg_temp.u(n text) returns uuid language sql as $$ select ('00000000-0000-0000-0173-' || substr(md5(n), 1, 12))::uuid $$;
create or replace function pg_temp.as_user(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
end $$;

-- o1 sells tickets; ada buys, asks bayo's help and follows; o2 is another organiser; cee is someone else.
insert into auth.users (id, email) select pg_temp.u(n), n || '@test.amor' from unnest(array['o1','o2','ada','bayo','cee','np']) n;
insert into public.profiles (id, first_name, dob, gender, interested_in, city_id, area_id, status)
  select pg_temp.u(n), initcap(n), '1996-01-01', 'woman', '{men}', 'lagos',
         (select id from public.areas where city_id = 'lagos' and name = 'Yaba'), 'active'
    from unnest(array['o1','ada','bayo','cee']) n;
insert into public.organisers (user_id, name, organisation, phone, link, status) values
  (pg_temp.u('o1'), 'Tobi Secret', 'Lagos Vibes', '08031234567', 'https://vibes.example', 'approved'),
  (pg_temp.u('o2'), 'Kemi Secret', 'Kitchen Parties', '08039999999', 'https://kitchen.example', 'approved');
insert into public.organiser_payouts (user_id, recipient_code, bank_name, account_name, last4) values
  (pg_temp.u('o1'), 'RCP_test1', 'Test Bank', 'TOBI TEST', '6789'),
  (pg_temp.u('o2'), 'RCP_test2', 'Other Bank', 'KEMI TEST', '4321');
insert into public.events (id, organiser, name, venue, area_id, starts_at, ends_at, link, code, status)
  values (pg_temp.u('e1'), pg_temp.u('o1'), 'Beach Party', 'Bature', (select min(id) from public.areas where city_id = 'lagos'),
          '2027-01-10 19:00+01', '2027-01-10 23:00+01', 'https://vibes.example/g', public.new_event_code(), 'live');
insert into public.event_ticket_types (id, event_id, name, price_kobo, places)
  values (pg_temp.u('t1'), pg_temp.u('e1'), 'Early table', 500000, 20);
insert into public.event_tickets (event_id, type_id, user_id, status, paid_at) values
  (pg_temp.u('e1'), pg_temp.u('t1'), pg_temp.u('ada'), 'paid', public.app_now()),
  (pg_temp.u('e1'), pg_temp.u('t1'), pg_temp.u('cee'), 'paid', public.app_now());
insert into public.pay_requests (requester, kind, target_id, type_id, ticket_id, status, expires_at, payer_email_hash,
                                 item_name, ticket_name, price_kobo, fee_kobo, amount_kobo, subaccount) values
  (pg_temp.u('ada'), 'event', pg_temp.u('e1'), pg_temp.u('t1'), pg_temp.u('x1'), 'paid', '2026-12-29 12:00+01',
   'payerhashsecret', 'Beach Party', 'Early table', 500000, 17500, 517500, 'ACCT_test1'),
  (pg_temp.u('cee'), 'mixer', pg_temp.u('m1'), pg_temp.u('c1'), pg_temp.u('x2'), 'open', '2026-12-29 12:00+01',
   null, 'Cees Mixer', 'Standard', 500000, 17500, 517500, null);
insert into public.organiser_team (organiser, member, role) values
  (pg_temp.u('o1'), pg_temp.u('bayo'), 'cohost'),
  (pg_temp.u('o1'), pg_temp.u('np'), 'door'),      -- no dating profile
  (pg_temp.u('o2'), pg_temp.u('ada'), 'door');
insert into public.organiser_follows (organiser, member) values
  (pg_temp.u('o1'), pg_temp.u('ada')), (pg_temp.u('o2'), pg_temp.u('cee'));
insert into public.event_views (event_id, user_id, day) values
  (pg_temp.u('e1'), pg_temp.u('ada'), '2026-12-28'), (pg_temp.u('e1'), pg_temp.u('cee'), '2026-12-27');

create temp table x (k text primary key, j jsonb);
grant select, insert on x to authenticated;
select pg_temp.as_user(pg_temp.u('ada'));
insert into x values ('ada', public.my_data_export());
select pg_temp.as_user(pg_temp.u('o1'));
insert into x values ('o1', public.my_data_export());
reset role;
create or replace function pg_temp.j(n text) returns jsonb language sql as $$ select j from x where k = n $$;

select is(pg_temp.j('ada') #>> '{profile,first_name}', 'Ada', 'what was there stays');
select ok(pg_temp.j('ada') ? 'signup_source', 'including the sign-up tag');
select is(pg_temp.j('o1') -> 'payout_details',
          '{"bank_name": "Test Bank", "account_name": "TOBI TEST", "last4": "6789"}'::jsonb,
          'payout details: bank, account name and last 4 only');
select is(pg_temp.j('ada') -> 'payout_details', 'null'::jsonb, 'none for a member without them');
select is(jsonb_array_length(pg_temp.j('ada') -> 'event_tickets'), 1, 'my event tickets only');
select is((pg_temp.j('ada') #> '{event_tickets,0}') - 'starts_at' - 'held_at' - 'paid_at',
          '{"event": "Beach Party", "type": "Early table", "status": "paid", "scanned_at": null}'::jsonb,
          'event, type, status');
select ok((pg_temp.j('ada') #> '{event_tickets,0}') ?& array['starts_at', 'held_at', 'paid_at'], 'with dates');
select is(jsonb_array_length(pg_temp.j('ada') -> 'pay_requests'), 1, 'my Pay for me requests only');
select is((select array_agg(k order by k) from jsonb_object_keys(pg_temp.j('ada') #> '{pay_requests,0}') k),
          array['asked_at', 'expires_at', 'for', 'item', 'paid_at', 'status'], 'what, status and dates; never the payer');
select is((pg_temp.j('ada') #> '{team_memberships,0}') - 'added_at',
          '{"organisation": "Kitchen Parties", "role": "door"}'::jsonb, 'the team I''m on');
select is((select jsonb_agg(m - 'added_at' order by m ->> 'role') from jsonb_array_elements(pg_temp.j('o1') -> 'my_team') m),
          '[{"first_name": "Bayo", "role": "cohost"}, {"first_name": null, "role": "door"}]'::jsonb,
          'my own team: first name and role');
select is(pg_temp.j('ada') -> 'my_team', '[]'::jsonb, 'no team of my own');
select is(pg_temp.j('ada') -> 'followed_organisers', '["Lagos Vibes"]'::jsonb, 'who I follow');
select is(pg_temp.j('o1') -> 'followed_organisers', '[]'::jsonb, 'never who follows me');
select is(pg_temp.j('ada') -> 'event_views', '[{"event": "Beach Party", "day": "2026-12-28"}]'::jsonb, 'event pages I opened');
select ok(pg_temp.j('ada')::text !~
            'payerhashsecret|Cees Mixer|cee@|bayo@|TOBI TEST|6789|ACCT_|RCP_|Tobi Secret|Kemi Secret|0803',
          'nothing about anyone else, payers or organisers');
select ok(pg_temp.j('o1')::text !~ 'ACCT_|RCP_|KEMI TEST|4321|bayo@|Early table|payerhashsecret',
          'the organiser gets no buyer, subaccount, recipient code or other organiser''s details');

select * from finish();
rollback;
