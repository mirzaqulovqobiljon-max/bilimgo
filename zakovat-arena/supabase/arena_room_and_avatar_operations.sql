
create function public.arena_create_room(p_user_id uuid,p_game_id text,p_mode text,p_capacity integer) returns public.rooms language plpgsql security invoker set search_path='' as $$
declare r public.rooms%rowtype; a uuid; b uuid;
begin
 if p_mode not in ('duel','group','cooperative','team') or p_mode is null or p_capacity is null or p_capacity not between 2 and 40 or (p_mode='duel' and p_capacity<>2) or (p_mode='team' and (p_capacity<4 or p_capacity%2<>0)) then raise exception 'INVALID_ROOM';end if;
 if not exists(select 1 from public.games where id=p_game_id and enabled) then raise exception 'INVALID_GAME';end if;
 perform 1 from public.profiles where id=p_user_id for update;
 if not found then raise exception 'NO_PROFILE';end if;
 if (select count(*) from public.rooms where owner_id=p_user_id and status in ('waiting','playing') and expires_at>now())>=3 then raise exception 'ROOM_LIMIT';end if;
 loop
 insert into public.rooms(owner_id,game_id,code,mode,capacity) values(p_user_id,p_game_id,upper(left(replace(gen_random_uuid()::text,'-',''),10)),p_mode,p_capacity) on conflict(code) do nothing returning * into r;
 exit when found;
 end loop;
 if p_mode='team' then
 insert into public.teams(room_id,name) values(r.id,'A jamoa') returning id into a;
 insert into public.teams(room_id,name) values(r.id,'B jamoa') returning id into b;
 end if;
 insert into public.room_players(room_id,user_id,team_id,ready) values(r.id,p_user_id,a,false);
 return r;
end $$;
create function public.arena_join_room(p_user_id uuid,p_code text) returns public.rooms language plpgsql security invoker set search_path='' as $$
declare r public.rooms%rowtype; chosen uuid;
begin
 select * into r from public.rooms where code=upper(trim(p_code)) for update;
 if not found or r.expires_at<=now() or r.status not in ('waiting','playing') then raise exception 'ROOM_UNAVAILABLE';end if;
 if r.school_id is not null and not exists(select 1 from public.memberships where school_id=r.school_id and user_id=p_user_id) then raise exception 'ROOM_UNAVAILABLE';end if;
 if exists(select 1 from public.room_players where room_id=r.id and user_id=p_user_id) then return r;end if;
 if r.status<>'waiting' then raise exception 'ROOM_UNAVAILABLE';end if;
 if (select count(*) from public.room_players where room_id=r.id)>=r.capacity then raise exception 'ROOM_FULL';end if;
 if r.mode='team' then select t.id into chosen from public.teams t left join public.room_players rp on rp.team_id=t.id and rp.room_id=t.room_id where t.room_id=r.id group by t.id,t.name order by count(rp.user_id),t.name limit 1;end if;
 insert into public.room_players(room_id,user_id,team_id) values(r.id,p_user_id,chosen);
 return r;
end $$;
create function public.arena_ready(p_user_id uuid,p_room_id uuid,p_ready boolean) returns boolean language plpgsql security invoker set search_path='' as $$
begin
 perform 1 from public.rooms where id=p_room_id and status='waiting' and expires_at>now() for update;
 if not found or p_ready is null then raise exception 'ROOM_UNAVAILABLE';end if;
 update public.room_players set ready=p_ready where room_id=p_room_id and user_id=p_user_id;
 if not found then raise exception 'NOT_MEMBER';end if;
 return p_ready;
