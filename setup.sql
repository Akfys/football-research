-- Run once in Supabase > SQL Editor
create table public.frdb(space text, id text, u bigint not null, data jsonb not null, at timestamptz not null default now(), primary key(space,id));
alter table public.frdb enable row level security;  -- no policies: the table is closed to the public
revoke all on public.frdb from anon, authenticated;
create function public.frdb_sync(code text, changes jsonb, since timestamptz) returns jsonb
language plpgsql security definer set search_path = public as $$
declare s text;
begin
  if code is null or length(code) < 16 then raise exception 'Secret code must be at least 16 characters'; end if;
  s := encode(sha256(convert_to(code,'utf8')),'hex');
  insert into frdb(space,id,u,data) select s, x->>'id', (x->>'u')::bigint, x from jsonb_array_elements(changes) x
  on conflict(space,id) do update set u = excluded.u, data = excluded.data, at = now() where excluded.u >= frdb.u;
  return jsonb_build_object('now', now(), 'records', coalesce((select jsonb_agg(data) from frdb
    where space = s and since is not null and at > since - interval '1 minute'), '[]'::jsonb));
end $$;
grant execute on function public.frdb_sync(text,jsonb,timestamptz) to anon;
