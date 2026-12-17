-- 202612170001_core_academic_schema.sql
-- Hardened normalized PostgreSQL schema for Sagevanta / StudyNest (Core Entities 1-13)
-- Requires PostgreSQL 15+ (uses UNIQUE NULLS NOT DISTINCT for Supabase/PostgREST upserts).
-- Safe, additive migration: zero destructive drops; strict ownership and verification checks.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Shared updated_at trigger helper with hardened search_path
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- Normalize empty-string ('') foreign key fields to NULL before FK checks
CREATE OR REPLACE FUNCTION public.normalize_empty_fk_strings()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF TG_TABLE_NAME IN ('courses', 'profiles', 'subjects') THEN
    NEW.university_id := NULLIF(trim(COALESCE(NEW.university_id, '')), '');
  END IF;
  IF TG_TABLE_NAME IN ('profiles', 'subjects') THEN
    NEW.course_id := NULLIF(trim(COALESCE(NEW.course_id, '')), '');
  END IF;
  RETURN NEW;
END;
$$;

-- 1. Universities (Public reference catalog)
CREATE TABLE IF NOT EXISTS public.universities (
  id text PRIMARY KEY,
  name text NOT NULL UNIQUE,
  short_name text NOT NULL,
  location text,
  state text,
  institution_type text,
  default_regulation text,
  has_verified_curriculum boolean NOT NULL DEFAULT false,
  has_sample_template boolean NOT NULL DEFAULT false,
  syllabus_note text,
  description text,
  aliases text[] NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 2. Courses (Academic programs: university + degree + branch + regulation)
CREATE TABLE IF NOT EXISTS public.courses (
  id text PRIMARY KEY,
  university_id text REFERENCES public.universities(id) ON DELETE SET NULL,
  degree_code text NOT NULL DEFAULT 'B.Tech',
  branch_id text NOT NULL,
  branch_name text NOT NULL,
  regulation text,
  total_semesters smallint NOT NULL DEFAULT 8 CHECK (total_semesters BETWEEN 1 AND 12),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 3. Semesters (Term definitions per course)
CREATE TABLE IF NOT EXISTS public.semesters (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id text NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  semester_number smallint NOT NULL CHECK (semester_number BETWEEN 1 AND 12),
  label text NOT NULL,
  academic_year text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (course_id, semester_number)
);

-- 4. Profiles (1:1 with auth.users; never exposes secrets)
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL DEFAULT 'Engineering Student',
  email text,
  avatar_data_url text,
  university_id text REFERENCES public.universities(id) ON DELETE SET NULL,
  college_name text NOT NULL DEFAULT 'Engineering Institute of Technology',
  course_id text REFERENCES public.courses(id) ON DELETE SET NULL,
  degree text NOT NULL DEFAULT 'B.Tech',
  branch_id text NOT NULL DEFAULT 'cse',
  branch_name text NOT NULL DEFAULT 'Computer Science and Engineering',
  active_semester_number smallint NOT NULL DEFAULT 1 CHECK (active_semester_number BETWEEN 1 AND 12),
  semester_label text NOT NULL DEFAULT 'Semester 1',
  academic_year text NOT NULL DEFAULT 'First Year',
  admission_batch text NOT NULL DEFAULT '2024 - 2028',
  curriculum_regulation text NOT NULL DEFAULT 'AICTE 2024 Model Curriculum',
  onboarding_completed boolean NOT NULL DEFAULT false,
  weekly_hours_target numeric(4,1) NOT NULL DEFAULT 20.0 CHECK (weekly_hours_target >= 0 AND weekly_hours_target <= 168),
  daily_target_hours numeric(4,1) NOT NULL DEFAULT 3.5 CHECK (daily_target_hours >= 0 AND daily_target_hours <= 24),
  primary_focus text DEFAULT 'Python Academy & Linear Algebra',
  target_grade text DEFAULT 'Excellence (Grade A / 9.0+ GPA)',
  personal_motto text DEFAULT 'Consistent daily problem solving builds mastery.',
  ai_settings jsonb NOT NULL DEFAULT '{"defaultSubjectId":"math101","defaultMode":"intermediate"}'::jsonb,
  ai_active_chat_client_id text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 5. Subjects (Shared catalog when owner_id IS NULL; student private/custom/imported when owner_id IS NOT NULL)
CREATE TABLE IF NOT EXISTS public.subjects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  legacy_key text NOT NULL,
  owner_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE,
  university_id text REFERENCES public.universities(id) ON DELETE SET NULL,
  course_id text REFERENCES public.courses(id) ON DELETE SET NULL,
  semester_id uuid REFERENCES public.semesters(id) ON DELETE SET NULL,
  semester_number smallint NOT NULL DEFAULT 1 CHECK (semester_number BETWEEN 1 AND 12),
  branch_id text NOT NULL DEFAULT 'all',
  code text NOT NULL,
  title text NOT NULL,
  short_name text,
  department text,
  category text NOT NULL DEFAULT 'Core Engineering',
  credits numeric(3,1) NOT NULL DEFAULT 4 CHECK (credits >= 0 AND credits <= 20),
  color text,
  badge_text text,
  weekly_hours text,
  description text,
  source_type text NOT NULL DEFAULT 'custom'
    CHECK (source_type IN ('verified', 'sample_template', 'imported', 'custom')),
  is_verified boolean NOT NULL DEFAULT false,
  verification_ref text,
  verified_by text,
  official_syllabus_ref text,
  authoritative_source text,
  is_sample boolean NOT NULL DEFAULT false,
  template_name text,
  imported_from text,
  import_date date,
  learning_objectives jsonb NOT NULL DEFAULT '[]'::jsonb,
  recommended_resources jsonb NOT NULL DEFAULT '[]'::jsonb,
  important_questions jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_verified_evidence CHECK (
    NOT is_verified OR (
      source_type = 'verified'
      AND (
        NULLIF(trim(COALESCE(verification_ref, '')), '') IS NOT NULL
        OR NULLIF(trim(COALESCE(verified_by, '')), '') IS NOT NULL
        OR NULLIF(trim(COALESCE(official_syllabus_ref, '')), '') IS NOT NULL
        OR NULLIF(trim(COALESCE(authoritative_source, '')), '') IS NOT NULL
      )
    )
  ),
  CONSTRAINT chk_sample_never_verified CHECK (NOT is_sample OR NOT is_verified),
  CONSTRAINT chk_student_subjects_unverified CHECK (
    owner_id IS NULL OR (source_type IN ('custom', 'imported') AND is_verified = false AND is_sample = false)
  ),
  CONSTRAINT uq_subjects_owner_legacy UNIQUE NULLS NOT DISTINCT (owner_id, legacy_key)
);

-- 6. Subject Units & Topics (with composite subject_id FK + engine ownership validation)
CREATE TABLE IF NOT EXISTS public.subject_units (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  subject_id uuid NOT NULL REFERENCES public.subjects(id) ON DELETE CASCADE,
  owner_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE,
  unit_number integer NOT NULL CHECK (unit_number >= 1),
  unit_title text NOT NULL,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (id, subject_id),
  CONSTRAINT uq_subject_units_subject_owner_num UNIQUE NULLS NOT DISTINCT (subject_id, owner_id, unit_number)
);

CREATE TABLE IF NOT EXISTS public.subject_topics (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  legacy_topic_id text NOT NULL,
  subject_id uuid NOT NULL REFERENCES public.subjects(id) ON DELETE CASCADE,
  unit_id uuid NOT NULL,
  owner_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE,
  name text NOT NULL,
  is_custom boolean NOT NULL DEFAULT false,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT fk_topic_unit_same_subject
    FOREIGN KEY (unit_id, subject_id)
    REFERENCES public.subject_units (id, subject_id)
    ON DELETE CASCADE,
  CONSTRAINT uq_subject_topics_owner_subject_legacy UNIQUE NULLS NOT DISTINCT (owner_id, subject_id, legacy_topic_id)
);

-- Defense-in-depth trigger: Prevents student-owned units/topics from referencing another student's private subject or unit
CREATE OR REPLACE FUNCTION public.enforce_curriculum_ownership()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_sub_owner uuid;
  v_unit_owner uuid;
BEGIN
  IF TG_TABLE_NAME = 'subject_units' THEN
    SELECT owner_id INTO v_sub_owner FROM public.subjects WHERE id = NEW.subject_id;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Parent subject (%) does not exist', NEW.subject_id;
    END IF;
    IF NEW.owner_id IS NULL AND v_sub_owner IS NOT NULL THEN
      RAISE EXCEPTION 'Catalog unit cannot attach to private student subject';
    END IF;
    IF NEW.owner_id IS NOT NULL AND v_sub_owner IS NOT NULL AND v_sub_owner <> NEW.owner_id THEN
      RAISE EXCEPTION 'Access denied: cannot attach unit to another student''s private subject';
    END IF;
  ELSIF TG_TABLE_NAME = 'subject_topics' THEN
    SELECT owner_id INTO v_sub_owner FROM public.subjects WHERE id = NEW.subject_id;
    SELECT owner_id INTO v_unit_owner FROM public.subject_units WHERE id = NEW.unit_id AND subject_id = NEW.subject_id;
    IF v_unit_owner IS NULL AND NOT EXISTS (SELECT 1 FROM public.subject_units WHERE id = NEW.unit_id AND subject_id = NEW.subject_id) THEN
      RAISE EXCEPTION 'Parent unit (%) does not exist for subject (%)', NEW.unit_id, NEW.subject_id;
    END IF;
    IF NEW.owner_id IS NULL AND (v_sub_owner IS NOT NULL OR v_unit_owner IS NOT NULL) THEN
      RAISE EXCEPTION 'Catalog topic cannot attach to private student subject or unit';
    END IF;
    IF NEW.owner_id IS NOT NULL THEN
      IF v_sub_owner IS NOT NULL AND v_sub_owner <> NEW.owner_id THEN
        RAISE EXCEPTION 'Access denied: cannot attach topic to another student''s private subject';
      END IF;
      IF v_unit_owner IS NOT NULL AND v_unit_owner <> NEW.owner_id THEN
        RAISE EXCEPTION 'Access denied: cannot attach topic to another student''s private unit';
      END IF;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

-- 7. Student Enrollments (persists enrollment + student subjectOverrides per course, with subject_key fallback for unseeded legacy/semester subjects)
CREATE TABLE IF NOT EXISTS public.student_enrollments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  subject_id uuid REFERENCES public.subjects(id) ON DELETE SET NULL,
  subject_key text NOT NULL,
  semester_number smallint NOT NULL DEFAULT 1 CHECK (semester_number BETWEEN 1 AND 12),
  custom_title text,
  custom_short_name text,
  custom_code text,
  custom_credits numeric(3,1) CHECK (custom_credits IS NULL OR (custom_credits >= 0 AND custom_credits <= 20)),
  custom_category text,
  custom_department text,
  custom_weekly_hours text,
  custom_color text,
  custom_badge_text text,
  custom_description text,
  custom_units jsonb,
  custom_important_questions jsonb,
  custom_learning_objectives jsonb,
  custom_recommended_resources jsonb,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (student_id, subject_key)
);

