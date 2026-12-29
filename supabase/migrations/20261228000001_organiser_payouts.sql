-- Organiser payouts: each approved organiser's Paystack subaccount, so ticket money is split at payment and
-- goes to their bank. Amor keeps only the subaccount code, the bank's name, the account name and the last 4
-- digits; the account number itself is never stored (the checks refuse anything that could hold one).

create table public.organiser_payouts (
  user_id uuid primary key references public.organisers (user_id) on delete cascade,
  subaccount text not null check (subaccount ~ '^ACCT_[A-Za-z0-9_-]{1,60}$'),
  bank_name text not null check (char_length(bank_name) between 1 and 100 and bank_name !~ '[0-9]{5}'),
  account_name text not null check (char_length(account_name) between 1 and 200 and account_name !~ '[0-9]{5}'),
  last4 char(4) not null check (last4 ~ '^[0-9]{4}$'),
  updated_at timestamptz not null default now()
);
alter table public.organiser_payouts enable row level security;     -- functions only
revoke all on public.organiser_payouts from anon, authenticated;

-- Called by the server once Paystack has accepted the account (the service key has no user, so it names one).
create or replace function public.save_payouts(p_user uuid, p_subaccount text, p_bank text, p_name text, p_last4 text)
returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_organiser(p_user) then
    raise exception 'approved organisers only' using errcode = '42501';
  end if;
  insert into public.organiser_payouts (user_id, subaccount, bank_name, account_name, last4, updated_at)
  values (p_user, p_subaccount, p_bank, p_name, p_last4, public.app_now())
  on conflict (user_id) do update set subaccount = excluded.subaccount, bank_name = excluded.bank_name,
    account_name = excluded.account_name, last4 = excluded.last4, updated_at = excluded.updated_at;
end $$;

create or replace function public.my_payouts() returns table (bank_name text, account_name text, last4 text)
language sql stable security definer set search_path = public as $$
  select p.bank_name, p.account_name, p.last4::text from public.organiser_payouts p where p.user_id = auth.uid()
$$;

-- Can this organiser sell paid tickets?
create or replace function public.payouts_ready(p_user uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_organiser(p_user) and exists (select 1 from public.organiser_payouts where user_id = p_user)
$$;

revoke execute on function public.save_payouts(uuid, text, text, text, text), public.payouts_ready(uuid)
  from public, anon, authenticated;
revoke execute on function public.my_payouts() from public, anon;
grant execute on function public.save_payouts(uuid, text, text, text, text), public.payouts_ready(uuid) to service_role;
grant execute on function public.my_payouts() to authenticated;
