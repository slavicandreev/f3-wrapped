-- F3 Wrapped schema. Tables live in the private `app` schema (not exposed by the Data API).
-- The website calls the public RPC functions below with the publishable key plus a server-only
-- app secret; every function checks that secret against a stored SHA-256 hash.
create extension if not exists pg_trgm with schema extensions;
create extension if not exists pgcrypto with schema extensions;

create schema if not exists app;
revoke all on schema app from public, anon, authenticated;

create table app.config (key text primary key, value text not null);
insert into app.config values ('secret_sha256', 'a41045b4e3fd519dcd8d7417198046606815bbf4e92311721c54cdb48bf0249e');

create table app.instances (
  id bigint primary key, region_id int not null, ao_id int, ao_name text, date date not null,
  title text, pax_count int, fng_count int, event_types text[], backblast text, photos text[],
  fetched_at timestamptz not null default now()
);
create index on app.instances (date);
create table app.attendance (
  instance_id bigint references app.instances on delete cascade,
  user_id int not null, f3_name text, type text,
  primary key (instance_id, user_id)
);
create table app.wrapped (
  user_id int primary key, f3_name text not null, year int not null default 2026,
  data jsonb not null, computed_at timestamptz not null default now()
);
create index wrapped_name_trgm on app.wrapped using gin (f3_name extensions.gin_trgm_ops);
create table app.shares (
  token text primary key, user_id int not null references app.wrapped on delete cascade,
  created_at timestamptz not null default now(), expires_at timestamptz not null default '2027-02-01',
  revoked_at timestamptz, views int not null default 0
);
create unique index one_live_share on app.shares (user_id) where revoked_at is null;
create table app.rate_hits (key text not null, at timestamptz not null default now());
create index on app.rate_hits (key, at);
create table app.sync_runs (
  id bigserial primary key, started_at timestamptz not null default now(), finished_at timestamptz,
  status text, stats jsonb, error text
);

create or replace function app.ok(p_secret text) returns void language plpgsql stable
set search_path = app, extensions as $$
begin
  if p_secret is null or encode(extensions.digest(p_secret, 'sha256'), 'hex')
     <> (select value from app.config where key = 'secret_sha256') then
    raise exception 'forbidden' using errcode = '42501';
  end if;
end $$;

-- rate limit: true if allowed
create or replace function public.rate_hit(p_secret text, p_key text, p_window int, p_max int)
returns boolean language plpgsql security definer set search_path = app, extensions as $$
declare n int;
begin
  perform app.ok(p_secret);
  delete from app.rate_hits where at < now() - interval '1 day';
  select count(*) into n from app.rate_hits where key = p_key and at > now() - make_interval(secs => p_window);
  if n >= p_max then return false; end if;
  insert into app.rate_hits(key) values (p_key);
  return true;
end $$;

create or replace function public.wrapped_search(p_secret text, p_q text)
returns table(user_id int, f3_name text) language plpgsql security definer set search_path = app, extensions as $$
begin
  perform app.ok(p_secret);
  if length(coalesce(trim(p_q), '')) < 2 then return; end if;
  return query
    select w.user_id, w.f3_name from app.wrapped w
    where w.f3_name ilike '%' || trim(p_q) || '%' or extensions.similarity(w.f3_name, p_q) > 0.3
    order by (w.f3_name ilike trim(p_q) || '%') desc, extensions.similarity(w.f3_name, p_q) desc, w.f3_name
    limit 8;
end $$;

create or replace function public.wrapped_get(p_secret text, p_user_id int)
returns jsonb language plpgsql security definer set search_path = app, extensions as $$
declare r jsonb;
begin
  perform app.ok(p_secret);
  select w.data || jsonb_build_object('userId', w.user_id,
           'shareToken', (select s.token from app.shares s where s.user_id = w.user_id and s.revoked_at is null and s.expires_at > now()))
    into r from app.wrapped w where w.user_id = p_user_id;
  return r;
end $$;

create or replace function public.wrapped_upsert(p_secret text, p_rows jsonb)
returns int language plpgsql security definer set search_path = app, extensions as $$
declare n int;
begin
  perform app.ok(p_secret);
  insert into app.wrapped(user_id, f3_name, data, computed_at)
    select (x->>'user_id')::int, x->>'f3_name', x->'data', now() from jsonb_array_elements(p_rows) x
  on conflict (user_id) do update set f3_name = excluded.f3_name, data = excluded.data, computed_at = now();
  get diagnostics n = row_count;
  return n;
end $$;

