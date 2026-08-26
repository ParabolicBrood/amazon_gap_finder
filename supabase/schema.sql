-- Enable UUID extension
create extension if not exists "uuid-ossp";

-- 1. Profiles Table (Linked to Supabase Auth)
create table public.profiles (
  id uuid references auth.users on delete cascade primary key,
  email text not null,
  subscription_status text default 'free', -- 'free', 'pro', 'enterprise'
  stripe_customer_id text,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 2. Scan Credits Table (Enforces daily tier limits)
create table public.scan_credits (
  user_id uuid references public.profiles(id) on delete cascade primary key,
  daily_limit int default 15,
  scans_used_today int default 0,
  last_reset_date date default current_date,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 3. Saved Keywords (Blue Ocean Opportunities & 1688 Sourcing)
create table public.saved_keywords (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references public.profiles(id) on delete cascade not null,
  keyword text not null,
  marketplace text default 'US',
  search_volume int default 0,
  relevancy_gap_percentage decimal(5,2) default 0.00,
  a9_vulnerability_score decimal(5,2) default 0.00,
  s1688_sourcing_cost decimal(10,2) default 0.00,
  estimated_margin decimal(5,2) default 0.00,
  competitor_avg_reviews int default 0,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- RLS (Row Level Security) Policies
alter table public.profiles enable row level security;
alter table public.scan_credits enable row level security;
alter table public.saved_keywords enable row level security;

create policy "Users can view own profile" on public.profiles for select using (auth.uid() = id);
create policy "Users can update own profile" on public.profiles for update using (auth.uid() = id);

create policy "Users can view own credits" on public.scan_credits for select using (auth.uid() = user_id);
create policy "Users can update own credits" on public.scan_credits for update using (auth.uid() = user_id);

create policy "Users can CRUD own saved keywords" on public.saved_keywords for all using (auth.uid() = user_id);

-- 4. Atomic Credit Consumption Function with Row Locking
create or replace function public.consume_scan_credit(p_user_id uuid)
returns boolean
language plpgsql
security definer
as $$
declare
  v_credits record;
  v_today date := current_date;
begin
  -- Lock row for update to prevent race conditions across concurrent tabs/requests
  select user_id, daily_limit, scans_used_today, last_reset_date
  into v_credits
  from public.scan_credits
  where user_id = p_user_id
  for update;

  if not found then
    return false;
  end if;

  -- Check if last reset date is before today -> reset daily count
  if v_credits.last_reset_date < v_today then
    update public.scan_credits
    set scans_used_today = 0,
        last_reset_date = v_today,
        updated_at = now()
    where user_id = p_user_id;
    
    v_credits.scans_used_today := 0;
  end if;

  -- Check if user has exceeded daily limit
  if v_credits.scans_used_today >= v_credits.daily_limit then
    return false;
  end if;

  -- Increment scan count atomically
  update public.scan_credits
  set scans_used_today = scans_used_today + 1,
      updated_at = now()
  where user_id = p_user_id;

  return true;
end;
$$;

-- Auto-create profile and credits on user signup trigger
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, email)
  values (new.id, new.email);
  
  insert into public.scan_credits (user_id, daily_limit, scans_used_today)
  values (new.id, 15, 0);
  
  return new;
end;
$$ language plpgsql security definer;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();
