-- Phase 6C, task 5: admins load one mixer with its classes (and how many tickets each sold) to edit it.
create or replace function public.admin_mixer(p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  perform public.require_admin();
  return (
    select jsonb_build_object('id', m.id, 'name', m.name, 'venue', m.venue, 'area_id', m.area_id,
      'starts_at', m.starts_at, 'ends_at', m.ends_at, 'description', m.description, 'status', m.status,
      'classes', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name, 'price_kobo', c.price_kobo,
          'places', c.places, 'places_men', c.places_men, 'places_women', c.places_women, 'perks', to_jsonb(c.perks),
          'vip_see', c.vip_see, 'vip_sit', c.vip_sit,
          'sold', (select count(*) from public.tickets t where t.class_id = c.id and t.status in ('paid', 'refunded', 'removed')))
        order by c.position) from public.mixer_classes c where c.mixer_id = m.id), '[]'::jsonb))
    from public.mixers m where m.id = p_id
  );
end $$;
revoke execute on function public.admin_mixer(uuid) from public, anon;
grant execute on function public.admin_mixer(uuid) to authenticated;
