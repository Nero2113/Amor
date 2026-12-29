-- Add your own loves and can't-stands (owner, 2026-12-27): when something isn't on the list, a
-- member can add it. Their item is a normal row in `tastes` (official = false), so it shows on
-- profiles, counts in "Loves we share" and goes in data exports like any other. Two members who
-- type the same thing share one item, which is also how staff see what's popular. At most 2 of
-- your own in each list, 5 new items per member; a word filter and contact-detail check here.
-- Staff add popular ones to the main list, or hide bad ones (which takes them off profiles).

alter table public.tastes
  add column official boolean not null default true,
  add column created_by uuid references public.profiles (id) on delete set null,
  add column created_at timestamptz not null default now();

-- The reason a label can't be used, or null when it's fine. Kept in step with
-- src/lib/tastes/custom.ts (which only gives quicker feedback; this is the rule).
create or replace function public.custom_taste_problem(label text) returns text
language sql immutable set search_path = public as $$
  select case
    when char_length(label) < 2 then 'short'
    when char_length(label) > 24 then 'long'
    when label ~* '(@|https?|www\.|\.(com|ng|net|org|io|me)\M|whats ?app|telegram|snapchat|instagram|onlyfans)'
      or regexp_replace(label, '\D', '', 'g') ~ '\d{7,}' then 'contact'
    when label !~ '^[[:alpha:][:digit:] ''&.,!-]+$' then 'chars'
    when lower(label) ~ ('\m(' || array_to_string(array[
        'sex', 'sexy', 'porn', 'nude', 'nudes', 'naked', 'fuck\w*', 'shit', 'bitch\w*', 'pussy', 'dick',
        'cock', 'boobs?', 'ass', 'asshole', 'cunt', 'whore', 'slut', 'ashawo', 'olosho', 'runs girl',
        'hook ?ups?', 'escort', 'sugar (daddy|mummy|mommy)', 'nigg\w*', 'fag\w*', 'retard\w*', 'rape',
        'kill', 'weed', 'cocaine', 'coke', 'codeine', 'tramadol', 'yahoo boys?', 'g ?boys?', 'scam\w*',
        'onlyfans', '18\+', 'xxx', 'bbc', 'threesome', 'kinky', 'horny', 'blowjob', 'one night stand'
      ], '|') || ')\M') then 'blocked'
  end
$$;

create or replace function public.add_custom_taste(label text, emoji text) returns text
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  clean text := regexp_replace(btrim(coalesce(label, '')), '\s+', ' ', 'g');
  pic text := btrim(coalesce(emoji, ''));
  problem text;
  found text;
  new_id text;
begin
  if me is null then raise exception 'not signed in' using errcode = '42501'; end if;
  problem := public.custom_taste_problem(clean);
  if problem is not null then
    raise exception 'that can''t go on a sticker (%)', problem using errcode = '23514';
  end if;
  if pic = '' then pic := '✨'; end if;
  if char_length(pic) > 8 or pic ~ '[[:alnum:][:space:]<>]' then
    raise exception 'pick one emoji' using errcode = '23514';
  end if;
  -- Already on the list (or someone already added it): use that item.
  select t.id into found from public.tastes t
   where lower(t.label) = lower(clean) order by t.official desc limit 1;
  if found is not null then
    if not (select active from public.tastes where id = found) then
      raise exception 'that can''t go on a sticker (hidden)' using errcode = '23514';
    end if;
    return found;
  end if;
  if (select count(*) from public.tastes where created_by = me) >= 5 then
    raise exception 'you''ve added 5 of your own already' using errcode = '23514';
  end if;
  new_id := 'c-' || left(md5(lower(clean)), 12);
  insert into public.tastes (id, label, emoji, position, side, official, created_by)
  values (new_id, clean, pic, 1000, 'both', false, me);
  return new_id;
end $$;
revoke execute on function public.add_custom_taste(text, text) from public, anon;
grant execute on function public.add_custom_taste(text, text) to authenticated;

-- Saving: as before, plus at most 2 of members' own items in each list.
create or replace function public.save_tastes(loves text[], hates text[]) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not signed in' using errcode = '42501'; end if;
  loves := coalesce(loves, '{}'); hates := coalesce(hates, '{}');
  if cardinality(loves) not between 3 and 5 or cardinality(hates) > 5
     or (select count(distinct x) from unnest(loves) x) <> cardinality(loves)
     or (select count(distinct x) from unnest(hates) x) <> cardinality(hates) then
    raise exception 'pick 3 to 5 things you love and up to 5 you can''t stand' using errcode = '23514';
  end if;
  if loves && hates then
    raise exception 'something can''t be both a love and a can''t-stand' using errcode = '23514';
  end if;
  if exists (select 1 from unnest(loves) x
              where not exists (select 1 from public.tastes t where t.id = x and t.active and t.side <> 'hate')
                and not exists (select 1 from public.profile_tastes p where p.user_id = me and p.taste_id = x and p.kind = 'love'))
     or exists (select 1 from unnest(hates) x
              where not exists (select 1 from public.tastes t where t.id = x and t.active and t.side <> 'love')
                and not exists (select 1 from public.profile_tastes p where p.user_id = me and p.taste_id = x and p.kind = 'hate')) then
    raise exception 'pick from the list' using errcode = '23514';
  end if;
  if (select count(*) from public.tastes t where t.id = any (loves) and not t.official) > 2
     or (select count(*) from public.tastes t where t.id = any (hates) and not t.official) > 2 then
    raise exception 'up to 2 of your own in each list' using errcode = '23514';
  end if;
  delete from public.profile_tastes where user_id = me;
  insert into public.profile_tastes (user_id, taste_id, kind)
  select me, x, 'love' from unnest(loves) x
  union all
  select me, x, 'hate' from unnest(hates) x;
end $$;
revoke execute on function public.save_tastes(text[], text[]) from public, anon;
grant execute on function public.save_tastes(text[], text[]) to authenticated;

-- Staff: members' own items, most picked first.
create or replace function public.custom_tastes_for_review()
returns table (id text, label text, emoji text, uses bigint, created_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_staff(auth.uid()) then raise exception 'staff only' using errcode = '42501'; end if;
  return query
    select t.id, t.label, t.emoji, (select count(*) from public.profile_tastes p where p.taste_id = t.id), t.created_at
      from public.tastes t
     where not t.official and t.active
     order by 4 desc, t.created_at desc
     limit 200;
end $$;
revoke execute on function public.custom_tastes_for_review() from public, anon;
grant execute on function public.custom_tastes_for_review() to authenticated;

-- 'add': onto the main list for everyone. 'hide': gone, and off every profile.
create or replace function public.review_custom_taste(taste text, decision text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_staff(auth.uid()) then raise exception 'staff only' using errcode = '42501'; end if;
  if not exists (select 1 from public.tastes where id = taste and not official) then
    raise exception 'not a member''s own item' using errcode = '23514';
  end if;
  if decision = 'add' then
    update public.tastes set official = true,
      position = (select coalesce(max(position), 0) + 1 from public.tastes where official and position < 1000)
     where id = taste;
  elsif decision = 'hide' then
    update public.tastes set active = false where id = taste;
    delete from public.profile_tastes where taste_id = taste;
  else
    raise exception 'add or hide' using errcode = '22023';
  end if;
end $$;
revoke execute on function public.review_custom_taste(text, text) from public, anon;
grant execute on function public.review_custom_taste(text, text) to authenticated;
