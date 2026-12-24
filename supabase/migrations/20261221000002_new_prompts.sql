-- Tester fixes (2026-12-21 spec, item 5): fresher, more playful prompts that start conversations.
-- The old general prompts are retired, not deleted: answers people already gave keep their question,
-- and the prompts page still offers a retired prompt to whoever answered it. The three
-- "My perfect {city} Saturday" prompts stay. Wording: docs/CONTENT_DRAFTS.md §2 (2026-12-21).
update public.prompts set active = false where city_scope is null;

insert into public.prompts (text)
select unnest(array[
  'My toxic trait is…',
  'The hill I will die on…',
  'My most controversial food opinion…',
  'Unpopular opinion: …',
  'You should not go out with me if…',
  'We''ll get along if you…',
  'I''ll fall for you if…',
  'Dating me is like…',
  'Green flag I didn''t know I needed…',
  'Ask me about the time I…',
  'Plot twist: I''m secretly…',
  'Something I think about way too often…',
  'Two truths and a lie, guess the lie:',
  'I''m irrationally competitive about…',
  'The way to win my mum over…',
  'The aunty question I''m tired of answering…',
  'My best "NEPA took light" moment…',
  'If we''re stuck in traffic together, I''ll…',
  'My go-to karaoke song (no judging)…',
  'The song on repeat this week…',
  'The show I''ve rewatched way too many times…',
  'The dish I can actually cook…',
  'Best suya spot, fight me:',
  'A small thing that makes my whole day…',
  'The biggest risk I took that paid off…',
  'Best advice my parents gave me…',
  'What I''d do with ₦10 million and a free weekend…',
  'Teach me something, I''ll teach you…',
  'First round is on me if you…',
  'Our first date, but make it a movie scene:',
  'Looking for my partner in crime for…',
  'Let''s argue about…'
])
on conflict (text) do update set active = true;
