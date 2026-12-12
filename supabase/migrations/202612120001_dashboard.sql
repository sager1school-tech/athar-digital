alter table public.athar_requests add column request_no bigint generated always as identity unique;

create function public.athar_submit(idea text,stage text,receipt uuid)
returns text language plpgsql security definer set search_path='' as $$
begin
 perform public.submit_athar_idea(idea,stage,receipt);
 return (select 'ATH-'||lpad(r.request_no::text,greatest(4,length(r.request_no::text)), '0') from public.athar_requests r where r.id=receipt);
end $$;

create table athar_private.feedback(
 id uuid primary key, program text not null check(program='تواصل مدرستي'),
 ease int not null check(ease between 1 and 5),
 satisfaction int not null check(satisfaction between 1 and 5),
 saving int not null check(saving between 0 and 3),
 quality text not null check(quality in ('نعم','إلى حد ما','لا')),
 suggestion text check(length(suggestion)<=1000),
 previous_minutes int check(previous_minutes between 1 and 1440),
 current_minutes int check(current_minutes between 1 and 1440),
 check((previous_minutes is null)=(current_minutes is null)),
 created_at timestamptz default now()
);
revoke all on athar_private.feedback from public,anon,authenticated;
create function public.athar_rate(receipt uuid, program text, ease int, satisfaction int, saving int,
 quality text, suggestion text, previous_minutes int, current_minutes int)
returns boolean language sql security definer set search_path='' as $$
 insert into athar_private.feedback(id,program,ease,satisfaction,saving,quality,suggestion,previous_minutes,current_minutes)
 values($1,$2,$3,$4,$5,$6,$7,$8,$9) on conflict(id) do nothing;
 select true;
$$;

create function public.athar_pin_dashboard(session_key text)
returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if not exists(select 1 from athar_private.sessions where token_hash=extensions.digest(session_key,'sha256') and expires_at>now()) then raise insufficient_privilege; end if;
 return jsonb_build_object(
 'requests',coalesce((select jsonb_agg(x) from (select id,request_no,title,description,stage,status,created_at from public.athar_requests order by created_at desc)x),'[]'),
 'feedback',coalesce((select jsonb_agg(f order by created_at desc) from athar_private.feedback f),'[]'));
end $$;

create function public.athar_mail_queue()
returns table(request_id uuid,request_no bigint,stage text,status text,created_at timestamptz)
language sql security definer set search_path='' as $$
 select r.id,r.request_no,r.stage,r.status,r.created_at from public.athar_requests r
 join athar_private.notification_queue q on r.id=q.request_id
 where q.sent_at is null and q.created_at>now()-interval '24 hours' order by q.created_at limit 10;
$$;
revoke all on function public.athar_mail_queue() from public,anon,authenticated;
grant execute on function public.athar_mail_queue() to service_role;
revoke all on function public.athar_pin_dashboard(text),public.athar_submit(text,text,uuid),public.athar_rate(uuid,text,int,int,int,text,text,int,int) from public;
grant execute on function public.athar_pin_dashboard(text),public.athar_submit(text,text,uuid),public.athar_rate(uuid,text,int,int,int,text,text,int,int) to anon,authenticated;
