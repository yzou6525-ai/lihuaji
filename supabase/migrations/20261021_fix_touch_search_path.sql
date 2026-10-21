-- Lock trigger function namespace to prevent mutable search_path attacks.
create or replace function public.game_saves_touch()
returns trigger language plpgsql
set search_path = ''
as $body$
begin
 if tg_op='UPDATE' then
  if new.version<>old.version+1 then
   raise exception 'version_must_increment_one' using errcode='23514';
  end if;
 end if;
 new.updated_at=pg_catalog.now();
 return new;
end;
$body$;
