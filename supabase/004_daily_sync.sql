-- Daily sync (api/cron.js): F3 profile facts the Wrapped needs, and cleanup of deleted events.
create table app.pax (
  user_id int primary key,
  n25 int not null default 0,          -- posts in 2025 across Legacy, Frisco, Blacklands
  created date,                        -- F3 profile created
  start text,                          -- profile start_date_override
  brought_by int,
  home int,                            -- profile homeRegionId
  profile_at timestamptz               -- when the profile was fetched (null = not yet)
);

create or replace function public.pax_upsert(p_secret text, p_rows jsonb)
returns int language plpgsql security definer set search_path = app, extensions as $$
declare n int;
begin
  perform app.ok(p_secret);
  insert into app.pax(user_id, n25, created, start, brought_by, home, profile_at)
    select (x->>'user_id')::int, coalesce((x->>'n25')::int, 0), nullif(x->>'created', '')::date, nullif(x->>'start', ''),
           (x->>'brought_by')::int, (x->>'home')::int, (x->>'profile_at')::timestamptz
    from jsonb_array_elements(p_rows) x
  on conflict (user_id) do update set
    n25 = case when p_rows->0 ? 'n25' then excluded.n25 else app.pax.n25 end,
    created = coalesce(excluded.created, app.pax.created), start = coalesce(excluded.start, app.pax.start),
    brought_by = coalesce(excluded.brought_by, app.pax.brought_by), home = coalesce(excluded.home, app.pax.home),
    profile_at = coalesce(excluded.profile_at, app.pax.profile_at);
  get diagnostics n = row_count;
  return n;
end $$;

create or replace function public.pax_dump(p_secret text)
returns jsonb language plpgsql security definer set search_path = app, extensions as $$
begin
  perform app.ok(p_secret);
  return (select coalesce(jsonb_agg(to_jsonb(p)), '[]') from app.pax p);
end $$;

-- events that were deleted in F3 Nation (attendance cascades)
create or replace function public.raw_delete(p_secret text, p_ids bigint[])
returns int language plpgsql security definer set search_path = app, extensions as $$
declare n int;
begin
  perform app.ok(p_secret);
  delete from app.instances where id = any(p_ids);
  get diagnostics n = row_count;
  return n;
end $$;

revoke all on function public.pax_upsert, public.pax_dump, public.raw_delete from public, authenticated;
grant execute on function public.pax_upsert, public.pax_dump, public.raw_delete to anon;