create or replace function public.raw_upsert(p_secret text, p_instances jsonb, p_attendance jsonb)
returns int language plpgsql security definer set search_path = app, extensions as $$
begin
  perform app.ok(p_secret);
  insert into app.instances(id, region_id, ao_id, ao_name, date, title, pax_count, fng_count, event_types, backblast, photos, fetched_at)
    select (x->>'id')::bigint, (x->>'region_id')::int, (x->>'ao_id')::int, x->>'ao_name', (x->>'date')::date, x->>'title',
           (x->>'pax_count')::int, (x->>'fng_count')::int,
           array(select jsonb_array_elements_text(coalesce(x->'event_types','[]'))),
           x->>'backblast', array(select jsonb_array_elements_text(coalesce(x->'photos','[]'))), now()
    from jsonb_array_elements(p_instances) x
  on conflict (id) do update set region_id = excluded.region_id, ao_id = excluded.ao_id, ao_name = excluded.ao_name,
    date = excluded.date, title = excluded.title, pax_count = excluded.pax_count, fng_count = excluded.fng_count,
    event_types = excluded.event_types, backblast = excluded.backblast, photos = excluded.photos, fetched_at = now();
  delete from app.attendance where instance_id in (select (x->>'id')::bigint from jsonb_array_elements(p_instances) x);
  insert into app.attendance(instance_id, user_id, f3_name, type)
    select (x->>'instance_id')::bigint, (x->>'user_id')::int, x->>'f3_name', x->>'type' from jsonb_array_elements(p_attendance) x
  on conflict do nothing;
  return jsonb_array_length(p_instances);
end $$;

-- ids + fetch time of stored instances (cron decides what to refetch)
create or replace function public.raw_index(p_secret text, p_year int)
returns table(id bigint, date date, fetched_at timestamptz) language plpgsql security definer set search_path = app, extensions as $$
begin
  perform app.ok(p_secret);
  return query select i.id, i.date, i.fetched_at from app.instances i where extract(year from i.date) = p_year;
end $$;

create or replace function public.raw_dump(p_secret text, p_year int)
returns jsonb language plpgsql security definer set search_path = app, extensions as $$
begin
  perform app.ok(p_secret);
  return jsonb_build_object(
    'instances', (select coalesce(jsonb_agg(to_jsonb(i)), '[]') from app.instances i where extract(year from i.date) = p_year),
    'attendance', (select coalesce(jsonb_agg(to_jsonb(a)), '[]') from app.attendance a join app.instances i on i.id = a.instance_id
                   where extract(year from i.date) = p_year));
end $$;

create or replace function public.share_create(p_secret text, p_user_id int)
returns text language plpgsql security definer set search_path = app, extensions as $$
declare t text;
begin
  perform app.ok(p_secret);
  select token into t from app.shares where user_id = p_user_id and revoked_at is null and expires_at > now();
  if t is not null then return t; end if;
  update app.shares set revoked_at = now() where user_id = p_user_id and revoked_at is null;
  t := rtrim(translate(encode(extensions.gen_random_bytes(16), 'base64'), '+/', '-_'), '=');
  insert into app.shares(token, user_id) values (t, p_user_id);
  return t;
end $$;

create or replace function public.share_revoke(p_secret text, p_user_id int)
returns void language plpgsql security definer set search_path = app, extensions as $$
begin
  perform app.ok(p_secret);
  update app.shares set revoked_at = now() where user_id = p_user_id and revoked_at is null;
end $$;

create or replace function public.share_get(p_secret text, p_token text)
returns jsonb language plpgsql security definer set search_path = app, extensions as $$
declare r jsonb;
begin
  perform app.ok(p_secret);
  update app.shares s set views = views + 1 where s.token = p_token and s.revoked_at is null and s.expires_at > now();
  select w.data || jsonb_build_object('userId', w.user_id, 'shareToken', s.token) into r
    from app.shares s join app.wrapped w on w.user_id = s.user_id
    where s.token = p_token and s.revoked_at is null and s.expires_at > now();
  return r;
end $$;

create or replace function public.sync_log(p_secret text, p_status text, p_stats jsonb, p_error text)
returns void language plpgsql security definer set search_path = app, extensions as $$
begin
  perform app.ok(p_secret);
  insert into app.sync_runs(finished_at, status, stats, error) values (now(), p_status, p_stats, p_error);
end $$;

revoke all on all functions in schema public from public;
grant execute on function public.rate_hit, public.wrapped_search, public.wrapped_get, public.wrapped_upsert,
  public.raw_upsert, public.raw_index, public.raw_dump, public.share_create, public.share_revoke,
  public.share_get, public.sync_log to anon;
