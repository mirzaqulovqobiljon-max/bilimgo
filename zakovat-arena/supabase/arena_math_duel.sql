
create table public.duel_rounds (
 match_id uuid not null references public.matches(id) on delete cascade,
 round_no integer not null check(round_no between 1 and 5),
 prompt text not null, options integer[] not null check(cardinality(options)=4),
 answer integer not null, primary key(match_id,round_no)
);
create table public.duel_progress (
 match_id uuid primary key references public.matches(id) on delete cascade,
 round_no integer not null default 1 check(round_no between 1 and 5),
 deadline timestamptz not null
);
create table public.duel_answers (
 match_id uuid not null, round_no integer not null,
 user_id uuid not null references public.profiles(id) on delete cascade,
 choice integer not null, points integer not null check(points between 0 and 150),
 primary key(match_id,round_no,user_id),
 foreign key(match_id,round_no) references public.duel_rounds(match_id,round_no) on delete cascade
);
create index on public.duel_answers(user_id);
do $$ declare t text; begin foreach t in array array['duel_rounds','duel_progress','duel_answers'] loop
 execute format('alter table public.%I enable row level security',t);
 execute format('revoke all on public.%I from public,anon,authenticated',t);
 execute format('grant select,insert,update,delete on public.%I to service_role',t);
end loop;end $$;
create function public.arena_duel(p_user_id uuid,p_action text,p_room_id uuid default null,p_code text default null,p_round integer default null,p_choice integer default null,p_ready boolean default null) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare r public.rooms%rowtype; m public.matches%rowtype; d public.duel_progress%rowtype; q public.duel_rounds%rowtype;
 n integer; a integer; b integer; c integer; ans integer; top_score integer; top_count integer;
 p record; players jsonb; question jsonb; result jsonb; v_now timestamptz; pts integer;
