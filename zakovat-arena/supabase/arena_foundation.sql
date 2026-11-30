
create schema if not exists arena_private;
revoke all on schema arena_private from public, anon, authenticated;
create table public.profiles (
 id uuid primary key references auth.users(id) on delete cascade,
 nickname text not null unique check (nickname ~ '^[A-Za-z0-9_]{3,40}$'),
 created_at timestamptz not null default now()
);
create table public.games (id text primary key, name text not null, category text not null, enabled boolean not null default true);
create table public.characters (id text primary key, name text not null, price integer not null check(price>=0), min_level integer not null default 1 check(min_level>=1), enabled boolean not null default true, asset_path text);
create table public.cosmetic_items (id text primary key, name text not null, slot text not null check(slot in ('head','top','bottom','shoes','accessory','aura','emote','frame')), price integer not null check(price>=0), min_level integer not null default 1 check(min_level>=1), rarity text not null check(rarity in ('common','rare','epic','legendary')), enabled boolean not null default true, asset_path text, unique(id,slot));
create table public.wallets (user_id uuid primary key references public.profiles(id) on delete cascade, coins bigint not null default 0 check(coins>=0), xp bigint not null default 0 check(xp>=0), level bigint generated always as (1 + xp/100) stored);
create table public.player_characters (user_id uuid references public.profiles(id) on delete cascade, character_id text references public.characters(id), acquired_at timestamptz default now() not null, primary key(user_id,character_id));
create table public.player_inventory (user_id uuid references public.profiles(id) on delete cascade, item_id text references public.cosmetic_items(id), acquired_at timestamptz default now() not null, primary key(user_id,item_id));
create table public.player_loadouts (user_id uuid primary key references public.profiles(id) on delete cascade, character_id text not null, foreign key(user_id,character_id) references public.player_characters(user_id,character_id) on delete cascade);
create table public.equipped_items (user_id uuid not null, character_id text not null, slot text not null, item_id text not null, primary key(user_id,character_id,slot), foreign key(user_id,character_id) references public.player_characters(user_id,character_id) on delete cascade, foreign key(user_id,item_id) references public.player_inventory(user_id,item_id) on delete cascade, foreign key(item_id,slot) references public.cosmetic_items(id,slot));
create table public.schools (id uuid primary key default gen_random_uuid(), name text not null check(length(name) between 1 and 150));
create table public.platform_admins (user_id uuid primary key references public.profiles(id) on delete cascade);
create table public.memberships (school_id uuid references public.schools(id) on delete cascade, user_id uuid references public.profiles(id) on delete cascade, role text not null check(role in ('school_admin','teacher','student')), primary key(school_id,user_id));
create table public.classes (id uuid primary key default gen_random_uuid(), school_id uuid not null references public.schools(id) on delete cascade, name text not null, unique(school_id,name),unique(school_id,id));
create table public.class_memberships (school_id uuid not null, class_id uuid not null, user_id uuid not null, primary key(class_id,user_id), foreign key(school_id,class_id) references public.classes(school_id,id) on delete cascade, foreign key(school_id,user_id) references public.memberships(school_id,user_id) on delete cascade);
create table public.rooms (id uuid primary key default gen_random_uuid(), owner_id uuid not null references public.profiles(id) on delete cascade, game_id text not null references public.games(id), school_id uuid references public.schools(id) on delete cascade, code text not null unique check(code ~ '^[A-Z0-9]{6,10}$'), mode text not null check(mode in ('duel','group','cooperative','team')), status text not null default 'waiting' check(status in ('waiting','playing','finished','closed')), capacity integer not null check(capacity between 2 and 40), created_at timestamptz not null default now(), expires_at timestamptz not null default now()+interval '4 hours');
create table public.teams (id uuid primary key default gen_random_uuid(), room_id uuid not null references public.rooms(id) on delete cascade, name text not null check(length(name) between 1 and 32), unique(room_id,id),unique(room_id,name));
create table public.room_players (room_id uuid references public.rooms(id) on delete cascade, user_id uuid references public.profiles(id) on delete cascade, team_id uuid, ready boolean not null default false, joined_at timestamptz not null default now(), primary key(room_id,user_id),foreign key(room_id,team_id) references public.teams(room_id,id));
create table public.matches (id uuid primary key default gen_random_uuid(), room_id uuid references public.rooms(id) on delete set null, game_id text not null references public.games(id), status text not null default 'playing' check(status in ('playing','finished','cancelled')), started_at timestamptz not null default now(), ended_at timestamptz);
create table public.game_results (id uuid primary key default gen_random_uuid(), user_id uuid not null references public.profiles(id) on delete cascade, game_id text not null references public.games(id), match_id uuid references public.matches(id) on delete set null, score integer not null check(score between 0 and 1000000), won boolean not null, coins integer not null check(coins>=0), xp integer not null check(xp>=0), created_at timestamptz not null default now(), unique(match_id,user_id));
create table public.wallet_transactions (id uuid primary key default gen_random_uuid(), user_id uuid not null references public.profiles(id) on delete cascade, coin_delta integer not null, xp_delta integer not null default 0 check(xp_delta>=0), reason text not null check(reason in ('reward','cosmetic','character')), result_id uuid unique references public.game_results(id) on delete cascade, item_id text references public.cosmetic_items(id), character_id text references public.characters(id), created_at timestamptz default now() not null);
create table public.achievements (id text primary key, name text not null, description text not null);
create table public.player_achievements (user_id uuid references public.profiles(id) on delete cascade, achievement_id text references public.achievements(id), earned_at timestamptz default now() not null, primary key(user_id,achievement_id));
create table public.tournaments (id uuid primary key default gen_random_uuid(), school_id uuid references public.schools(id) on delete cascade, game_id text not null references public.games(id), owner_id uuid not null references public.profiles(id) on delete cascade, name text not null, status text not null default 'planned' check(status in ('planned','active','finished','cancelled')), starts_at timestamptz);
create table public.tournament_matches (tournament_id uuid references public.tournaments(id) on delete cascade, match_id uuid references public.matches(id) on delete cascade, primary key(tournament_id,match_id));
create table public.safety_reports (id uuid primary key default gen_random_uuid(), reporter_id uuid not null references public.profiles(id) on delete cascade, target_id uuid references public.profiles(id) on delete set null, room_id uuid references public.rooms(id) on delete set null, reason text not null check(reason in ('nickname','conduct','cheating','other')), status text not null default 'open' check(status in ('open','reviewed','closed')), created_at timestamptz not null default now());
create table public.audit_logs (id uuid primary key default gen_random_uuid(), actor_id uuid references public.profiles(id) on delete set null, action text not null, created_at timestamptz not null default now());
create index on public.memberships(user_id); create index on public.class_memberships(user_id); create index on public.rooms(owner_id); create index on public.room_players(user_id); create index on public.game_results(user_id,created_at desc); create index on public.game_results(game_id,score desc); create index on public.wallet_transactions(user_id,created_at desc);
insert into public.games(id,name,category) values ('difference','Farqlarni top','puzzle'),('blocks','Bloklar ustasi','puzzle'),('numbers','Raqamlar labirinti','puzzle'),('ropes','Tugunlar ustasi','puzzle'),('race','Neon poyga','arcade'),('build','Uy qurish simulyatori','simulation'),('targets','Lazer nishonlari','arcade'),('math','Matematik arena','education');
insert into public.characters(id,name,price) values ('titan','Titan',0),('phoenix','Phoenix',0),('shadow','Shadow',0),('cyber','Cyber',0),('nova','Nova',0),('storm','Storm',0);
insert into public.cosmetic_items(id,name,slot,price,min_level,rarity) values ('neon-armor','Neon zirh','top',750,5,'epic'),('cyber-mask','Cyber niqob','head',350,2,'rare'),('fire-wings','Olovli qanot','accessory',1500,10,'legendary'),('storm-shoes','Storm krossovka','shoes',250,1,'common'),('nova-aura','Nova aurasi','aura',500,3,'rare'),('blue-frame','Ko‘k profil ramkasi','frame',100,1,'common');
insert into public.achievements values ('first-win','Birinchi g‘alaba','Birinchi o‘yinda g‘alaba'),('ten-wins','O‘nta g‘alaba','10 ta o‘yinda g‘alaba'),('level-10','Professional','10-darajaga yetish');
do $$ declare r record; begin for r in select tablename from pg_tables where schemaname='public' loop execute format('alter table public.%I enable row level security',r.tablename); execute format('revoke all on table public.%I from public, anon, authenticated',r.tablename); execute format('grant select,insert,update,delete on table public.%I to service_role',r.tablename); end loop; end $$;
grant select on public.games,public.characters,public.cosmetic_items,public.achievements to anon,authenticated;
create policy games_read on public.games for select to anon,authenticated using(enabled);
create policy characters_read on public.characters for select to anon,authenticated using(enabled);
create policy cosmetics_read on public.cosmetic_items for select to anon,authenticated using(enabled);
create policy achievements_read on public.achievements for select to anon,authenticated using(true);
do $$ declare t text; begin foreach t in array array['wallets','player_characters','player_inventory','player_loadouts','equipped_items','game_results','wallet_transactions','player_achievements','memberships','class_memberships','room_players'] loop execute format('grant select on public.%I to authenticated',t); execute format('create policy own_read on public.%I for select to authenticated using ((select auth.uid())=user_id)',t); end loop; end $$;
grant select on public.profiles,public.rooms,public.teams to authenticated;
create policy own_profile on public.profiles for select to authenticated using(id=(select auth.uid()));
create policy room_read on public.rooms for select to authenticated using(owner_id=(select auth.uid()) or exists(select 1 from public.room_players rp where rp.room_id=rooms.id and rp.user_id=(select auth.uid())));
create policy team_read on public.teams for select to authenticated using(exists(select 1 from public.rooms r where r.id=teams.room_id));
create function arena_private.initialize_player() returns trigger language plpgsql security definer set search_path='' as $$ begin
 insert into public.profiles(id,nickname) values(new.id,'Arena_'||replace(new.id::text,'-',''));
 insert into public.wallets(user_id) values(new.id);
 insert into public.player_characters(user_id,character_id) select new.id,id from public.characters where price=0 and enabled and min_level=1;
 insert into public.player_loadouts(user_id,character_id) values(new.id,'titan');
 return new;
