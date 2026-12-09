create table public.profiles(id uuid primary key references auth.users on delete cascade, name text not null default 'Guest Explorer' check(length(name) between 1 and 22), window_at timestamptz not null default now(), requests int not null default 0, updated_at timestamptz not null default now());
create table public.rooms(id uuid primary key default gen_random_uuid(),code text not null unique check(code ~ '^[A-Z0-9]{6}$'),owner uuid not null references profiles, status text not null default 'WAITING' check(status in ('WAITING','COUNTDOWN','PLAYING','COMPLETED')),updated_at timestamptz not null default now());
create table public.room_members(room_id uuid references rooms on delete cascade,user_id uuid references profiles,ready boolean not null default false,joined_at timestamptz not null default now(),primary key(room_id,user_id),unique(user_id));
create table public.matches(id uuid primary key default gen_random_uuid(),room_id uuid not null references rooms on delete cascade,seed int not null,starts_at timestamptz not null,ends_at timestamptz not null,status text not null default 'playing' check(status in ('playing','won','lost')),finished_at timestamptz);
create index on matches(room_id,starts_at desc);
create table public.match_players(match_id uuid references matches on delete cascade,user_id uuid references profiles,hp int not null default 100 check(hp between 0 and 100),hit_at timestamptz,medkit boolean not null default true,rescues int not null default 0,primary key(match_id,user_id));
create table public.match_objectives(match_id uuid primary key references matches on delete cascade,clue boolean not null default false,opened boolean not null default false);
create table public.match_items(match_id uuid references matches on delete cascade,item text check(item in ('0','1','2','treasure')),collector uuid not null references profiles,primary key(match_id,item));
create table public.host_leases(match_id uuid primary key references matches on delete cascade,host uuid not null references profiles,epoch int not null default 1,expires_at timestamptz not null);
create table public.match_results(match_id uuid primary key references matches on delete cascade,won boolean not null,seconds int not null);
create table public.player_progress(user_id uuid primary key references profiles,wins int not null default 0,losses int not null default 0,xp int not null default 0,best_seconds int,level2_eligible boolean not null default false);
create table public.reward_transactions(match_id uuid references matches on delete cascade,user_id uuid references profiles,xp int not null,primary key(match_id,user_id));
do $$ declare t text;begin foreach t in array array['profiles','rooms','room_members','matches','match_players','match_objectives','match_items','host_leases','match_results','player_progress','reward_transactions'] loop execute format('alter table public.%I enable row level security',t);execute format('revoke all on public.%I from anon,authenticated',t);end loop;end $$;

