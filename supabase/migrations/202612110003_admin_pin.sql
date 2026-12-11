create schema athar_private;
revoke all on schema athar_private from public, anon, authenticated;
create table athar_private.admin_access (
  singleton boolean primary key default true check(singleton),
  setup_hash bytea, setup_until timestamptz, pin_hash text,
  failures integer not null default 0, blocked_until timestamptz
);
insert into athar_private.admin_access(singleton) values(true);
create table athar_private.sessions (token_hash bytea primary key, expires_at timestamptz not null);
revoke all on all tables in schema athar_private from public, anon, authenticated;

create function public.athar_pin_login(pin text, setup_key text default null)
returns text language plpgsql security definer set search_path='' as $$
declare
  a athar_private.admin_access%rowtype;
  session_key text;
begin
  if pin is null or pin !~ '^[0-9]{8,16}$' then return null; end if;
  select * into strict a from athar_private.admin_access where singleton for update;
  if setup_key is not null then
    if a.pin_hash is not null or a.setup_until is null or a.setup_until <= now()
       or a.setup_hash is distinct from extensions.digest(setup_key,'sha256') then return null; end if;
    update athar_private.admin_access set pin_hash=extensions.crypt(pin,extensions.gen_salt('bf',12)),
      setup_hash=null,setup_until=null where singleton;
  else
    if a.pin_hash is null or a.blocked_until > now() then return null; end if;
    if extensions.crypt(pin,a.pin_hash) <> a.pin_hash then
      update athar_private.admin_access set failures=(failures+1)%5,
        blocked_until=case when failures>=4 then now()+interval '15 minutes' end where singleton;
      return null;
    end if;
  end if;
  update athar_private.admin_access set failures=0,blocked_until=null where singleton;
  delete from athar_private.sessions where expires_at<=now();
  session_key:=encode(extensions.gen_random_bytes(32),'hex');
  insert into athar_private.sessions values(extensions.digest(session_key,'sha256'),now()+interval '30 minutes');
  return session_key;
end $$;

create function public.athar_pin_requests(session_key text)
returns table(id uuid,title text,description text,stage text,status text)
language plpgsql security definer set search_path='' as $$
begin
  if not exists(select 1 from athar_private.sessions s where s.token_hash=extensions.digest(session_key,'sha256') and s.expires_at>now()) then raise insufficient_privilege; end if;
  return query select r.id,r.title,r.description,r.stage,r.status from public.athar_requests r order by r.created_at desc;
end $$;

create function public.athar_pin_status(session_key text, request_id uuid, new_status text)
returns boolean language plpgsql security definer set search_path='' as $$
begin
  if not exists(select 1 from athar_private.sessions s where s.token_hash=extensions.digest(session_key,'sha256') and s.expires_at>now()) then raise insufficient_privilege; end if;
  update public.athar_requests set status=new_status where id=request_id;
  return found;
end $$;

create function public.athar_pin_logout(session_key text) returns void language sql security definer set search_path='' as $$
  delete from athar_private.sessions where token_hash=extensions.digest(session_key,'sha256');
$$;

revoke all on function public.athar_pin_login(text,text),public.athar_pin_requests(text),public.athar_pin_status(text,uuid,text),public.athar_pin_logout(text) from public;
grant execute on function public.athar_pin_login(text,text),public.athar_pin_requests(text),public.athar_pin_status(text,uuid,text),public.athar_pin_logout(text) to anon;
