-- Harden per Codex review: prevent app-role cascade-deletion of immutable
-- packet_versions, and pin the demo purge to an allow-listed org id.
revoke delete on gmbvault.packets from gmbvault_app;

create or replace function gmbvault_private.purge_demo_data(p_request_id text, p_actor uuid)
returns void language plpgsql security definer set search_path = '' as $fn$
declare
  v_org uuid;
  v_count integer;
  v_first integer;
  v_last integer;
  c_demo_org constant uuid := '22222222-2222-4222-8222-222222222222';
begin
  select active_org_id into v_org from gmbvault.seed_state where dataset = 'demo-v1';
  if v_org is null then
    v_org := c_demo_org;
  end if;

  if v_org <> c_demo_org then
    raise exception 'purge target % is not the allow-listed demo org', v_org;
  end if;

  perform 1 from gmbvault.orgs where id = v_org and is_demo = true;
  if not found then
    raise exception 'refusing to purge non-demo org %', v_org;
  end if;

  perform pg_advisory_xact_lock(hashtext('gmbvault-demo-purge'));
  perform set_config('gmbvault.purge_mode', 'demo-reset', true);

  select count(*), min(s.sequence), max(s.sequence)
    into v_count, v_first, v_last
    from gmbvault.snapshots s
    join gmbvault.profiles p on p.id = s.profile_id
   where p.org_id = v_org;

  insert into gmbvault.snapshot_purge_events(org_id_copy, reason, request_id, actor_user_id, snapshot_count, first_sequence, last_sequence)
    values (v_org, 'demo-reset', p_request_id, p_actor, coalesce(v_count, 0), v_first, v_last)
    on conflict (request_id) do nothing;

  delete from gmbvault.diff_runs dr
    using gmbvault.snapshots s
    join gmbvault.profiles p on p.id = s.profile_id
   where dr.to_snapshot_id = s.id and p.org_id = v_org;

  delete from gmbvault.packets where org_id = v_org;
  delete from gmbvault.alerts where org_id = v_org;
  delete from gmbvault.incidents where org_id = v_org;
  delete from gmbvault.email_outbox where org_id = v_org;
  delete from gmbvault.api_keys where org_id = v_org;
  delete from gmbvault.org_invites where org_id = v_org;
  delete from gmbvault.snapshot_runs where org_id = v_org;
  delete from gmbvault.profiles where org_id = v_org;

  update gmbvault.seed_state
     set last_reset_at = now(), reset_generation = reset_generation + 1
   where dataset = 'demo-v1';
end;
$fn$;
