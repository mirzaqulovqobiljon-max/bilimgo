
create table public.arena_game_sessions(
 id uuid primary key,
 user_id uuid not null references public.profiles(id) on delete cascade,
 game_id text not null references public.games(id),
 payload jsonb not null check(jsonb_typeof(payload)='object'),
 revision integer not null default 0 check(revision>=0),
 created_at timestamptz not null default now(),
 expires_at timestamptz not null default now()+interval '30 minutes',
 finished boolean not null default false,
 reward jsonb
);
create index on public.arena_game_sessions(user_id,created_at desc);
create index on public.arena_game_sessions(game_id);
alter table public.arena_game_sessions enable row level security;
revoke all on public.arena_game_sessions from public,anon,authenticated;
grant select,insert,update,delete on public.arena_game_sessions to service_role;
create function public.arena_session_start(p_user_id uuid,p_game_id text,p_session_id uuid,p_payload jsonb) returns public.arena_game_sessions language plpgsql security invoker set search_path='' as $$
declare r public.arena_game_sessions%rowtype;
begin
 perform 1 from public.profiles where id=p_user_id for update;
 if not found then raise exception 'NO_PROFILE';end if;
 if not exists(select 1 from public.games where id=p_game_id and enabled) then raise exception 'INVALID_GAME';end if;
 if p_payload->>'token' is distinct from p_session_id::text then raise exception 'INVALID_STATE';end if;
 delete from public.arena_game_sessions where user_id=p_user_id and created_at<now()-interval '2 days';
 if (select count(*) from public.arena_game_sessions where user_id=p_user_id and created_at>now()-interval '24 hours')>=40 then raise exception 'DAILY_LIMIT';end if;
 insert into public.arena_game_sessions(id,user_id,game_id,payload) values(p_session_id,p_user_id,p_game_id,p_payload) returning * into r;
 return r;
end $$;
create function public.arena_session_commit(p_user_id uuid,p_session_id uuid,p_revision integer,p_payload jsonb,p_finished boolean,p_eligible boolean,p_score integer,p_won boolean) returns public.arena_game_sessions language plpgsql security invoker set search_path='' as $$
declare r public.arena_game_sessions%rowtype; a jsonb;
begin
 select * into r from public.arena_game_sessions where id=p_session_id and user_id=p_user_id for update;
 if not found or r.expires_at<=now() then raise exception 'SESSION_EXPIRED';end if;
 if r.finished then return r;end if;
 if r.revision<>p_revision then raise exception 'CONFLICT';end if;
 if p_payload->>'token' is distinct from p_session_id::text or p_finished is null or p_eligible is null or p_won is null or (p_eligible and not p_finished) then raise exception 'INVALID_STATE';end if;
 if p_finished and p_eligible then
 a:=public.arena_award(r.id,r.user_id,r.game_id,p_score,p_won);
 if not coalesce((a->>'awarded')::boolean,false) then raise exception 'DUPLICATE_RESULT';end if;
 a:=a||jsonb_build_object('earned_coins',case when p_won then 30 else 10 end,'earned_xp',case when p_won then 50 else 20 end);
 elsif p_finished then a:=jsonb_build_object('awarded',false,'earned_coins',0,'earned_xp',0);
 end if;
 update public.arena_game_sessions set payload=p_payload,revision=revision+1,finished=p_finished,reward=a where id=r.id returning * into r;
 return r;
end $$;
revoke all on function public.arena_session_start(uuid,text,uuid,jsonb),public.arena_session_commit(uuid,uuid,integer,jsonb,boolean,boolean,integer,boolean) from public,anon,authenticated;
grant execute on function public.arena_session_start(uuid,text,uuid,jsonb),public.arena_session_commit(uuid,uuid,integer,jsonb,boolean,boolean,integer,boolean) to service_role;