-- Clients can only write through the validated RPC. The user token supplies identity.
create function public.boo_command(op text, args jsonb default '{}') returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare u uuid:=auth.uid(); r rooms; m matches; lease host_leases; o match_objectives; a text:=args->>'action'; v text:=args->>'value'; target uuid; output jsonb; count_items int; user_hp int; won boolean; elapsed int; rid uuid; mid uuid;
begin
 if u is null then raise exception 'Authentication required';end if;
 insert into profiles(id) values(u) on conflict do nothing;
 update profiles set requests=case when window_at<now()-interval '10 seconds' then 1 else requests+1 end,window_at=case when window_at<now()-interval '10 seconds' then now() else window_at end where id=u returning requests into count_items;
 if count_items>60 then raise exception 'Too many requests';end if;
 if op='profile_set' then update profiles set name=trim(args->>'name'),updated_at=now() where id=u;end if;
 if op in ('profile','profile_set') then return (select jsonb_build_object('id',id,'name',name) from profiles where id=u);end if;
 if op='progress' then return coalesce((select to_jsonb(p) from player_progress p where user_id=u),'{"wins":0,"losses":0,"xp":0}');end if;
 if op='create' then
 select room_id into rid from room_members where user_id=u;
 if rid is null then insert into rooms(code,owner) values(upper(substr(replace(gen_random_uuid()::text,'-',''),1,6)),u) returning id into rid;
 insert into room_members(room_id,user_id) values(rid,u);end if;
 elsif op='join' then select id into rid from rooms where code=upper(args->>'code');
 elsif args ? 'matchId' then select room_id,id into rid,mid from matches where id=(args->>'matchId')::uuid;
 else rid:=(args->>'roomId')::uuid;end if;
 select * into r from rooms where id=rid for update;
 if not found then raise exception 'Room unavailable';end if;
 if op='join' and not exists(select from room_members where room_id=r.id and user_id=u) then
 if r.status<>'WAITING' or (select count(*) from room_members where room_id=r.id)>=4 then raise exception 'Room is full or already playing';end if;
 insert into room_members(room_id,user_id) values(r.id,u);end if;
 if not exists(select from room_members where room_id=r.id and user_id=u) then raise exception 'Membership required';end if;
 if op='ready' and r.status='WAITING' then update room_members set ready=(args->>'ready')::boolean where room_id=r.id and user_id=u;end if;
 if op='leave' then
 delete from room_members where room_id=r.id and user_id=u;
 update match_players set hp=0 where user_id=u and match_id in(select id from matches where room_id=r.id and status='playing');
 if not exists(select from room_members where room_id=r.id) then update rooms set status='COMPLETED',updated_at=now() where id=r.id;elsif u=r.owner then update rooms set owner=(select user_id from room_members where room_id=r.id order by joined_at limit 1),updated_at=now() where id=r.id;end if;
 return '{"left":true}';end if;
 if op='reset' then if r.owner<>u or r.status<>'COMPLETED' then raise exception 'Only the owner can replay a finished expedition';end if;update rooms set status='WAITING',updated_at=now() where id=r.id;update room_members set ready=false where room_id=r.id;end if;
 if op='start' then
 if r.owner<>u or r.status<>'WAITING' or (select count(*) from room_members where room_id=r.id)<2 or exists(select from room_members where room_id=r.id and not ready) then raise exception 'The owner needs two to four ready explorers';end if;
 insert into matches(room_id,seed,starts_at,ends_at) values(r.id,floor(random()*10000000)::int,now()+interval '3 seconds',now()+interval '483 seconds') returning * into m;
 insert into match_players(match_id,user_id) select m.id,user_id from room_members where room_id=r.id;
 insert into match_objectives(match_id) values(m.id);insert into host_leases values(m.id,u,1,now()+interval '10 seconds');
 update rooms set status='COUNTDOWN',updated_at=now() where id=r.id;
 end if;
 if mid is null then select * into m from matches where room_id=r.id order by starts_at desc limit 1;else select * into m from matches where id=mid for update;end if;
 if m.id is not null and m.status='playing' and now()>=m.starts_at then update rooms set status='PLAYING',updated_at=now() where id=r.id and status='COUNTDOWN';end if;
 if mid is null then return (select to_jsonb(rr)||jsonb_build_object('matchId',case when rr.status='WAITING' then null else m.id end,'members',(select jsonb_agg(jsonb_build_object('id',p.id,'name',p.name,'ready',rm.ready) order by rm.joined_at) from room_members rm join profiles p on p.id=rm.user_id where rm.room_id=r.id)) from rooms rr where rr.id=r.id);end if;
 select hp into user_hp from match_players where match_id=m.id and user_id=u;
 if not found then raise exception 'Not in this expedition';end if;
 select * into lease from host_leases where match_id=m.id;
 select * into o from match_objectives where match_id=m.id;
 if m.status='playing' and now()>=m.starts_at then
 if now()>=m.ends_at or not exists(select from match_players where match_id=m.id and hp>0) then m.status:='lost';
 elsif op in ('heartbeat','claim') then
 if lease.expires_at<=now() or lease.host=u then update host_leases set epoch=epoch+case when expires_at<=now() then 1 else 0 end,host=u,expires_at=now()+interval '9 seconds' where match_id=m.id returning * into lease;end if;
 elsif op='interact' and a='damage' then
 if lease.host<>u or lease.expires_at<=now() or lease.epoch is distinct from (args->>'epoch')::int then raise exception 'Expired host lease';end if;
 target:=v::uuid;update match_players set hp=greatest(0,hp-25),hit_at=now() where match_id=m.id and user_id=target and hp>0 and (hit_at is null or hit_at<now()-interval '4 seconds');
 elsif user_hp<=0 and op not in ('match','heartbeat','claim') then raise exception 'Explorer is downed';
 elsif op='collect' and a='key' and v in ('0','1','2') then insert into match_items values(m.id,v,u) on conflict do nothing;
 elsif op='interact' and a='clue' then update match_objectives set clue=true where match_id=m.id;
 elsif op='puzzle' then
 if not o.clue or (select count(*) from match_items where match_id=m.id and item<>'treasure')<>3 or v is distinct from (100+m.seed%900)::text then raise exception 'Incorrect combination or missing keys and clue';end if;
 update match_objectives set opened=true where match_id=m.id;
 elsif op='collect' and a='treasure' then if not o.opened then raise exception 'Chest is locked';end if;insert into match_items values(m.id,'treasure',u) on conflict do nothing;
 elsif op='interact' and a='heal' then update match_players set hp=least(100,hp+50),medkit=false where match_id=m.id and user_id=u and medkit and hp between 1 and 99;
 elsif op='revive' then update match_players set hp=50 where match_id=m.id and user_id=v::uuid and hp=0 and exists(select from room_members where room_id=r.id and user_id=v::uuid);if found then update match_players set rescues=rescues+1 where match_id=m.id and user_id=u;end if;
 elsif op='complete' then if not exists(select from match_items where match_id=m.id and item='treasure') then raise exception 'Recover the treasure first';end if;m.status:='won';end if;
 if m.status<>'playing' then won:=m.status='won';elapsed:=least(480,greatest(0,extract(epoch from now()-m.starts_at)::int));update matches set status=m.status,finished_at=now() where id=m.id;
 update rooms set status='COMPLETED',updated_at=now() where id=r.id;insert into match_results values(m.id,won,elapsed);
 with awards as(insert into reward_transactions select m.id,mp.user_id,case when won then 100 else 0 end from match_players mp where mp.match_id=m.id on conflict do nothing returning user_id,xp)
 insert into player_progress(user_id,wins,losses,xp,best_seconds,level2_eligible) select awards.user_id,won::int,(not won)::int,awards.xp,case when won then elapsed end,won from awards on conflict(user_id) do update set wins=player_progress.wins+excluded.wins,losses=player_progress.losses+excluded.losses,xp=player_progress.xp+excluded.xp,best_seconds=least(player_progress.best_seconds,excluded.best_seconds),level2_eligible=player_progress.level2_eligible or excluded.level2_eligible;
 end if;end if;
 select * into o from match_objectives where match_id=m.id;
 select jsonb_build_object('id',m.id,'roomId',r.id,'serverTime',extract(epoch from clock_timestamp())*1000,'seed',m.seed,'end',extract(epoch from m.ends_at)*1000,'keys',coalesce(jsonb_agg(item::int) filter(where item in ('0','1','2')),'[]'),'clue',o.clue,'open',o.opened,'treasure',count(*) filter(where item='treasure')>0,'status',m.status,'host',lease.host,'epoch',lease.epoch,'expires',extract(epoch from lease.expires_at)*1000,'players',(select jsonb_object_agg(user_id,jsonb_build_object('hp',hp,'rescues',rescues,'medkit',medkit)) from match_players where match_id=m.id)) into output from match_items where match_id=m.id;
 return output;
end $$;
revoke all on function public.boo_command(text,jsonb) from public,anon;
grant execute on function public.boo_command(text,jsonb) to authenticated;

-- Each sender owns a topic. Receivers check the topic identity, never a claimed payload identity.
create function public.boo_topic(topic text,writing boolean) returns boolean language sql stable security definer set search_path=public,pg_temp as $$
 select exists(select from room_members me join room_members peer on peer.room_id=me.room_id where me.user_id=auth.uid() and topic='boo:'||me.room_id::text||':'||peer.user_id::text and (not writing or peer.user_id=me.user_id))
$$;
revoke all on function public.boo_topic(text,boolean) from public,anon;
grant execute on function public.boo_topic(text,boolean) to authenticated;
create policy boo_receive on realtime.messages for select to authenticated using(public.boo_topic(realtime.topic(),false));
create policy boo_send on realtime.messages for insert to authenticated with check(public.boo_topic(realtime.topic(),true));
