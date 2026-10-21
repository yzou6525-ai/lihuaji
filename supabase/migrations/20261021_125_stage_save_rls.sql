-- Run in a *separate preview Supabase project*, never in the production DB.
-- Supabase Auth manages passwords, email confirmation, refresh sessions.
-- PostgreSQL Row Level Security keeps each user's save private and writable
-- only by the matching authenticated principal (JWT sub / auth.uid()).
begin;
create table if not exists public.game_saves (
 user_id uuid primary key references auth.users(id) on delete cascade,
 version integer not null default 1 check (version between 1 and 2147483647),
 data jsonb not null default '{"park":{},"memory":{},"store":{}}'::jsonb
  check(jsonb_typeof(data)='object' and octet_length(data::text)<=1048576),
 updated_at timestamptz not null default now()
);
create or replace function public.game_saves_touch()
returns trigger language plpgsql as $$
begin
 if tg_op='UPDATE' then
  if new.version<>old.version+1 then raise exception 'version_must_increment_one' using errcode='23514'; end if;
 end if;
 new.updated_at=now();
 return new;
end;
$$;
drop trigger if exists trg_game_saves_touch on public.game_saves;
create trigger trg_game_saves_touch before insert or update on public.game_saves
 for each row execute function public.game_saves_touch();
alter table public.game_saves enable row level security;
alter table public.game_saves force row level security;
drop policy if exists "owner select" on public.game_saves;
drop policy if exists "owner insert" on public.game_saves;
drop policy if exists "owner update" on public.game_saves;
drop policy if exists "owner delete" on public.game_saves;
create policy "owner select" on public.game_saves for select to authenticated
 using ((select auth.uid())=user_id);
create policy "owner insert" on public.game_saves for insert to authenticated
 with check ((select auth.uid())=user_id);
create policy "owner update" on public.game_saves for update to authenticated
 using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);
create policy "owner delete" on public.game_saves for delete to authenticated
 using ((select auth.uid())=user_id);
revoke all on public.game_saves from anon;
grant select,insert,update,delete on public.game_saves to authenticated;
commit;
-- Deploy only if backend setup is authorized. Never share service_role keys with browsers.
