-- Private "magic" links emailed to each PAX. Only a SHA-256 of the token is stored.
create table app.logins (
  token_hash text primary key, user_id int not null references app.wrapped on delete cascade,
  created_at timestamptz not null default now(), expires_at timestamptz not null default '2027-02-01',
  last_used_at timestamptz, uses int not null default 0
);
create index on app.logins (user_id);

-- Returns a new token for a PAX that has a Wrapped, or null.
create or replace function public.login_create(p_secret text, p_user_id int)
returns text language plpgsql security definer set search_path = app, extensions as $$
declare t text;
begin
  perform app.ok(p_secret);
  if not exists (select 1 from app.wrapped where user_id = p_user_id) then return null; end if;
  t := rtrim(translate(encode(extensions.gen_random_bytes(24), 'base64'), '+/', '-_'), '=');
  insert into app.logins(token_hash, user_id) values (encode(extensions.digest(t, 'sha256'), 'hex'), p_user_id);
  return t;
end $$;

-- Returns the PAX's user_id for a live token, or null.
create or replace function public.login_use(p_secret text, p_token text)
returns int language plpgsql security definer set search_path = app, extensions as $$
declare u int;
begin
  perform app.ok(p_secret);
  update app.logins set last_used_at = now(), uses = uses + 1
    where token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex') and expires_at > now()
    returning user_id into u;
  return u;
end $$;

revoke all on function public.login_create, public.login_use from public, authenticated;
grant execute on function public.login_create, public.login_use to anon;
