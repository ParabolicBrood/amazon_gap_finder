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

-- Indexes for workspaces & audit logs
create index idx_workspace_memberships_user on public.workspace_memberships(user_id);
create index idx_workspace_memberships_ws on public.workspace_memberships(workspace_id);
create index idx_workspace_comments_ws_target on public.workspace_comments(workspace_id, target_id);
create index idx_audit_events_ws on public.audit_events(workspace_id, timestamp desc);

-- RLS for workspaces & related tables
alter table public.workspaces enable row level security;
alter table public.workspace_memberships enable row level security;
alter table public.workspace_comments enable row level security;
alter table public.audit_events enable row level security;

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

create policy "Members can view and post comments in their workspaces" on public.workspace_comments
  for all using (
    exists (
      select 1 from public.workspace_memberships
      where workspace_id = workspace_comments.workspace_id and user_id = auth.uid()
    )
  );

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
