create or replace function public.athar_pin_login(pin text, setup_key text default null)
returns text language plpgsql security definer set search_path='' as $$
declare
  a athar_private.admin_access%rowtype;
  session_key text;
begin
  if pin is null or pin !~ '^[0-9]{4}$' then return null; end if;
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