end $$;
revoke all on function arena_private.initialize_player() from public,anon,authenticated;
create trigger arena_new_user after insert on auth.users for each row execute function arena_private.initialize_player();
create function public.arena_award(p_result_id uuid,p_user_id uuid,p_game_id text,p_score integer,p_won boolean,p_match_id uuid default null) returns jsonb language plpgsql security invoker set search_path='' as $$
declare c integer; x integer; inserted uuid; w public.wallets%rowtype;
begin
 if p_result_id is null or p_won is null or p_score is null or p_score<0 or p_score>1000000 then raise exception 'INVALID_RESULT'; end if;
 if not exists(select 1 from public.games where id=p_game_id and enabled) then raise exception 'INVALID_GAME'; end if;
 if p_match_id is not null and not exists(select 1 from public.matches m join public.room_players rp on rp.room_id=m.room_id where m.id=p_match_id and m.game_id=p_game_id and rp.user_id=p_user_id and m.status='finished') then raise exception 'INVALID_MATCH';end if;
 c:=case when p_won then 30 else 10 end; x:=case when p_won then 50 else 20 end;
 insert into public.game_results(id,user_id,game_id,match_id,score,won,coins,xp) values(p_result_id,p_user_id,p_game_id,p_match_id,p_score,p_won,c,x) on conflict do nothing returning id into inserted;
 if inserted is null then return jsonb_build_object('awarded',false); end if;
 update public.wallets set coins=coins+c,xp=xp+x where user_id=p_user_id returning * into w;
 if not found then raise exception 'NO_WALLET';end if;
 insert into public.wallet_transactions(user_id,coin_delta,xp_delta,reason,result_id) values(p_user_id,c,x,'reward',inserted);
 if p_won then insert into public.player_achievements(user_id,achievement_id) values(p_user_id,'first-win') on conflict do nothing;end if;
 if (select count(*) from public.game_results where user_id=p_user_id and won)>=10 then insert into public.player_achievements(user_id,achievement_id) values(p_user_id,'ten-wins') on conflict do nothing;end if;
 if w.level>=10 then insert into public.player_achievements(user_id,achievement_id) values(p_user_id,'level-10') on conflict do nothing;end if;
 return jsonb_build_object('awarded',true,'coins',w.coins,'xp',w.xp,'level',w.level);
