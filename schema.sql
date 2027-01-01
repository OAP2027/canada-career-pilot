-- Run in Supabase SQL Editor after reviewing. This schema enables private, authenticated workspace records.
create table if not exists public.candidate_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  full_name text not null default 'Onkar Pathak',
  target_roles text[] not null default array['Finance Director','Senior Director Finance','VP Finance','Head of Finance','Finance Transformation Director'],
  minimum_salary_cad integer not null default 120000,
  target_country text not null default 'Canada',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(user_id)
);
create table if not exists public.job_applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  job_title text not null,
  employer text not null,
  location text,
  job_url text,
  salary_cad integer,
  status text not null default 'To review' check (status in ('To review','Preparing','Submitted','Interview','Rejected','Withdrawn','Offer')),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.candidate_profiles enable row level security;
alter table public.job_applications enable row level security;
create policy "Users manage own candidate profile" on public.candidate_profiles for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Users manage own applications" on public.job_applications for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