-- 8. Learning Progress (Topic completion)
CREATE TABLE IF NOT EXISTS public.learning_progress (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  subject_id uuid REFERENCES public.subjects(id) ON DELETE SET NULL,
  subject_key text NOT NULL,
  topic_id uuid REFERENCES public.subject_topics(id) ON DELETE SET NULL,
  topic_key text NOT NULL,
  completed boolean NOT NULL DEFAULT true,
  completed_at timestamptz DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (student_id, subject_key, topic_key)
);

-- 9. Python Modules & Exercise Progress
CREATE TABLE IF NOT EXISTS public.python_modules (
  id text PRIMARY KEY,
  module_number integer NOT NULL UNIQUE CHECK (module_number >= 1),
  title text NOT NULL,
  duration text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.python_module_progress (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  module_id text NOT NULL REFERENCES public.python_modules(id) ON DELETE CASCADE,
  completed boolean NOT NULL DEFAULT true,
  completed_at timestamptz DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (student_id, module_id)
);

CREATE TABLE IF NOT EXISTS public.python_exercise_progress (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  exercise_id text NOT NULL,
  solved boolean NOT NULL DEFAULT false,
  solved_at timestamptz,
  tests_passed integer NOT NULL DEFAULT 0 CHECK (tests_passed >= 0),
  total_tests integer NOT NULL DEFAULT 0 CHECK (total_tests >= 0),
  saved_code text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (student_id, exercise_id)
);

CREATE TABLE IF NOT EXISTS public.python_practice_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  client_id text NOT NULL,
  exercise_id text NOT NULL,
  exercise_title text,
  attempt_type text NOT NULL CHECK (attempt_type IN ('run', 'test')),
  success boolean NOT NULL DEFAULT false,
  duration_ms integer NOT NULL DEFAULT 0 CHECK (duration_ms >= 0),
  display_time text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (student_id, client_id)
);

