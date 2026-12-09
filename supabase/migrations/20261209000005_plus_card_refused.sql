-- Phase 7A, task 5: tell a member when they asked to renew automatically but Paystack couldn't save their card
-- (some cards can't be charged again), so they know to pay again before Plus ends.
alter table public.plus_memberships add column cancelled_at timestamptz;

create or replace function public.cancel_plus() returns void
language sql security definer set search_path = public as $$
  update public.plus_memberships
     set auto_renew = false, authorization_code = null, card_label = null, cancelled_at = public.app_now(), updated_at = public.app_now()
   where user_id = auth.uid()
$$;

drop function public.my_plus();
create function public.my_plus()
returns table (active boolean, ends_at timestamptz, auto_renew boolean, card_label text, in_grace boolean, grace_until timestamptz,
               card_refused boolean)
language sql stable security definer set search_path = public as $$
  select coalesce(m.ends_at > public.app_now() or m.grace_until > public.app_now(), false), m.ends_at,
         coalesce(m.auto_renew, false), m.card_label,
         coalesce(m.ends_at <= public.app_now() and m.grace_until > public.app_now(), false), m.grace_until,
         -- The latest Plus payment asked to renew automatically, yet no card is saved and it wasn't cancelled since.
         coalesce(m.authorization_code is null and exists (
           select 1 from public.payments x
            where x.user_id = me.uid and x.kind = 'plus_month' and x.status = 'paid' and x.auto_renew
              and x.paid_at = (select max(y.paid_at) from public.payments y
                                where y.user_id = me.uid and y.kind in ('plus_month', 'plus_renewal') and y.status = 'paid')
              and x.paid_at > coalesce(m.cancelled_at, '-infinity')), false)
    from (select auth.uid() as uid) me
    left join public.plus_memberships m on m.user_id = me.uid
$$;
revoke execute on function public.my_plus() from public, anon;
grant execute on function public.my_plus() to authenticated;