begin
 if p_action='leaderboard' then
 return coalesce((select jsonb_agg(to_jsonb(x)) from (select 'Arena-'||upper(left(replace(w.user_id::text,'-',''),8)) as nickname,w.xp,w.level from public.wallets w where w.xp>0 order by w.xp desc,w.user_id limit 20)x),'[]'::jsonb);
 end if;
 if p_action='create' then
 perform 1 from public.profiles where id=p_user_id for update;
 if not found then raise exception 'NO_PROFILE';end if;
 if (select count(*) from public.rooms where owner_id=p_user_id and created_at>now()-interval '24 hours')>=10 then raise exception 'DAILY_LIMIT';end if;
 r:=public.arena_create_room(p_user_id,'math','duel',2);
 p_room_id:=r.id;
 elsif p_action='join' then
 select * into r from public.rooms where code=upper(trim(p_code)) and game_id='math' and mode='duel';
 if not found then raise exception 'ROOM_UNAVAILABLE';end if;
 r:=public.arena_join_room(p_user_id,p_code);p_room_id:=r.id;
 end if;
 select * into r from public.rooms where id=p_room_id and game_id='math' and mode='duel' for update;
 if not found or not exists(select 1 from public.room_players rp where rp.room_id=r.id and rp.user_id=p_user_id) then raise exception 'ROOM_UNAVAILABLE';end if;
 if r.expires_at<=clock_timestamp() and r.status='waiting' then update public.rooms set status='closed' where id=r.id; r.status:='closed';end if;
 if p_action='leave' then
 if r.status='waiting' then
 if r.owner_id=p_user_id then update public.rooms set status='closed' where id=r.id;
 else delete from public.room_players where room_id=r.id and user_id=p_user_id;end if;
 elsif r.status='playing' then raise exception 'MATCH_ACTIVE';end if;
 return jsonb_build_object('left',true);
 elsif p_action='ready' then perform public.arena_ready(p_user_id,r.id,p_ready);
 elsif p_action='start' then
 m.id:=public.arena_start_match(p_user_id,r.id);
 for n in 1..5 loop
 a:=floor(random()*17)::int+3;b:=floor(random()*11)::int+2;c:=floor(random()*9)::int+1;ans:=a*b+c;
 insert into public.duel_rounds(match_id,round_no,prompt,options,answer) values(m.id,n,a||' × '||b||' + '||c||' = ?',array(select z from unnest(array[ans,ans+1,ans+b,ans-1])z order by random()),ans);
 end loop;
 insert into public.duel_progress(match_id,deadline) values(m.id,clock_timestamp()+interval '25 seconds');
 r.status:='playing';
 elsif p_action not in ('create','join','state','answer') then raise exception 'INVALID_ACTION';end if;
 select * into m from public.matches where room_id=r.id order by started_at desc limit 1;
 if r.status='playing' then
 select * into d from public.duel_progress where match_id=m.id for update;
 if not found then raise exception 'MATCH_UNAVAILABLE';end if;
 v_now:=clock_timestamp();
 if p_action='answer' and p_round=d.round_no and v_now<d.deadline then
 select * into q from public.duel_rounds where match_id=m.id and round_no=d.round_no;
 if p_choice is null or not(p_choice=any(q.options)) then raise exception 'INVALID_OPTION';end if;
 pts:=case when p_choice=q.answer then 100+least(50,greatest(0,floor(extract(epoch from d.deadline-v_now)*2)::int)) else 0 end;
 insert into public.duel_answers(match_id,round_no,user_id,choice,points) values(m.id,d.round_no,p_user_id,p_choice,pts) on conflict do nothing;
 end if;
 loop
 select count(*) into n from public.duel_answers da where da.match_id=m.id and da.round_no=d.round_no;
 exit when n<2 and v_now<d.deadline;
 if d.round_no=5 then
 perform public.arena_finish_match(m.id);r.status:='finished';
 select coalesce(max(x.total),0) into top_score from (select sum(points)::int as total from public.duel_answers where match_id=m.id group by user_id)x;
 select count(*) into top_count from (select sum(points)::int as total from public.duel_answers where match_id=m.id group by user_id)x where x.total=top_score;
 for p in select rp.user_id,coalesce(sum(da.points),0)::int as total from public.room_players rp left join public.duel_answers da on da.user_id=rp.user_id and da.match_id=m.id where rp.room_id=r.id group by rp.user_id order by rp.user_id loop
 if p.total>0 then perform public.arena_award(gen_random_uuid(),p.user_id,'math',p.total,p.total=top_score and top_count=1,m.id);end if;
 end loop;
 exit;
 end if;
 d.round_no:=d.round_no+1;
 d.deadline:=case when v_now>=d.deadline then d.deadline+interval '25 seconds' else v_now+interval '25 seconds' end;
 update public.duel_progress set round_no=d.round_no,deadline=d.deadline where match_id=m.id;
 end loop;
 end if;
 select coalesce(jsonb_agg(jsonb_build_object('nickname','Arena-'||upper(left(replace(rp.user_id::text,'-',''),8)),'me',rp.user_id=p_user_id,'owner',rp.user_id=r.owner_id,'ready',rp.ready,'score',coalesce((select sum(da.points) from public.duel_answers da where da.match_id=m.id and da.user_id=rp.user_id),0)) order by rp.joined_at),'[]'::jsonb)
 into players from public.room_players rp where rp.room_id=r.id;
 if r.status='playing' then
 select * into q from public.duel_rounds where match_id=m.id and round_no=d.round_no;
 question:=jsonb_build_object('round',d.round_no,'prompt',q.prompt,'options',q.options,'remainingMs',greatest(0,floor(extract(epoch from d.deadline-clock_timestamp())*1000)::int),'answered',exists(select 1 from public.duel_answers da where da.match_id=m.id and da.round_no=d.round_no and da.user_id=p_user_id));
 elsif r.status='finished' then
 select jsonb_build_object('score',g.score,'won',g.won,'coins',g.coins,'xp',g.xp) into result from public.game_results g where g.match_id=m.id and g.user_id=p_user_id;
 end if;
 return jsonb_build_object('id',r.id,'code',r.code,'status',r.status,'owner',r.owner_id=p_user_id,'players',players,'question',question,'result',result);
end $$;
revoke all on function public.arena_duel(uuid,text,uuid,text,integer,integer,boolean) from public,anon,authenticated;
grant execute on function public.arena_duel(uuid,text,uuid,text,integer,integer,boolean) to service_role;