-- 10. Assignments
CREATE TABLE IF NOT EXISTS public.assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  client_id text NOT NULL,
  subject_id uuid REFERENCES public.subjects(id) ON DELETE SET NULL,
  subject_key text,
  subject_code text,
  title text NOT NULL,
  due_date date,
  status text NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending', 'In Progress', 'Submitted')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (student_id, client_id)
);

-- 11. Study Sessions & Planned Sessions
CREATE TABLE IF NOT EXISTS public.study_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  client_id text NOT NULL,
  subject_id uuid REFERENCES public.subjects(id) ON DELETE SET NULL,
  subject_code text,
  topic text,
  session_date date NOT NULL,
  minutes integer NOT NULL CHECK (minutes > 0 AND minutes <= 1440),
  session_type text NOT NULL DEFAULT 'pomodoro',
  logged_at_ms bigint,
  logged_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (student_id, client_id)
);

CREATE TABLE IF NOT EXISTS public.planned_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  client_id text NOT NULL,
  subject_id uuid REFERENCES public.subjects(id) ON DELETE SET NULL,
  subject_key text,
  subject_code text,
  subject_name text,
  session_date date NOT NULL,
  start_time text,
  end_time text,
  topic text NOT NULL,
  priority text NOT NULL DEFAULT 'medium' CHECK (priority IN ('high', 'medium', 'low')),
  session_type text NOT NULL DEFAULT 'study',
  completed boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (student_id, client_id)
);