end $$;
create function public.arena_buy(p_user_id uuid,p_kind text,p_item_id text) returns jsonb language plpgsql security invoker set search_path='' as $$
declare cost integer; required_level integer; w public.wallets%rowtype;
begin
 select * into w from public.wallets where user_id=p_user_id for update;
 if not found then raise exception 'NO_WALLET';end if;
 if p_kind='cosmetic' then
 select price,min_level into cost,required_level from public.cosmetic_items where id=p_item_id and enabled;
 if exists(select 1 from public.player_inventory where user_id=p_user_id and item_id=p_item_id) then raise exception 'ALREADY_OWNED';end if;
 elsif p_kind='character' then
 select price,min_level into cost,required_level from public.characters where id=p_item_id and enabled;
 if exists(select 1 from public.player_characters where user_id=p_user_id and character_id=p_item_id) then raise exception 'ALREADY_OWNED';end if;
 else raise exception 'INVALID_KIND';end if;
 if cost is null then raise exception 'INVALID_ITEM';end if;
 if w.coins<cost or w.level<required_level then raise exception 'INSUFFICIENT';end if;
 if p_kind='cosmetic' then insert into public.player_inventory(user_id,item_id) values(p_user_id,p_item_id); insert into public.wallet_transactions(user_id,coin_delta,reason,item_id) values(p_user_id,-cost,'cosmetic',p_item_id);
 else insert into public.player_characters(user_id,character_id) values(p_user_id,p_item_id); insert into public.wallet_transactions(user_id,coin_delta,reason,character_id) values(p_user_id,-cost,'character',p_item_id);end if;
 update public.wallets set coins=coins-cost where user_id=p_user_id returning * into w;
 return jsonb_build_object('coins',w.coins,'item',p_item_id);
end $$;
revoke all on function public.arena_award(uuid,uuid,text,integer,boolean,uuid), public.arena_buy(uuid,text,text) from public,anon,authenticated;
grant execute on function public.arena_award(uuid,uuid,text,integer,boolean,uuid),public.arena_buy(uuid,text,text) to service_role;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('arena-assets','arena-assets',false,10485760,array['image/webp','image/png','image/jpeg','audio/mpeg','audio/ogg','model/gltf-binary']);
create policy arena_assets_read on storage.objects for select to authenticated using(bucket_id='arena-assets');
alter publication supabase_realtime add table public.rooms,public.room_players,public.teams;
