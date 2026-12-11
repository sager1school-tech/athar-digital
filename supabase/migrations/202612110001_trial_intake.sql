-- Trial submissions have no account, contact details or free-text inputs.
alter table public.athar_requests alter column owner_id drop not null;

create function public.submit_athar_trial(sample text, stage text, receipt uuid)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  trial_title text;
  trial_description text;
begin
  if not exists (select 1 from public.athar_settings where id = 1 and intake_open) then
    raise exception 'Intake closed';
  end if;
  if receipt is null or stage is null or stage not in ('الابتدائية','الروضة') then
    raise exception 'Invalid submission';
  end if;
  case sample
    when 'checklist' then trial_title := 'قائمة تجهيز الأنشطة'; trial_description := 'فكرة تجريبية لتنظيم خطوات تجهيز الأنشطة.';
    when 'calendar' then trial_title := 'تقويم البرامج المدرسية'; trial_description := 'فكرة تجريبية لعرض مواعيد البرامج المدرسية.';
    when 'supplies' then trial_title := 'متابعة المستلزمات'; trial_description := 'فكرة تجريبية لتتبع احتياجات المستلزمات.';
    else raise exception 'Invalid sample';
  end case;
  insert into public.athar_requests(id, owner_id, title, description, stage)
    values (receipt, null, trial_title, trial_description, submit_athar_trial.stage)
    on conflict (id) do nothing;
  if not exists (select 1 from public.athar_requests r where r.id=receipt and r.owner_id is null and r.title=trial_title and r.stage=submit_athar_trial.stage) then
    raise exception 'Unable to save';
  end if;
  return receipt;
end;
$$;
revoke all on function public.submit_athar_trial(text,text,uuid) from public;
grant execute on function public.submit_athar_trial(text,text,uuid) to anon,authenticated;
