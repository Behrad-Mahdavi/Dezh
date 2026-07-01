-- Supabase database schema for Fitness & Nutrition Platform

-- 1. Profiles Table (Extends auth.users)
create table if not exists public.profiles (
  id uuid references auth.users on delete cascade primary key,
  full_name text,
  role text default 'member' check (role in ('member', 'coach')),
  is_shared_with_coach boolean default false,
  created_at timestamptz default now()
);

-- Enable RLS on Profiles
alter table public.profiles enable row level security;

-- Policies for Profiles
create policy "Anyone can read profiles" on public.profiles
  for select using (auth.uid() is not null);

create policy "Users can update their own profile" on public.profiles
  for update using (auth.uid() = id);

-- Trigger to automatically create a profile when a new user signs up
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, full_name, role, is_shared_with_coach)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
    coalesce(new.raw_user_meta_data->>'role', 'member'),
    false
  );
  return new;
end;
$$ language plpgsql security definer;

create or replace trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();


-- 2. Exercises Table (Shared Movement Library)
create table if not exists public.exercises (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  muscle_group text, -- سینه، پشت، پا، شونه، ...
  equipment text,
  video_url text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz default now()
);

-- Enable RLS on Exercises
alter table public.exercises enable row level security;

-- Policies for Exercises (Shared)
create policy "Anyone can read exercises" on public.exercises
  for select using (auth.uid() is not null);

create policy "Anyone can insert exercises" on public.exercises
  for insert with check (auth.uid() is not null);

create policy "Users can update their own exercises" on public.exercises
  for update using (auth.uid() = created_by);


-- 3. Workout Programs Table
create table if not exists public.workout_programs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete cascade not null,
  title text not null,
  start_date date not null default current_date,
  end_date date,
  is_deload boolean default false,
  notes text,
  created_at timestamptz default now()
);

-- Enable RLS on Workout Programs
alter table public.workout_programs enable row level security;

-- Policies for Workout Programs
-- Users can manage their own programs; coaches can manage all programs.
create policy "Users can read their own programs" on public.workout_programs
  for select using (auth.uid() = user_id or exists (
    select 1 from public.profiles where id = auth.uid() and role = 'coach'
  ));

create policy "Users and coaches can insert programs" on public.workout_programs
  for insert with check (auth.uid() = user_id or exists (
    select 1 from public.profiles where id = auth.uid() and role = 'coach'
  ));

create policy "Users and coaches can update programs" on public.workout_programs
  for update using (auth.uid() = user_id or exists (
    select 1 from public.profiles where id = auth.uid() and role = 'coach'
  ));

create policy "Users and coaches can delete programs" on public.workout_programs
  for delete using (auth.uid() = user_id or exists (
    select 1 from public.profiles where id = auth.uid() and role = 'coach'
  ));


-- 4. Program Days Table
create table if not exists public.program_days (
  id uuid primary key default gen_random_uuid(),
  program_id uuid references public.workout_programs(id) on delete cascade not null,
  day_label text not null, -- 'روز پا', 'A روز'
  day_order int not null
);

-- Enable RLS on Program Days
alter table public.program_days enable row level security;

-- Policies for Program Days (inherited from workout_programs ownership or coach role)
create policy "View program days" on public.program_days
  for select using (
    exists (
      select 1 from public.workout_programs wp
      where wp.id = program_days.program_id and (wp.user_id = auth.uid() or exists (
        select 1 from public.profiles where id = auth.uid() and role = 'coach'
      ))
    )
  );

create policy "Manage program days" on public.program_days
  for all using (
    exists (
      select 1 from public.workout_programs wp
      where wp.id = program_days.program_id and (wp.user_id = auth.uid() or exists (
        select 1 from public.profiles where id = auth.uid() and role = 'coach'
      ))
    )
  );


-- 5. Program Exercises Table (Target setup for a day)
create table if not exists public.program_exercises (
  id uuid primary key default gen_random_uuid(),
  program_day_id uuid references public.program_days(id) on delete cascade not null,
  exercise_id uuid references public.exercises(id) on delete cascade not null,
  target_sets int not null,
  target_reps text not null, -- '8-12' or '5'
  target_rpe numeric,
  exercise_order int not null,
  notes text
);

-- Enable RLS on Program Exercises
alter table public.program_exercises enable row level security;

-- Policies for Program Exercises
create policy "View program exercises" on public.program_exercises
  for select using (
    exists (
      select 1 from public.program_days pd
      join public.workout_programs wp on pd.program_id = wp.id
      where pd.id = program_exercises.program_day_id and (wp.user_id = auth.uid() or exists (
        select 1 from public.profiles where id = auth.uid() and role = 'coach'
      ))
    )
  );

create policy "Manage program exercises" on public.program_exercises
  for all using (
    exists (
      select 1 from public.program_days pd
      join public.workout_programs wp on pd.program_id = wp.id
      where pd.id = program_exercises.program_day_id and (wp.user_id = auth.uid() or exists (
        select 1 from public.profiles where id = auth.uid() and role = 'coach'
      ))
    )
  );


-- 6. Workout Logs Table
create table if not exists public.workout_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete cascade not null default auth.uid(),
  program_day_id uuid references public.program_days(id) on delete set null,
  log_date date not null default current_date,
  duration_minutes int,
  overall_notes text,
  created_at timestamptz default now()
);

-- Enable RLS on Workout Logs
alter table public.workout_logs enable row level security;

