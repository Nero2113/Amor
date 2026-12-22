-- Chat revamp (2026-12-22 spec §3): photos and videos, replies, reactions, ticks (with a read
-- receipts switch), delete for me and delete for everyone.
begin;
select plan(26);

update public.app_settings set require_verification = false;
create or replace function pg_temp.u(n text) returns uuid language sql as $$ select ('00000000-0000-0000-0000-0000000142' || n)::uuid $$;
insert into auth.users (id, email) select pg_temp.u(n), n || '@test.amor' from unnest(array['a1','b1','c1']) n;
insert into public.profiles (id, first_name, dob, gender, interested_in, city_id, status)
select pg_temp.u(n), initcap(n), '1995-01-01', case when n = 'a1' then 'woman' else 'man' end,
       case when n = 'a1' then '{men}'::text[] else '{women}'::text[] end, 'lagos', 'active'
  from unnest(array['a1','b1','c1']) n;
insert into public.matches (id, user_a, user_b) values (pg_temp.u('f1'), pg_temp.u('a1'), pg_temp.u('b1')), (pg_temp.u('f2'), pg_temp.u('a1'), pg_temp.u('c1'));
-- Ada has Amor Plus: read ticks are a Plus perk (2026-12-22, see 146).
insert into public.plus_memberships (user_id, ends_at) values (pg_temp.u('a1'), now() + interval '30 days');
create or replace function pg_temp.as_user(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
end $$;
create or replace function pg_temp.send(who text, kind text, body text default null, media text default null, reply uuid default null) returns uuid language sql as $$
  select (public.send_message(p_sender => pg_temp.u(who), p_match => pg_temp.u('f1'), p_kind => kind, p_body => body,
          p_media_path => media, p_media_width => case when media is null then null else 800 end,
          p_media_height => case when media is null then null else 1000 end,
          p_media_seconds => case when kind = 'video' then 12 end, p_reply_to => reply)).id
$$;

-- Photos and videos (the server stores the cleaned file first).
select isnt(pg_temp.send('a1', 'photo', null, pg_temp.u('f1') || '/p1.webp'), null, 'a photo message');
select isnt(pg_temp.send('a1', 'video', 'Look!', pg_temp.u('f1') || '/v1.mp4'), null, 'a video with a caption');
select throws_ok($$ select pg_temp.send('a1', 'photo', null, null) $$, '23514', null, 'a photo needs its file');
select throws_ok(format($$ select pg_temp.send('a1', 'photo', null, %L) $$, pg_temp.u('f2') || '/x.webp'), '23514', null,
  'and the file must be in this chat''s folder');

-- Replies point at a message in the same chat.
select isnt(pg_temp.send('b1', 'text', 'Lovely!', null, (select id from public.messages where kind = 'photo')), null, 'a reply');
insert into public.messages (match_id, sender, kind, body) values (pg_temp.u('f2'), pg_temp.u('c1'), 'text', 'Other chat');
select throws_ok(format($$ select pg_temp.send('b1', 'text', 'Hm', null, %L) $$, (select id from public.messages where body = 'Other chat')),
  '23514', null, 'not to a message from another chat');

-- Media files: only the two people in the chat can open them.
insert into storage.objects (bucket_id, name) values ('chat-media', pg_temp.u('f1') || '/p1.webp');
select pg_temp.as_user(pg_temp.u('b1'));
select is((select count(*)::int from storage.objects where bucket_id = 'chat-media'), 1, 'the other person can open the photo');
reset role;
select pg_temp.as_user(pg_temp.u('c1'));
select is((select count(*)::int from storage.objects where bucket_id = 'chat-media'), 0, 'nobody else can');
reset role;

-- Reactions: one per person per message, from the six.
select pg_temp.as_user(pg_temp.u('b1'));
select lives_ok(format($$ select public.react(%L, '❤️') $$, (select id from public.messages where kind = 'photo')), 'react with ❤️');
select lives_ok(format($$ select public.react(%L, '😂') $$, (select id from public.messages where kind = 'photo')), 'change it to 😂');
select is((select array_agg(emoji) from public.message_reactions), array['😂'], 'one reaction per person');
select throws_ok(format($$ select public.react(%L, '🍆') $$, (select id from public.messages where kind = 'photo')), '23514', null, 'only the six');
select lives_ok(format($$ select public.react(%L, null) $$, (select id from public.messages where kind = 'photo')), 'remove it');
select is((select count(*)::int from public.message_reactions), 0, 'gone');
reset role;
select pg_temp.as_user(pg_temp.u('c1'));
select throws_ok(format($$ select public.react(%L, '❤️') $$, (select id from public.messages where kind = 'photo')), 'P0002', null,
  'nobody outside the chat can react');
reset role;

-- Ticks: delivered and read (both people have read receipts on by default).
select pg_temp.as_user(pg_temp.u('b1'));
select public.mark_chat(pg_temp.u('f1'), true);
reset role;
select ok((select read_up_to is not null and delivered_up_to is not null from public.chat_reads where match_id = pg_temp.u('f1') and user_id = pg_temp.u('b1')),
  'opening the chat marks it delivered and read');
select pg_temp.as_user(pg_temp.u('a1'));
select ok((select read_up_to is not null from public.chat_reads where user_id = pg_temp.u('b1')), 'Ada can see Bayo read it');
select public.set_read_receipts(false);
reset role;
select is((select read_up_to from public.chat_reads where user_id = pg_temp.u('b1')), null, 'Ada turning hers off hides his reads too');
select pg_temp.as_user(pg_temp.u('b1'));
select public.mark_chat(pg_temp.u('f1'), true);
reset role;
select ok((select read_up_to is null and delivered_up_to is not null from public.chat_reads where user_id = pg_temp.u('b1')),
  'while either has them off, only "delivered" is kept');

-- Delete for me / for everyone.
select pg_temp.as_user(pg_temp.u('b1'));
select lives_ok(format($$ select public.hide_message(%L) $$, (select id from public.messages where body = 'Look!')), 'delete for me');
select is((select count(*)::int from public.messages where body = 'Look!'), 0, 'gone for him');
reset role;
select pg_temp.as_user(pg_temp.u('a1'));
select is((select count(*)::int from public.messages where body = 'Look!'), 1, 'still there for her');
select throws_ok(format($$ select public.unsend_message(%L) $$, (select id from public.messages where body = 'Lovely!')), '42501', null,
  'only your own messages can be deleted for everyone');
select is(public.unsend_message((select id from public.messages where body = 'Look!')), pg_temp.u('f1') || '/v1.mp4',
  'delete for everyone (returns the file to remove)');
select ok((select deleted_at is not null and body is null and media_path is null from public.messages where id = (select id from public.messages where kind = 'video')),
  'leaves "This message was deleted"');
reset role;
update public.messages set created_at = now() - interval '2 hours' where kind = 'photo';
select pg_temp.as_user(pg_temp.u('a1'));
select throws_ok(format($$ select public.unsend_message(%L) $$, (select id from public.messages where kind = 'photo')), 'P0001', null,
  'only within an hour');
reset role;

select * from finish();
rollback;