end $$;
create function public.arena_start_match(p_user_id uuid,p_room_id uuid) returns uuid language plpgsql security invoker set search_path='' as $$
declare r public.rooms%rowtype; m uuid;
begin
 select * into r from public.rooms where id=p_room_id for update;
 if not found or r.owner_id<>p_user_id or r.status<>'waiting' or r.expires_at<=now() then raise exception 'ROOM_UNAVAILABLE';end if;
 if (select count(*) from public.room_players where room_id=r.id)<2 or exists(select 1 from public.room_players where room_id=r.id and not ready) then raise exception 'NOT_READY';end if;
 if r.mode='team' and (select count(distinct team_id) from public.room_players where room_id=r.id)<>2 then raise exception 'TEAMS_REQUIRED';end if;
 insert into public.matches(room_id,game_id) values(r.id,r.game_id) returning id into m;
 update public.rooms set status='playing' where id=r.id;
 return m;
end $$;
create function public.arena_finish_match(p_match_id uuid) returns boolean language plpgsql security invoker set search_path='' as $$
declare r uuid;
begin
 update public.matches set status='finished',ended_at=now() where id=p_match_id and status='playing' returning room_id into r;
 if not found then return false;end if;
 if r is not null then update public.rooms set status='finished' where id=r and status='playing';end if;
 return true;
end $$;
create function public.arena_select_character(p_user_id uuid,p_character_id text) returns text language plpgsql security invoker set search_path='' as $$
begin
 if not exists(select 1 from public.player_characters pc join public.characters c on c.id=pc.character_id where pc.user_id=p_user_id and pc.character_id=p_character_id and c.enabled) then raise exception 'NOT_OWNED';end if;
 insert into public.player_loadouts(user_id,character_id) values(p_user_id,p_character_id) on conflict(user_id) do update set character_id=excluded.character_id;
 return p_character_id;
end $$;
create function public.arena_equip(p_user_id uuid,p_character_id text,p_item_id text) returns text language plpgsql security invoker set search_path='' as $$
declare v_slot text;
begin
 select ci.slot into v_slot from public.player_inventory pi join public.cosmetic_items ci on ci.id=pi.item_id where pi.user_id=p_user_id and pi.item_id=p_item_id and ci.enabled;
 if not found or not exists(select 1 from public.player_characters where user_id=p_user_id and character_id=p_character_id) then raise exception 'NOT_OWNED';end if;
 insert into public.equipped_items(user_id,character_id,slot,item_id) values(p_user_id,p_character_id,v_slot,p_item_id) on conflict(user_id,character_id,slot) do update set item_id=excluded.item_id;
 return v_slot;
end $$;
revoke all on function public.arena_create_room(uuid,text,text,integer),public.arena_join_room(uuid,text),public.arena_ready(uuid,uuid,boolean),public.arena_start_match(uuid,uuid),public.arena_finish_match(uuid),public.arena_select_character(uuid,text),public.arena_equip(uuid,text,text) from public,anon,authenticated;
grant execute on function public.arena_create_room(uuid,text,text,integer),public.arena_join_room(uuid,text),public.arena_ready(uuid,uuid,boolean),public.arena_start_match(uuid,uuid),public.arena_finish_match(uuid),public.arena_select_character(uuid,text),public.arena_equip(uuid,text,text) to service_role;
create index on public.audit_logs(actor_id);
create index on public.class_memberships(school_id,class_id);
create index on public.class_memberships(school_id,user_id);
create index on public.equipped_items(item_id,slot);
create index on public.equipped_items(user_id,item_id);
create index on public.matches(game_id);
create index on public.matches(room_id);
create index on public.player_achievements(achievement_id);
create index on public.player_characters(character_id);
create index on public.player_inventory(item_id);
create index on public.player_loadouts(user_id,character_id);
create index on public.room_players(room_id,team_id);
create index on public.rooms(game_id);
create index on public.rooms(school_id);
create index on public.safety_reports(reporter_id);
create index on public.safety_reports(room_id);
create index on public.safety_reports(target_id);
create index on public.tournament_matches(match_id);
create index on public.tournaments(game_id);
create index on public.tournaments(owner_id);
create index on public.tournaments(school_id);
create index on public.wallet_transactions(character_id);
create index on public.wallet_transactions(item_id);