-- 12. Examination Schedules
CREATE TABLE IF NOT EXISTS public.examination_schedules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  client_id text NOT NULL,
  subject_id uuid REFERENCES public.subjects(id) ON DELETE SET NULL,
  subject_key text,
  subject_code text,
  subject_name text,
  subject_title text,
  exam_type text,
  title text,
  exam_date date NOT NULL,
  exam_time text,
  room text,
  syllabus_units text,
  target_score text,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (student_id, client_id)
);

-- 13. AI Conversation History (Composite FK enforces conversation/message ownership)
CREATE TABLE IF NOT EXISTS public.ai_conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  client_id text NOT NULL,
  subject_id uuid REFERENCES public.subjects(id) ON DELETE SET NULL,
  subject_key text,
  subject_code text,
  subject_title text,
  title text NOT NULL DEFAULT 'New Engineering Study Chat',
  mode text NOT NULL DEFAULT 'intermediate' CHECK (mode IN ('beginner', 'intermediate', 'advanced')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (student_id, client_id),
  UNIQUE (id, student_id)
);

CREATE TABLE IF NOT EXISTS public.ai_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL,
  student_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  client_id text NOT NULL,
  role text NOT NULL CHECK (role IN ('user', 'assistant', 'system')),
  content text NOT NULL,
  mode text,
  subject_key text,
  unit_number integer,
  topic_name text,
  is_demo boolean NOT NULL DEFAULT false,
  provider text,
  model text,
  seq_no integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (conversation_id, client_id),
  CONSTRAINT fk_ai_msg_conversation_owner
    FOREIGN KEY (conversation_id, student_id)
    REFERENCES public.ai_conversations (id, student_id)
    ON DELETE CASCADE
);
