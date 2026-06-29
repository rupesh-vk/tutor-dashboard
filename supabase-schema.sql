-- ============================================================
-- TUTOR DASHBOARD — Supabase Schema
-- Run this entire file in: Supabase > SQL Editor > New query
-- ============================================================

-- Students
create table if not exists students (
  id uuid primary key default gen_random_uuid(),
  first_name text not null,
  last_name text not null,
  subject text,
  level text,
  goals text,
  rate text,
  contact text,
  color_index integer default 0,
  created_at timestamptz default now()
);

-- Sessions
create table if not exists sessions (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references students(id) on delete cascade,
  date date not null,
  duration text,
  notes text,
  topics text,
  homework text,
  mood text,
  created_at timestamptz default now()
);

-- Assignments
create table if not exists assignments (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references students(id) on delete cascade,
  title text not null,
  due_date date,
  priority text default 'medium',
  notes text,
  done boolean default false,
  created_at timestamptz default now()
);

-- Plans (one per student, upserted)
create table if not exists plans (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references students(id) on delete cascade unique,
  session_date date,
  duration text,
  topics text,
  materials text,
  reminders text,
  updated_at timestamptz default now()
);

-- ============================================================
-- Row Level Security: disable for private personal tool
-- (no user auth needed since this is your private dashboard)
-- ============================================================
alter table students disable row level security;
alter table sessions disable row level security;
alter table assignments disable row level security;
alter table plans disable row level security;

-- ============================================================
-- Optional: seed 6 demo students (remove if you want a clean start)
-- ============================================================
-- insert into students (first_name, last_name, subject, level, color_index) values
--   ('Emma', 'Thompson', 'Maths', 'Year 11 GCSE', 0),
--   ('Liam', 'Chen', 'Physics', 'A-Level', 1),
--   ('Priya', 'Patel', 'Chemistry', 'Year 10', 2),
--   ('James', 'O''Brien', 'English', 'Year 9', 3),
--   ('Sofia', 'Martinez', 'Biology', 'GCSE', 4),
--   ('Noah', 'Williams', 'Maths', 'Primary Year 6', 5);
