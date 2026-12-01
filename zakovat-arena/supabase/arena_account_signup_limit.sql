create table arena_private.account_signup_limits (window_start timestamptz primary key, attempts integer not null check(attempts between 1 and 20));
alter table arena_private.account_signup_limits enable row level security;
grant usage on schema arena_private to service_role;
grant select,insert,update,delete on arena_private.account_signup_limits to service_role;
create function public.arena_signup_slot() returns boolean language plpgsql security invoker set search_path='' as $$
declare slot timestamptz:=date_trunc('hour',now()); n integer;
begin delete from arena_private.account_signup_limits where window_start<slot-interval '24 hours'; insert into arena_private.account_signup_limits(window_start,attempts) values(slot,1) on conflict(window_start) do update set attempts=arena_private.account_signup_limits.attempts+1 where arena_private.account_signup_limits.attempts<20 returning attempts into n; return n is not null; end $$;
revoke all on function public.arena_signup_slot() from public,anon,authenticated;
grant execute on function public.arena_signup_slot() to service_role;