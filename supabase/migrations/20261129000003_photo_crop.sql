-- Task 6: each photo keeps its size and the member's chosen crop (focus point + zoom), so every
-- frame (polaroid, Discover card, chat avatar) shows the part of the photo they picked.
alter table public.photos
  add column width integer check (width > 0),
  add column height integer check (height > 0),
  add column crop_x numeric(4, 3) not null default 0.5 check (crop_x between 0 and 1),
  add column crop_y numeric(4, 3) not null default 0.35 check (crop_y between 0 and 1),
  add column crop_zoom numeric(4, 3) not null default 1 check (crop_zoom between 1 and 3);
