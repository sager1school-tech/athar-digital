create function public.submit_athar_idea(idea text, stage text, receipt uuid)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  body text := btrim(idea, E' \n\r\t');
begin
  if not exists (select 1 from public.athar_settings where id = 1 and intake_open) then
    raise exception 'Intake closed';
  end if;
  if body is null or char_length(body) not between 10 and 4000 or
     receipt is null or stage is null or stage not in ('الابتدائية','الروضة') then
    raise exception 'Invalid submission';
  end if;
  insert into public.athar_requests(id, owner_id, title, description, stage)
    values (receipt, null, left(body, 150), body, submit_athar_idea.stage)
    on conflict (id) do nothing;
  if not exists (select 1 from public.athar_requests r where r.id=receipt
      and r.owner_id is null and r.description=body and r.stage=submit_athar_idea.stage) then
    raise exception 'Unable to save';
  end if;
  return receipt;
end;
$$;
revoke all on function public.submit_athar_idea(text,text,uuid) from public;
grant execute on function public.submit_athar_idea(text,text,uuid) to anon,authenticated;