-- Helper check function for coach permission to view logs
-- A coach can view logs of another user if that user has set `is_shared_with_coach` to true.
create policy "Users can view logs" on public.workout_logs
  for select using (
    auth.uid() = user_id or (
      exists (select 1 from public.profiles where id = auth.uid() and role = 'coach') and
      exists (select 1 from public.profiles where id = workout_logs.user_id and is_shared_with_coach = true)
    )
  );

create policy "Users can manage their own logs" on public.workout_logs
  for all using (auth.uid() = user_id);


-- 7. Workout Log Sets Table
create table if not exists public.workout_log_sets (
  id uuid primary key default gen_random_uuid(),
  workout_log_id uuid references public.workout_logs(id) on delete cascade not null,
  exercise_id uuid references public.exercises(id) on delete cascade not null,
  set_number int not null,
  weight numeric not null,
  reps int not null,
  rpe numeric,
  is_warmup boolean default false,
  notes text
);

-- Enable RLS on Workout Log Sets
alter table public.workout_log_sets enable row level security;

create policy "Users and authorized coaches can view sets" on public.workout_log_sets
  for select using (
    exists (
      select 1 from public.workout_logs wl
      where wl.id = workout_log_sets.workout_log_id and (
        wl.user_id = auth.uid() or (
          exists (select 1 from public.profiles where id = auth.uid() and role = 'coach') and
          exists (select 1 from public.profiles where id = wl.user_id and is_shared_with_coach = true)
        )
      )
    )
  );

create policy "Users can manage their own sets" on public.workout_log_sets
  for all using (
    exists (
      select 1 from public.workout_logs wl
      where wl.id = workout_log_sets.workout_log_id and wl.user_id = auth.uid()
    )
  );


-- 8. Body Measurements Table
create table if not exists public.body_measurements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete cascade not null default auth.uid(),
  measured_at date not null default current_date,
  weight_kg numeric,
  waist_cm numeric,
  chest_cm numeric,
  arm_cm numeric,
  thigh_cm numeric,
  body_fat_percent numeric
);

-- Enable RLS on Body Measurements
alter table public.body_measurements enable row level security;

create policy "View body measurements" on public.body_measurements
  for select using (
    auth.uid() = user_id or (
      exists (select 1 from public.profiles where id = auth.uid() and role = 'coach') and
      exists (select 1 from public.profiles where id = body_measurements.user_id and is_shared_with_coach = true)
    )
  );

create policy "Manage own measurements" on public.body_measurements
  for all using (auth.uid() = user_id);


-- 9. Progress Photos Table
create table if not exists public.progress_photos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete cascade not null default auth.uid(),
  taken_at date not null default current_date,
  storage_path text not null, -- Supabase Storage URL
  angle text check (angle in ('front', 'side', 'back'))
);

-- Enable RLS on Progress Photos
alter table public.progress_photos enable row level security;

create policy "View progress photos" on public.progress_photos
  for select using (
    auth.uid() = user_id or (
      exists (select 1 from public.profiles where id = auth.uid() and role = 'coach') and
      exists (select 1 from public.profiles where id = progress_photos.user_id and is_shared_with_coach = true)
    )
  );

create policy "Manage own progress photos" on public.progress_photos
  for all using (auth.uid() = user_id);


-- 10. Nutrition Plans Table
create table if not exists public.nutrition_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete cascade not null default auth.uid(),
  title text not null,
  target_calories int not null,
  target_protein_g int not null,
  target_carbs_g int not null,
  target_fat_g int not null,
  start_date date not null default current_date,
  end_date date
);

-- Enable RLS on Nutrition Plans
alter table public.nutrition_plans enable row level security;

create policy "View nutrition plans" on public.nutrition_plans
  for select using (
    auth.uid() = user_id or exists (
      select 1 from public.profiles where id = auth.uid() and role = 'coach'
    )
  );

create policy "Manage nutrition plans" on public.nutrition_plans
  for all using (
    auth.uid() = user_id or exists (
      select 1 from public.profiles where id = auth.uid() and role = 'coach'
    )
  );


-- 11. Nutrition Logs Table
create table if not exists public.nutrition_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete cascade not null default auth.uid(),
  log_date date not null default current_date,
  followed_plan boolean,
  is_cheat_day boolean default false,
  actual_calories int,
  actual_protein_g int,
  actual_carbs_g int,
  actual_fat_g int,
  water_liters numeric,
  sleep_hours numeric,
  notes text
);

-- Enable RLS on Nutrition Logs
alter table public.nutrition_logs enable row level security;

create policy "View nutrition logs" on public.nutrition_logs
  for select using (
    auth.uid() = user_id or (
      exists (select 1 from public.profiles where id = auth.uid() and role = 'coach') and
      exists (select 1 from public.profiles where id = nutrition_logs.user_id and is_shared_with_coach = true)
    )
  );

create policy "Manage own nutrition logs" on public.nutrition_logs
  for all using (auth.uid() = user_id);


-- 12. Supplement Logs Table
create table if not exists public.supplement_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete cascade not null default auth.uid(),
  log_date date not null default current_date,
  supplement_name text not null,
  taken boolean default false
);

-- Enable RLS on Supplement Logs
alter table public.supplement_logs enable row level security;

create policy "View supplement logs" on public.supplement_logs
  for select using (
    auth.uid() = user_id or (
      exists (select 1 from public.profiles where id = auth.uid() and role = 'coach') and
      exists (select 1 from public.profiles where id = supplement_logs.user_id and is_shared_with_coach = true)
    )
  );

create policy "Manage own supplement logs" on public.supplement_logs
  for all using (auth.uid() = user_id);
