-- ============================================================
-- FORKPROOF x CANONSYNC — MASTER SCHEMA V2
-- ============================================================

-- 1. PROFILES TABLE (Extend Supabase Auth)
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  created_at timestamptz not null default now()
);

-- Trigger: Naya user aane par automatically profile banaye
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, split_part(new.email, '@', 1));
  return new;
end;
$$ language plpgsql security definer;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();


-- 2. PROJECTS (Universes) TABLE
-- Har generation ek project (universe) ke andar hogi
create table public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  description text,
  created_at timestamptz not null default now()
);

-- Trigger: Naya user aane par automatically ek "Default Universe" banaye (Taaki MVP fast rahe)
create or replace function public.create_default_project()
returns trigger as $$
begin
  insert into public.projects (user_id, name, description)
  values (new.id, 'Default Universe', 'Your first AI universe.');
  return new;
end;
$$ language plpgsql security definer;

create trigger on_auth_user_created_project
  after insert on auth.users
  for each row execute procedure public.create_default_project();


-- 3. CANONS TABLE (The Source of Truth rules)
create table public.canons (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  text_rules text not null, -- E.g., "Must wear red jacket, cyberpunk aesthetic"
  created_at timestamptz not null default now()
);


-- 4. CANON REFERENCES TABLE (B2 Locked Images)
create table public.canon_references (
  id uuid primary key default gen_random_uuid(),
  canon_id uuid not null references public.canons(id) on delete cascade,
  b2_locked_key text not null, -- URL/Path of the image locked in B2
  created_at timestamptz not null default now()
);


-- 5. COMMITS TABLE (The Engine & Lineage Tracker)
create table public.commits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  parent_commit_id uuid references public.commits(id) on delete set null,
  canon_id uuid references public.canons(id) on delete set null, -- Optional: Kis canon se test hua
  
  modality text not null check (modality in ('image', 'video')),
  prompt text not null,
  final_prompt text,          -- AI-rewritten prompt for Canon compliance
  note text,
  provider text not null,
  model text not null,
  
  b2_asset_key text not null, -- Temp/Draft file path
  b2_release_key text,        -- Locked/Approved file path
  manifest_hash text,         -- Genblaze verification hash
  
  -- CanonSync QA Data
  qa_score integer check (qa_score >= 0 and qa_score <= 100),
  qa_reason text,             -- Vision AI's critique
  retry_count integer default 0, -- Kitni baar auto-retry hua
  
  -- Status flow: draft -> (qa checks) -> rejected/passed -> user approves -> approved
  status text not null default 'draft' check (status in ('draft', 'rejected', 'passed_qa', 'approved')),
  
  approved_at timestamptz,
  object_lock_until timestamptz,
  created_at timestamptz not null default now()
);


-- ============================================================
-- INDEXES (For Blazing Fast Queries)
-- ============================================================
create index idx_commits_user_project on public.commits(user_id, project_id);
create index idx_commits_status on public.commits(status);
create index idx_commits_parent on public.commits(parent_commit_id);
create index idx_projects_user on public.projects(user_id);


-- ============================================================
-- ROW LEVEL SECURITY (RLS) - Extreme Security
-- ============================================================
alter table public.profiles enable row level security;
alter table public.projects enable row level security;
alter table public.canons enable row level security;
alter table public.canon_references enable row level security;
alter table public.commits enable row level security;

-- PROFILES
create policy "Users can view own profile" on public.profiles for select using (auth.uid() = id);
create policy "Users can update own profile" on public.profiles for update using (auth.uid() = id);

-- PROJECTS
create policy "Users manage own projects" on public.projects for all using (auth.uid() = user_id);

-- CANONS & REFERENCES
create policy "Users manage own canons" on public.canons 
  for all using (project_id in (select id from public.projects where user_id = auth.uid()));
create policy "Users manage own canon refs" on public.canon_references 
  for all using (canon_id in (select id from public.canons where project_id in (select id from public.projects where user_id = auth.uid())));

-- COMMITS (Core Logic)
-- 1. Owner can do everything with their commits
create policy "Users manage own commits" on public.commits for all using (auth.uid() = user_id);

-- 2. PUBLIC VERIFICATION: Anyone can view ONLY if status is 'approved'
create policy "Public can view verified approved commits" on public.commits 
  for select using (status = 'approved');