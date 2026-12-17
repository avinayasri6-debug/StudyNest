-- 202612170002_notes_videos_exams_tasks.sql
-- Feature tables covering all remaining localStorage keys (Tasks, Notes, Video Hub, Exam Prep, Daily Challenges, Backups)

-- Tasks (Separates Study Planner tasks from Today's Checklist via list_scope)
CREATE TABLE IF NOT EXISTS public.study_tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  list_scope text NOT NULL DEFAULT 'planner' CHECK (list_scope IN ('planner', 'today_checklist')),
  client_id text NOT NULL,
  title text NOT NULL,
  description text DEFAULT '',
  subject_name text,
  subject_tag text,
  due_date date,
  due_time text,
  estimated_minutes integer,
  priority text NOT NULL DEFAULT 'medium' CHECK (priority IN ('high', 'medium', 'low')),
  task_type text NOT NULL DEFAULT 'study',
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'in-progress', 'completed')),
  completed boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (student_id, list_scope, client_id)
);

-- Notes & Custom Folders
CREATE TABLE IF NOT EXISTS public.note_folders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  client_id text NOT NULL,
  name text NOT NULL,
  color text DEFAULT '#2d5a3f',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (student_id, client_id)
);

CREATE TABLE IF NOT EXISTS public.notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  client_id text NOT NULL,
  title text NOT NULL,
  description text DEFAULT '',
  subject_name text,
  subject_code text,
  folder_client_id text DEFAULT 'default',
  content text NOT NULL DEFAULT '',
  tags text[] NOT NULL DEFAULT '{}',
  is_pinned boolean NOT NULL DEFAULT false,
  is_favorite boolean NOT NULL DEFAULT false,
  is_revised boolean NOT NULL DEFAULT false,
  is_python_note boolean NOT NULL DEFAULT false,
  python_category text,
  last_viewed_at timestamptz,
  display_created_at text,
  display_updated_at text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (student_id, client_id)
);

-- Video Learning Hub (Completed, Watch Later, Recently Watched, Custom Videos, Playlists, Timestamp Bookmarks)
-- Migration rule: Merge studynest_completed_videos_v2, studynest_watch_later_videos_v2, and studynest_recently_watched_videos_v1
-- by video_id into one payload BEFORE upsert so independent flags never reset each other.
CREATE TABLE IF NOT EXISTS public.video_progress (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  video_id text NOT NULL,
  is_completed boolean NOT NULL DEFAULT false,
  is_watch_later boolean NOT NULL DEFAULT false,
  last_watched_at timestamptz,
  progress_seconds integer NOT NULL DEFAULT 0 CHECK (progress_seconds >= 0),
  video_title text,
  subject_key text,
  subject_code text,
  subject_title text,
  channel text,
  youtube_id text,
  duration text,
  level text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (student_id, video_id)
);

CREATE TABLE IF NOT EXISTS public.custom_videos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  client_id text NOT NULL,
  subject_key text,
  subject_code text,
  subject_title text,
  unit_number integer NOT NULL DEFAULT 1,
  unit_title text,
  topic_name text,
  title text NOT NULL,
  channel text,
  instructor text,
  youtube_id text NOT NULL,
  duration text,
  duration_seconds integer NOT NULL DEFAULT 0 CHECK (duration_seconds >= 0),
  level text DEFAULT 'Intermediate',
  views text DEFAULT 'Student Curated',
  popularity_score integer DEFAULT 85,
  added_date date,
  description text,
  related_notes jsonb NOT NULL DEFAULT '[]'::jsonb,
  topics_covered jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (student_id, client_id)
);

CREATE TABLE IF NOT EXISTS public.video_playlists (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  client_id text NOT NULL,
  title text NOT NULL,
  description text,
  subject_key text,
  subject_code text,
  nptel_url text,
  video_ids text[] NOT NULL DEFAULT '{}',
  is_custom boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (student_id, client_id)
);

CREATE TABLE IF NOT EXISTS public.video_bookmarks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  client_id text NOT NULL,
  video_id text NOT NULL,
  video_title text,
  subject_title text,
  timestamp_formatted text NOT NULL,
  timestamp_seconds integer NOT NULL DEFAULT 0 CHECK (timestamp_seconds >= 0),
  note text NOT NULL DEFAULT 'Key concept note',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (student_id, client_id)
);

-- Exam Prep, Question Bank, Mock Test Results, Bookmarks, Checklist, Quiz History & Daily Challenges
CREATE TABLE IF NOT EXISTS public.custom_questions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  client_id text NOT NULL,
  subject_code text NOT NULL,
  subject_title text,
  unit text,
  topic text,
  difficulty text NOT NULL DEFAULT 'Medium',
  question text NOT NULL,
  code_snippet text,
  options jsonb NOT NULL,
  correct_index integer NOT NULL CHECK (correct_index >= 0),
  explanation text,
  is_sample boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (student_id, client_id)
);

CREATE TABLE IF NOT EXISTS public.mock_test_results (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  client_id text NOT NULL,
  test_title text NOT NULL,
  subject_code text,
  subject_title text,
  total_questions integer NOT NULL CHECK (total_questions > 0),
  score integer NOT NULL CHECK (score >= 0),
  incorrect_count integer NOT NULL DEFAULT 0,
  unanswered_count integer NOT NULL DEFAULT 0,
  percentage integer NOT NULL CHECK (percentage BETWEEN 0 AND 100),
  time_spent_seconds integer NOT NULL DEFAULT 0 CHECK (time_spent_seconds >= 0),
  question_results jsonb NOT NULL DEFAULT '[]'::jsonb,
  display_date text,
  recorded_at_ms bigint,
  recorded_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (student_id, client_id)
);

-- Mutable toggle state (INSERT on bookmark, DELETE on unbookmark; NOT append-only).
CREATE TABLE IF NOT EXISTS public.bookmarked_questions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  question_key text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (student_id, question_key)
);

CREATE TABLE IF NOT EXISTS public.exam_revision_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  client_id text NOT NULL,
  text text NOT NULL,
  subject_code text DEFAULT 'GENERAL',
  completed boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (student_id, client_id)
);

CREATE TABLE IF NOT EXISTS public.quiz_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  client_id text NOT NULL,
  subject_key text,
  subject_code text,
  subject_title text,
  score integer NOT NULL CHECK (score >= 0),
  total integer NOT NULL CHECK (total > 0),
  percentage integer NOT NULL CHECK (percentage BETWEEN 0 AND 100),
  display_date text,
  recorded_at_ms bigint,
  recorded_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (student_id, client_id)
);

CREATE TABLE IF NOT EXISTS public.daily_challenge_completions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  challenge_id text NOT NULL,
  option_chosen integer NOT NULL,
  is_correct boolean NOT NULL,
  completed_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (student_id, challenge_id)
);

-- Migration Audit & Non-Destructive Backup Metadata
CREATE TABLE IF NOT EXISTS public.client_migration_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  migration_key text NOT NULL,
  summary jsonb NOT NULL DEFAULT '{}'::jsonb,
  migrated_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (student_id, migration_key)
);
