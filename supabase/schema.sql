-- Enable UUID extension
create extension if not exists "uuid-ossp";

-- 1. Profiles Table (Linked to Supabase Auth)
create table public.profiles (
  id uuid references auth.users on delete cascade primary key,
  email text not null,
  subscription_status text default 'free', -- 'free', 'pro', 'enterprise'
  stripe_customer_id text,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 2. Scan Credits Table (Enforces daily tier limits)
create table public.scan_credits (
  user_id uuid references public.profiles(id) on delete cascade primary key,
  daily_limit int default 15,
  scans_used_today int default 0,
  last_reset_date date default current_date,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 3. Saved Opportunities / Niches Table
create table public.saved_opportunities (
  id text primary key,
  user_id uuid references public.profiles(id) on delete cascade not null,
  title text not null,
  category text not null,
  metrics_json jsonb not null default '{}'::jsonb,
  provenance_json jsonb not null default '{}'::jsonb,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 4. Niche Notes Table
create table public.niche_notes (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references public.profiles(id) on delete cascade not null,
  niche_id text not null,
  notes text not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null,
  constraint unique_user_niche_note unique (user_id, niche_id)
);

-- 5. Estimate Evidence Ledger Table
create table public.estimate_evidence (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references public.profiles(id) on delete cascade not null,
  target_id text not null,
  evidence_json jsonb not null default '{}'::jsonb,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 6. User Settings Table
create table public.user_settings (
  user_id uuid references public.profiles(id) on delete cascade primary key,
  settings_json jsonb not null default '{}'::jsonb,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Indexes for common access patterns
create index idx_saved_opportunities_user on public.saved_opportunities(user_id);
create index idx_niche_notes_user_niche on public.niche_notes(user_id, niche_id);
create index idx_estimate_evidence_user_target on public.estimate_evidence(user_id, target_id);

-- RLS (Row Level Security) Policies
alter table public.profiles enable row level security;
alter table public.scan_credits enable row level security;
alter table public.saved_opportunities enable row level security;
alter table public.niche_notes enable row level security;
alter table public.estimate_evidence enable row level security;
alter table public.user_settings enable row level security;

-- Prevent cross-user access policies
create policy "Users can view own profile" on public.profiles for select using (auth.uid() = id);
create policy "Users can update own profile" on public.profiles for update using (auth.uid() = id);

create policy "Users can view own credits" on public.scan_credits for select using (auth.uid() = user_id);
create policy "Users can update own credits" on public.scan_credits for update using (auth.uid() = user_id);

create policy "Users can CRUD own saved opportunities" on public.saved_opportunities for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Users can CRUD own niche notes" on public.niche_notes for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Users can CRUD own estimate evidence" on public.estimate_evidence for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Users can CRUD own user settings" on public.user_settings for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- 7. Workspaces Table
create table public.workspaces (
  id uuid default uuid_generate_v4() primary key,
  name text not null,
  slug text not null unique,
  owner_id uuid references public.profiles(id) on delete cascade not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 8. Workspace Memberships Table with Roles (owner, admin, editor, viewer)
create type public.workspace_role as enum ('owner', 'admin', 'editor', 'viewer');

create table public.workspace_memberships (
  id uuid default uuid_generate_v4() primary key,
  workspace_id uuid references public.workspaces(id) on delete cascade not null,
  user_id uuid references public.profiles(id) on delete cascade not null,
  role public.workspace_role not null default 'editor',
  joined_at timestamp with time zone default timezone('utc'::text, now()) not null,
  constraint unique_workspace_user unique (workspace_id, user_id)
);

-- 9. Workspace Comments Table (Supports @mentions & assignments)
create table public.workspace_comments (
  id uuid default uuid_generate_v4() primary key,
  workspace_id uuid references public.workspaces(id) on delete cascade not null,
  target_id text not null,
  target_type text not null, -- 'niche' | 'monitor' | 'validation'
  author_id uuid references public.profiles(id) on delete set null,
  author_name text not null,
  content text not null,
  mentions jsonb default '[]'::jsonb,
  assigned_to_user_id uuid references public.profiles(id) on delete set null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 10. Immutable / Append-Only Audit Log Events Table
create table public.audit_events (
  id uuid default uuid_generate_v4() primary key,
  workspace_id uuid references public.workspaces(id) on delete cascade not null,
  user_id uuid references public.profiles(id) on delete set null,
  user_email text not null,
  action text not null, -- 'SCORE_CHANGE' | 'ASSUMPTION_CHANGE' | 'IMPORT' | 'VALIDATION_STATUS_CHANGE' | 'LAUNCH_DECISION' | 'REJECT_DECISION'
  details text not null,
  previous_value jsonb,
  new_value jsonb,
  timestamp timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 11. Workspace Invitations Table with secure tokens and expiry
create table public.workspace_invitations (
  id uuid default uuid_generate_v4() primary key,
  workspace_id uuid references public.workspaces(id) on delete cascade not null,
  email text not null,
  role public.workspace_role not null default 'editor',
  token_hash text not null unique,
  invited_by uuid references public.profiles(id) on delete set null,
  expires_at timestamp with time zone not null,
  accepted boolean default false not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Indexes for workspaces & audit logs
create index idx_workspace_memberships_user on public.workspace_memberships(user_id);
create index idx_workspace_memberships_ws on public.workspace_memberships(workspace_id);
create index idx_workspace_comments_ws_target on public.workspace_comments(workspace_id, target_id);
create index idx_audit_events_ws on public.audit_events(workspace_id, timestamp desc);
create index idx_workspace_invitations_token on public.workspace_invitations(token_hash);
create index idx_workspace_invitations_email on public.workspace_invitations(email);

-- RLS for workspaces & related tables
alter table public.workspaces enable row level security;
alter table public.workspace_memberships enable row level security;
alter table public.workspace_comments enable row level security;
alter table public.audit_events enable row level security;
alter table public.workspace_invitations enable row level security;

-- Policies ensuring membership access
create policy "Users can view workspaces they belong to" on public.workspaces
  for select using (
    exists (
      select 1 from public.workspace_memberships
      where workspace_id = workspaces.id and user_id = auth.uid()
    )
  );

create policy "Owners & Admins can update workspaces" on public.workspaces
  for update using (
    exists (
      select 1 from public.workspace_memberships
      where workspace_id = workspaces.id and user_id = auth.uid() and role in ('owner', 'admin')
    )
  );

create policy "Users can view memberships in their workspaces" on public.workspace_memberships
  for select using (
    exists (
      select 1 from public.workspace_memberships wm
      where wm.workspace_id = workspace_memberships.workspace_id and wm.user_id = auth.uid()
    )
  );

-- Comment Security: View & Insert for members; Update & Delete for author or owner/admin
create policy "Members can view comments in their workspaces" on public.workspace_comments
  for select using (
    exists (
      select 1 from public.workspace_memberships
      where workspace_id = workspace_comments.workspace_id and user_id = auth.uid()
    )
  );

create policy "Members can insert comments in their workspaces" on public.workspace_comments
  for insert with check (
    exists (
      select 1 from public.workspace_memberships
      where workspace_id = workspace_comments.workspace_id and user_id = auth.uid()
    ) and auth.uid() = author_id
  );

create policy "Authors or Owners/Admins can update comments" on public.workspace_comments
  for update using (
    auth.uid() = author_id or exists (
      select 1 from public.workspace_memberships
      where workspace_id = workspace_comments.workspace_id and user_id = auth.uid() and role in ('owner', 'admin')
    )
  );

create policy "Authors or Owners/Admins can delete comments" on public.workspace_comments
  for delete using (
    auth.uid() = author_id or exists (
      select 1 from public.workspace_memberships
      where workspace_id = workspace_comments.workspace_id and user_id = auth.uid() and role in ('owner', 'admin')
    )
  );

-- Audit Events: View for members, insert for members, strict immutability (no update/delete)
create policy "Members can view audit events in their workspaces" on public.audit_events
  for select using (
    exists (
      select 1 from public.workspace_memberships
      where workspace_id = audit_events.workspace_id and user_id = auth.uid()
    )
  );

create policy "Members can insert audit events (append-only) in their workspaces" on public.audit_events
  for insert with check (
    exists (
      select 1 from public.workspace_memberships
      where workspace_id = audit_events.workspace_id and user_id = auth.uid()
    )
  );

-- Database-level trigger to make audit_events strictly immutable
create or replace function public.prevent_audit_modification()
returns trigger as $$
begin
  raise exception 'Audit events are strictly immutable and append-only.';
end;
$$ language plpgsql;

create trigger trg_prevent_audit_update
  before update on public.audit_events
  for each row execute function public.prevent_audit_modification();

create trigger trg_prevent_audit_delete
  before delete on public.audit_events
  for each row execute function public.prevent_audit_modification();

-- Workspace Invitations policies
create policy "Members can view invitations for their workspaces" on public.workspace_invitations
  for select using (
    exists (
      select 1 from public.workspace_memberships
      where workspace_id = workspace_invitations.workspace_id and user_id = auth.uid()
    )
  );

-- Secure RPC Functions for Collaboration
-- 1. Atomic Workspace Creation & Owner Membership
create or replace function public.create_workspace_secure(p_name text, p_slug text)
returns json
language plpgsql
security definer
as $$
declare
  v_user_id uuid := auth.uid();
  v_user_email text;
  v_workspace_id uuid := uuid_generate_v4();
  v_membership_id uuid := uuid_generate_v4();
  v_result json;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  select email into v_user_email from public.profiles where id = v_user_id;

  insert into public.workspaces (id, name, slug, owner_id)
  values (v_workspace_id, p_name, p_slug, v_user_id);

  insert into public.workspace_memberships (id, workspace_id, user_id, role)
  values (v_membership_id, v_workspace_id, v_user_id, 'owner');

  select row_to_json(w) into v_result from public.workspaces w where w.id = v_workspace_id;
  return v_result;
end;
$$;

-- 2. Secure Email Invitation (Without fabricating user IDs)
create or replace function public.invite_workspace_member_secure(
  p_workspace_id uuid,
  p_email text,
  p_role public.workspace_role
)
returns text
language plpgsql
security definer
as $$
declare
  v_user_id uuid := auth.uid();
  v_is_authorized boolean;
  v_token text;
  v_token_hash text;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  -- Verify caller is owner or admin
  select exists (
    select 1 from public.workspace_memberships
    where workspace_id = p_workspace_id and user_id = v_user_id and role in ('owner', 'admin')
  ) into v_is_authorized;

  if not v_is_authorized then
    raise exception 'Unauthorized to invite members';
  end if;

  v_token := encode(gen_random_bytes(32), 'hex');
  v_token_hash := encode(digest(v_token, 'sha256'), 'hex');

  insert into public.workspace_invitations (workspace_id, email, role, token_hash, invited_by, expires_at)
  values (p_workspace_id, p_email, p_role, v_token_hash, v_user_id, now() + interval '7 days');

  return v_token;
end;
$$;

-- 3. Invitation Acceptance
create or replace function public.accept_workspace_invitation(p_token text)
returns boolean
language plpgsql
security definer
as $$
declare
  v_user_id uuid := auth.uid();
  v_user_email text;
  v_invitation record;
  v_token_hash text;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  select email into v_user_email from public.profiles where id = v_user_id;
  v_token_hash := encode(digest(p_token, 'sha256'), 'hex');

  select * into v_invitation
  from public.workspace_invitations
  where token_hash = v_token_hash and accepted = false and expires_at > now();

  if not found then
    raise exception 'Invalid or expired invitation token';
  end if;

  -- Insert membership
  insert into public.workspace_memberships (workspace_id, user_id, role)
  values (v_invitation.workspace_id, v_user_id, v_invitation.role)
  on conflict (workspace_id, user_id) do update set role = excluded.role;

  -- Mark invitation accepted
  update public.workspace_invitations
  set accepted = true
  where id = v_invitation.id;

  return true;
end;
$$;

-- 4. Role Update
create or replace function public.update_member_role_secure(
  p_workspace_id uuid,
  p_target_user_id uuid,
  p_new_role public.workspace_role
)
returns boolean
language plpgsql
security definer
as $$
declare
  v_user_id uuid := auth.uid();
  v_is_owner boolean;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  select exists (
    select 1 from public.workspaces
    where id = p_workspace_id and owner_id = v_user_id
  ) into v_is_owner;

  if not v_is_owner then
    raise exception 'Only workspace owner can update member roles';
  end if;

  update public.workspace_memberships
  set role = p_new_role
  where workspace_id = p_workspace_id and user_id = p_target_user_id;

  return true;
end;
$$;

-- 5. Member Removal
create or replace function public.remove_member_secure(
  p_workspace_id uuid,
  p_target_user_id uuid
)
returns boolean
language plpgsql
security definer
as $$
declare
  v_user_id uuid := auth.uid();
  v_is_authorized boolean;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  -- Owner or admin can remove, or user can remove themselves
  select exists (
    select 1 from public.workspace_memberships
    where workspace_id = p_workspace_id and user_id = v_user_id and role in ('owner', 'admin')
  ) or v_user_id = p_target_user_id into v_is_authorized;

  if not v_is_authorized then
    raise exception 'Unauthorized to remove member';
  end if;

  delete from public.workspace_memberships
  where workspace_id = p_workspace_id and user_id = p_target_user_id;

  return true;
end;
$$;

-- 6. Ownership Transfer
create or replace function public.transfer_workspace_ownership(
  p_workspace_id uuid,
  p_new_owner_id uuid
)
returns boolean
language plpgsql
security definer
as $$
declare
  v_user_id uuid := auth.uid();
  v_is_owner boolean;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  select exists (
    select 1 from public.workspaces
    where id = p_workspace_id and owner_id = v_user_id
  ) into v_is_owner;

  if not v_is_owner then
    raise exception 'Only current owner can transfer workspace ownership';
  end if;

  -- Update workspace owner_id
  update public.workspaces
  set owner_id = p_new_owner_id, updated_at = now()
  where id = p_workspace_id;

  -- Set new owner role to owner
  update public.workspace_memberships
  set role = 'owner'
  where workspace_id = p_workspace_id and user_id = p_new_owner_id;

  -- Demote previous owner to admin
  update public.workspace_memberships
  set role = 'admin'
  where workspace_id = p_workspace_id and user_id = v_user_id;

  return true;
end;
$$;


-- 11. Atomic Credit Consumption Function with Row Locking

create or replace function public.consume_scan_credit(p_user_id uuid)
returns boolean
language plpgsql
security definer
as $$
declare
  v_credits record;
  v_today date := current_date;
begin
  select user_id, daily_limit, scans_used_today, last_reset_date
  into v_credits
  from public.scan_credits
  where user_id = p_user_id
  for update;

  if not found then
    return false;
  end if;

  if v_credits.last_reset_date < v_today then
    update public.scan_credits
    set scans_used_today = 0,
        last_reset_date = v_today,
        updated_at = now()
    where user_id = p_user_id;
    
    v_credits.scans_used_today := 0;
  end if;

  if v_credits.scans_used_today >= v_credits.daily_limit then
    return false;
  end if;

  update public.scan_credits
  set scans_used_today = scans_used_today + 1,
      updated_at = now()
  where user_id = p_user_id;

  return true;
end;
$$;

-- Auto-create profile, scan credits, and default settings on user signup trigger
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, email)
  values (new.id, new.email);
  
  insert into public.scan_credits (user_id, daily_limit, scans_used_today)
  values (new.id, 15, 0);

  insert into public.user_settings (user_id, settings_json)
  values (new.id, '{"marketplace": "US", "theme": "light"}'::jsonb);
  
  return new;
end;
$$ language plpgsql security definer;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- 12. Durable Search Volume & SERP Observations Table
create table public.search_volume_observations (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references public.profiles(id) on delete set null,
  keyword text not null,
  marketplace text not null default 'US',
  category text not null default 'Home & Kitchen',
  source_type text not null, -- 'user-import' | 'licensed-api' | 'autocomplete-signal' | 'heuristic-fallback'
  source_name text not null,
  source_timestamp bigint not null,
  is_observed boolean not null default false,
  model_inputs jsonb not null default '{}'::jsonb,
  model_version text not null,
  low_estimate numeric not null,
  likely_estimate numeric not null,
  high_estimate numeric not null,
  confidence_score numeric not null,
  confidence_tier text not null,
  raw_observation_json jsonb default '{}'::jsonb,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 13. Durable Calibration Outcomes Table
create table public.calibration_outcomes (
  id uuid default uuid_generate_v4() primary key,
  observation_id text,
  keyword text not null,
  marketplace text not null default 'US',
  category text not null default 'Home & Kitchen',
  predicted_low numeric not null,
  predicted_likely numeric not null,
  predicted_high numeric not null,
  actual_observed_volume numeric not null,
  error_amount numeric not null,
  error_percent numeric not null,
  covered boolean not null,
  calibration_multiplier numeric not null,
  recorded_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 14. Durable Category/Marketplace Calibration Registry Table
create table public.category_marketplace_calibrations (
  id uuid default uuid_generate_v4() primary key,
  category text not null,
  marketplace text not null,
  multiplier numeric not null default 1.0,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null,
  constraint unique_cat_market_calibration unique (category, marketplace)
);

create index idx_sv_obs_kw_mkt on public.search_volume_observations(keyword, marketplace);
create index idx_calib_outcomes_mkt_cat on public.calibration_outcomes(marketplace, category);

alter table public.search_volume_observations enable row level security;
alter table public.calibration_outcomes enable row level security;
alter table public.category_marketplace_calibrations enable row level security;

create policy "Public view search volume observations" on public.search_volume_observations for select using (true);
create policy "Authenticated insert search volume observations" on public.search_volume_observations for insert with check (true);

create policy "Public view calibration outcomes" on public.calibration_outcomes for select using (true);
create policy "Authenticated insert calibration outcomes" on public.calibration_outcomes for insert with check (true);

create policy "Public view calibrations" on public.category_marketplace_calibrations for select using (true);
create policy "Authenticated upsert calibrations" on public.category_marketplace_calibrations for all using (true) with check (true);

-- 15. Durable Product Monitors Table
create table public.monitors (
  id text primary key,
  user_id uuid references public.profiles(id) on delete set null,
  workspace_id text not null default 'default-workspace',
  name text not null,
  target_type text not null, -- 'keyword' | 'asin' | 'niche'
  target_value text not null,
  marketplace text not null default 'US',
  data_source text not null default 'Keepa API',
  refresh_schedule text not null default 'daily',
  thresholds jsonb not null default '{}'::jsonb,
  enabled boolean not null default true,
  last_checked_timestamp bigint default 0,
  last_state jsonb default '{}'::jsonb,
  is_demo boolean not null default false,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 16. Durable Monitor Alert Events Table
create table public.monitor_alerts (
  id text primary key,
  monitor_id text references public.monitors(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete set null,
  workspace_id text not null default 'default-workspace',
  monitor_name text not null,
  target_value text not null,
  alert_type text not null,
  severity text not null default 'warning', -- 'info' | 'warning' | 'critical'
  title text not null,
  message text not null,
  evidence_source text not null,
  confidence_percent numeric not null default 90,
  data_freshness_timestamp bigint not null,
  previous_value numeric,
  current_value numeric,
  status text not null default 'active', -- 'active' | 'resolved' | 'dismissed'
  deduplication_key text,
  is_demo boolean not null default false,
  webhook_dispatched boolean not null default false,
  email_sent boolean not null default false,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 17. Durable Webhook Endpoints Table
create table public.webhook_endpoints (
  id text primary key,
  user_id uuid references public.profiles(id) on delete set null,
  workspace_id text not null default 'default-workspace',
  name text not null,
  url text not null,
  platform text not null default 'custom', -- 'zapier' | 'slack' | 'discord' | 'custom' | 'email'
  secret_token text,
  enabled boolean not null default true,
  events jsonb not null default '{}'::jsonb,
  min_viability_threshold numeric default 70,
  min_gap_threshold numeric default 70,
  min_volume_threshold numeric default 1000,
  is_demo boolean not null default false,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 18. Durable Webhook Deliveries & Log Table
create table public.webhook_deliveries (
  id text primary key,
  endpoint_id text references public.webhook_endpoints(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete set null,
  workspace_id text not null default 'default-workspace',
  event_type text not null,
  idempotency_key text not null,
  status_code integer not null,
  request_payload jsonb default '{}'::jsonb,
  response_body text,
  execution_time_ms integer default 0,
  attempts integer not null default 1,
  is_demo boolean not null default false,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 19. Durable Retry Queue Table
create table public.retry_queue (
  id text primary key,
  user_id uuid references public.profiles(id) on delete set null,
  workspace_id text not null default 'default-workspace',
  item_type text not null default 'webhook', -- 'webhook' | 'email'
  endpoint_id text,
  payload jsonb not null default '{}'::jsonb,
  attempts integer not null default 1,
  max_attempts integer not null default 5,
  next_retry_timestamp bigint not null,
  backoff_factor_seconds integer not null default 60,
  last_error text,
  status text not null default 'pending', -- 'pending' | 'processing' | 'failed' | 'completed'
  is_demo boolean not null default false,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

create index idx_monitors_ws on public.monitors(workspace_id);
create index idx_alerts_ws_mon on public.monitor_alerts(workspace_id, monitor_id);
create index idx_alerts_dedup on public.monitor_alerts(deduplication_key);
create index idx_webhooks_ws on public.webhook_endpoints(workspace_id);
create index idx_deliveries_idem on public.webhook_deliveries(idempotency_key);
create index idx_retry_queue_status_time on public.retry_queue(status, next_retry_timestamp);

alter table public.monitors enable row level security;
alter table public.monitor_alerts enable row level security;
alter table public.webhook_endpoints enable row level security;
alter table public.webhook_deliveries enable row level security;
alter table public.retry_queue enable row level security;

create policy "Workspace monitors select" on public.monitors for select using (true);
create policy "Workspace monitors insert" on public.monitors for insert with check (true);
create policy "Workspace monitors update" on public.monitors for update using (true);
create policy "Workspace monitors delete" on public.monitors for delete using (true);

create policy "Workspace alerts select" on public.monitor_alerts for select using (true);
create policy "Workspace alerts insert" on public.monitor_alerts for insert with check (true);
create policy "Workspace alerts update" on public.monitor_alerts for update using (true);

create policy "Workspace webhooks select" on public.webhook_endpoints for select using (true);
create policy "Workspace webhooks insert" on public.webhook_endpoints for insert with check (true);
create policy "Workspace webhooks update" on public.webhook_endpoints for update using (true);
create policy "Workspace webhooks delete" on public.webhook_endpoints for delete using (true);

create policy "Workspace deliveries select" on public.webhook_deliveries for select using (true);
create policy "Workspace deliveries insert" on public.webhook_deliveries for insert with check (true);

create policy "Workspace retry queue select" on public.retry_queue for select using (true);
create policy "Workspace retry queue all" on public.retry_queue for all using (true) with check (true);

