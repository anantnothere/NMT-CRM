-- Email-free member registration.
-- Creates a confirmed auth user directly, so sign-up works regardless of the
-- project's "Confirm email" / SMTP settings. The new profile is still created by
-- handle_new_user() as role=member, approval_status=pending: an admin must approve it.
create or replace function public.register_member(p_email text, p_password text, p_full_name text, p_client_key text default '')
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text := lower(trim(coalesce(p_email, '')));
  v_name  text := trim(coalesce(p_full_name, ''));
  v_id    uuid := gen_random_uuid();
begin
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or length(v_email) > 254 then
    return 'invalid_email';
  end if;
  if length(v_name) < 2 or length(v_name) > 100 then
    return 'invalid_name';
  end if;
  if length(coalesce(p_password, '')) < 8 or length(p_password) > 72
     or p_password !~ '[A-Za-z]' or p_password !~ '[0-9]' then
    return 'weak_password';
  end if;

  -- Abuse limits: global cap, plus per-client cap when the server passes one.
  if not public.consume_rate_limit('register:global', 60, 3600) then
    return 'rate_limited';
  end if;
  if coalesce(p_client_key, '') <> '' and not public.consume_rate_limit('register:client:' || left(p_client_key, 100), 5, 3600) then
    return 'rate_limited';
  end if;

  if exists (select 1 from auth.users where lower(email) = v_email) then
    return 'exists';
  end if;

  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change_token_new, email_change,
    email_change_token_current, phone_change, phone_change_token, reauthentication_token
  ) values (
    '00000000-0000-0000-0000-000000000000', v_id, 'authenticated', 'authenticated', v_email,
    extensions.crypt(p_password, extensions.gen_salt('bf', 10)), now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    jsonb_build_object('full_name', v_name, 'email_verified', true),
    now(), now(), '', '', '', '', '', '', '', ''
  );

  insert into auth.identities (id, provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  values (
    gen_random_uuid(), v_id::text, v_id,
    jsonb_build_object('sub', v_id::text, 'email', v_email, 'email_verified', true, 'phone_verified', false),
    'email', now(), now(), now()
  );

  return 'ok';
exception when unique_violation then
  return 'exists';
end;
$$;

revoke execute on function public.register_member(text, text, text, text) from public, authenticated;
grant execute on function public.register_member(text, text, text, text) to anon, authenticated, service_role;
