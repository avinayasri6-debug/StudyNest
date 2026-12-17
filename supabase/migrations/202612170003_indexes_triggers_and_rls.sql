-- 202612170003_indexes_triggers_and_rls.sql
-- Complete Indexes, Auth Trigger, Ownership Triggers, and Explicit Per-Operation RLS Policies

-- ============================================================================
-- 1. INDEXES ON FOREIGN KEYS & QUERY PATHS
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_courses_university_id ON public.courses (university_id);
CREATE INDEX IF NOT EXISTS idx_semesters_course_id ON public.semesters (course_id);

CREATE INDEX IF NOT EXISTS idx_profiles_university_id ON public.profiles (university_id);
CREATE INDEX IF NOT EXISTS idx_profiles_course_id ON public.profiles (course_id);

CREATE INDEX IF NOT EXISTS idx_subjects_scope ON public.subjects (owner_id, semester_number, branch_id);
CREATE INDEX IF NOT EXISTS idx_subjects_university_id ON public.subjects (university_id);
CREATE INDEX IF NOT EXISTS idx_subjects_course_id ON public.subjects (course_id);
CREATE INDEX IF NOT EXISTS idx_subjects_semester_id ON public.subjects (semester_id);

CREATE INDEX IF NOT EXISTS idx_subject_units_subject_order ON public.subject_units (subject_id, sort_order);
CREATE INDEX IF NOT EXISTS idx_subject_units_owner ON public.subject_units (owner_id);

CREATE INDEX IF NOT EXISTS idx_subject_topics_unit_order ON public.subject_topics (unit_id, sort_order);
CREATE INDEX IF NOT EXISTS idx_subject_topics_subject_id ON public.subject_topics (subject_id);
CREATE INDEX IF NOT EXISTS idx_subject_topics_owner ON public.subject_topics (owner_id);

CREATE INDEX IF NOT EXISTS idx_enrollments_student_sem ON public.student_enrollments (student_id, semester_number);
CREATE INDEX IF NOT EXISTS idx_enrollments_subject_id ON public.student_enrollments (subject_id);

CREATE INDEX IF NOT EXISTS idx_learning_progress_student_sub ON public.learning_progress (student_id, subject_key);
CREATE INDEX IF NOT EXISTS idx_learning_progress_subject_id ON public.learning_progress (subject_id);
CREATE INDEX IF NOT EXISTS idx_learning_progress_topic_id ON public.learning_progress (topic_id);

CREATE INDEX IF NOT EXISTS idx_py_mod_progress_module ON public.python_module_progress (module_id);
CREATE INDEX IF NOT EXISTS idx_py_attempts_student_created ON public.python_practice_attempts (student_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_assignments_student_due ON public.assignments (student_id, due_date);
CREATE INDEX IF NOT EXISTS idx_assignments_subject_id ON public.assignments (subject_id);

CREATE INDEX IF NOT EXISTS idx_study_sessions_student_date ON public.study_sessions (student_id, session_date DESC);
CREATE INDEX IF NOT EXISTS idx_study_sessions_subject_id ON public.study_sessions (subject_id);

CREATE INDEX IF NOT EXISTS idx_planned_sessions_student_date ON public.planned_sessions (student_id, session_date);
CREATE INDEX IF NOT EXISTS idx_planned_sessions_subject_id ON public.planned_sessions (subject_id);

CREATE INDEX IF NOT EXISTS idx_exams_student_date ON public.examination_schedules (student_id, exam_date);
CREATE INDEX IF NOT EXISTS idx_exams_subject_id ON public.examination_schedules (subject_id);

CREATE INDEX IF NOT EXISTS idx_ai_conversations_student_updated ON public.ai_conversations (student_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_ai_conversations_subject_id ON public.ai_conversations (subject_id);
CREATE INDEX IF NOT EXISTS idx_ai_messages_conv_seq ON public.ai_messages (conversation_id, seq_no);
CREATE INDEX IF NOT EXISTS idx_ai_messages_student ON public.ai_messages (student_id);

CREATE INDEX IF NOT EXISTS idx_study_tasks_student_scope_due ON public.study_tasks (student_id, list_scope, due_date);
CREATE INDEX IF NOT EXISTS idx_note_folders_student ON public.note_folders (student_id);
CREATE INDEX IF NOT EXISTS idx_notes_student_updated ON public.notes (student_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_notes_student_recent ON public.notes (student_id, last_viewed_at DESC) WHERE last_viewed_at IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_notes_student_folder ON public.notes (student_id, folder_client_id);

CREATE INDEX IF NOT EXISTS idx_video_progress_student_recent ON public.video_progress (student_id, last_watched_at DESC);
CREATE INDEX IF NOT EXISTS idx_custom_videos_student ON public.custom_videos (student_id);
CREATE INDEX IF NOT EXISTS idx_video_playlists_student ON public.video_playlists (student_id);
CREATE INDEX IF NOT EXISTS idx_video_bookmarks_student_vid ON public.video_bookmarks (student_id, video_id);

CREATE INDEX IF NOT EXISTS idx_custom_questions_student_sub ON public.custom_questions (student_id, subject_code);
CREATE INDEX IF NOT EXISTS idx_mock_results_student_rec ON public.mock_test_results (student_id, recorded_at DESC);
CREATE INDEX IF NOT EXISTS idx_bookmarked_questions_student ON public.bookmarked_questions (student_id);
CREATE INDEX IF NOT EXISTS idx_exam_revision_student ON public.exam_revision_items (student_id);
CREATE INDEX IF NOT EXISTS idx_quiz_history_student_rec ON public.quiz_history (student_id, recorded_at DESC);
CREATE INDEX IF NOT EXISTS idx_daily_challenges_student ON public.daily_challenge_completions (student_id);
CREATE INDEX IF NOT EXISTS idx_migration_logs_student ON public.client_migration_logs (student_id);

-- ============================================================================
-- 2. AUTH SIGNUP TRIGGER & CURRICULUM OWNERSHIP TRIGGERS
-- ============================================================================
CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NULLIF(trim(NEW.raw_user_meta_data ->> 'full_name'), ''), 'Engineering Student')
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_auth_user();

DROP TRIGGER IF EXISTS trg_enforce_unit_ownership ON public.subject_units;
CREATE TRIGGER trg_enforce_unit_ownership
  BEFORE INSERT OR UPDATE ON public.subject_units
  FOR EACH ROW EXECUTE FUNCTION public.enforce_curriculum_ownership();

DROP TRIGGER IF EXISTS trg_enforce_topic_ownership ON public.subject_topics;
CREATE TRIGGER trg_enforce_topic_ownership
  BEFORE INSERT OR UPDATE ON public.subject_topics
  FOR EACH ROW EXECUTE FUNCTION public.enforce_curriculum_ownership();

DROP TRIGGER IF EXISTS trg_normalize_courses_fk ON public.courses;
CREATE TRIGGER trg_normalize_courses_fk
  BEFORE INSERT OR UPDATE ON public.courses
  FOR EACH ROW EXECUTE FUNCTION public.normalize_empty_fk_strings();

DROP TRIGGER IF EXISTS trg_normalize_profiles_fk ON public.profiles;
CREATE TRIGGER trg_normalize_profiles_fk
  BEFORE INSERT OR UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.normalize_empty_fk_strings();

DROP TRIGGER IF EXISTS trg_normalize_subjects_fk ON public.subjects;
CREATE TRIGGER trg_normalize_subjects_fk
  BEFORE INSERT OR UPDATE ON public.subjects
  FOR EACH ROW EXECUTE FUNCTION public.normalize_empty_fk_strings();

-- Attach updated_at triggers to ALL mutable tables
DO $$
DECLARE
  tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'universities','courses','semesters','profiles','subjects','subject_units',
    'subject_topics','student_enrollments','learning_progress','python_modules',
    'python_module_progress','python_exercise_progress','assignments',
    'study_sessions','planned_sessions','examination_schedules',
    'ai_conversations','study_tasks','note_folders','notes',
    'video_progress','custom_videos','video_playlists','video_bookmarks',
    'custom_questions','exam_revision_items','daily_challenge_completions',
    'client_migration_logs'
  ]
  LOOP
    EXECUTE format(
      'DROP TRIGGER IF EXISTS trg_set_updated_at ON public.%I;
       CREATE TRIGGER trg_set_updated_at BEFORE UPDATE ON public.%I
       FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();',
      tbl, tbl
    );
  END LOOP;
END;
$$;

-- ============================================================================
-- 3. ENABLE ROW LEVEL SECURITY ON EVERY PUBLIC TABLE
-- ============================================================================
ALTER TABLE public.universities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.courses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.semesters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.python_modules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subjects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subject_units ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subject_topics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_enrollments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.learning_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.python_module_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.python_exercise_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.python_practice_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.study_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.planned_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.examination_schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.study_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.note_folders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.video_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.custom_videos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.video_playlists ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.video_bookmarks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.custom_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mock_test_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bookmarked_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exam_revision_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quiz_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_challenge_completions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.client_migration_logs ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- 4. EXPLICIT RLS POLICIES (SELECT, INSERT, UPDATE, DELETE)
-- ============================================================================

-- 4A. Public Read-Only Academic Reference Catalogs (writes restricted to service_role)
CREATE POLICY "universities_select_public" ON public.universities
  FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "courses_select_public" ON public.courses
  FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "semesters_select_public" ON public.semesters
  FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "python_modules_select_public" ON public.python_modules
  FOR SELECT TO anon, authenticated USING (true);

-- 4B. Profiles (Strictly own record; no client DELETE to prevent orphaned auth users)
CREATE POLICY "profiles_select_own" ON public.profiles
  FOR SELECT TO authenticated USING ((select auth.uid()) = id);
CREATE POLICY "profiles_insert_own" ON public.profiles
  FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = id);
CREATE POLICY "profiles_update_own" ON public.profiles
  FOR UPDATE TO authenticated
  USING ((select auth.uid()) = id)
  WITH CHECK ((select auth.uid()) = id);

-- 4C. Shared Catalog / Private Student Subjects (Never allow students to claim verified/sample status)
CREATE POLICY "subjects_select_catalog_or_own" ON public.subjects
  FOR SELECT TO anon, authenticated
  USING (owner_id IS NULL OR owner_id = (select auth.uid()));
CREATE POLICY "subjects_insert_own" ON public.subjects
  FOR INSERT TO authenticated
  WITH CHECK (
    owner_id = (select auth.uid())
    AND is_verified = false
    AND is_sample = false
    AND source_type IN ('custom', 'imported')
  );
CREATE POLICY "subjects_update_own" ON public.subjects
  FOR UPDATE TO authenticated
  USING (owner_id = (select auth.uid()))
  WITH CHECK (
    owner_id = (select auth.uid())
    AND is_verified = false
    AND is_sample = false
    AND source_type IN ('custom', 'imported')
  );
CREATE POLICY "subjects_delete_own" ON public.subjects
  FOR DELETE TO authenticated
  USING (owner_id = (select auth.uid()));

-- 4D. Subject Units (Students can only write units on catalog or their OWN subjects)
CREATE POLICY "units_select_catalog_or_own" ON public.subject_units
  FOR SELECT TO anon, authenticated
  USING (
    (owner_id IS NULL OR owner_id = (select auth.uid()))
    AND EXISTS (
      SELECT 1 FROM public.subjects s
      WHERE s.id = subject_id
        AND (s.owner_id IS NULL OR s.owner_id = (select auth.uid()))
    )
  );
CREATE POLICY "units_insert_own" ON public.subject_units
  FOR INSERT TO authenticated
  WITH CHECK (
    owner_id = (select auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.subjects s
      WHERE s.id = subject_id
        AND (s.owner_id IS NULL OR s.owner_id = (select auth.uid()))
    )
  );
CREATE POLICY "units_update_own" ON public.subject_units
  FOR UPDATE TO authenticated
  USING (owner_id = (select auth.uid()))
  WITH CHECK (
    owner_id = (select auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.subjects s
      WHERE s.id = subject_id
        AND (s.owner_id IS NULL OR s.owner_id = (select auth.uid()))
    )
  );
CREATE POLICY "units_delete_own" ON public.subject_units
  FOR DELETE TO authenticated
  USING (owner_id = (select auth.uid()));

-- 4E. Subject Topics (Students can only write topics inside catalog or their OWN units/subjects)
CREATE POLICY "topics_select_catalog_or_own" ON public.subject_topics
  FOR SELECT TO anon, authenticated
  USING (
    (owner_id IS NULL OR owner_id = (select auth.uid()))
    AND EXISTS (
      SELECT 1 FROM public.subject_units u
      JOIN public.subjects s ON s.id = u.subject_id
      WHERE u.id = public.subject_topics.unit_id
        AND u.subject_id = public.subject_topics.subject_id
        AND (u.owner_id IS NULL OR u.owner_id = (select auth.uid()))
        AND (s.owner_id IS NULL OR s.owner_id = (select auth.uid()))
    )
  );
CREATE POLICY "topics_insert_own" ON public.subject_topics
  FOR INSERT TO authenticated
  WITH CHECK (
    owner_id = (select auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.subject_units u
      JOIN public.subjects s ON s.id = u.subject_id
      WHERE u.id = public.subject_topics.unit_id
        AND u.subject_id = public.subject_topics.subject_id
        AND (u.owner_id IS NULL OR u.owner_id = (select auth.uid()))
        AND (s.owner_id IS NULL OR s.owner_id = (select auth.uid()))
    )
  );
CREATE POLICY "topics_update_own" ON public.subject_topics
  FOR UPDATE TO authenticated
  USING (owner_id = (select auth.uid()))
  WITH CHECK (
    owner_id = (select auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.subject_units u
      JOIN public.subjects s ON s.id = u.subject_id
      WHERE u.id = public.subject_topics.unit_id
        AND u.subject_id = public.subject_topics.subject_id
        AND (u.owner_id IS NULL OR u.owner_id = (select auth.uid()))
        AND (s.owner_id IS NULL OR s.owner_id = (select auth.uid()))
    )
  );
CREATE POLICY "topics_delete_own" ON public.subject_topics
  FOR DELETE TO authenticated
  USING (owner_id = (select auth.uid()));

-- 4F. Enrollments & Progress (Ensure referenced subject/topic is catalog or owned by student; allows subject_id NULL fallback with subject_key)
CREATE POLICY "enrollments_select_own" ON public.student_enrollments
  FOR SELECT TO authenticated USING (student_id = (select auth.uid()));
CREATE POLICY "enrollments_insert_own" ON public.student_enrollments
  FOR INSERT TO authenticated
  WITH CHECK (
    student_id = (select auth.uid())
    AND (subject_id IS NULL OR EXISTS (
      SELECT 1 FROM public.subjects s
      WHERE s.id = subject_id AND (s.owner_id IS NULL OR s.owner_id = (select auth.uid()))
    ))
  );
CREATE POLICY "enrollments_update_own" ON public.student_enrollments
  FOR UPDATE TO authenticated
  USING (student_id = (select auth.uid()))
  WITH CHECK (
    student_id = (select auth.uid())
    AND (subject_id IS NULL OR EXISTS (
      SELECT 1 FROM public.subjects s
      WHERE s.id = subject_id AND (s.owner_id IS NULL OR s.owner_id = (select auth.uid()))
    ))
  );
CREATE POLICY "enrollments_delete_own" ON public.student_enrollments
  FOR DELETE TO authenticated USING (student_id = (select auth.uid()));

CREATE POLICY "learning_progress_select_own" ON public.learning_progress
  FOR SELECT TO authenticated USING (student_id = (select auth.uid()));
CREATE POLICY "learning_progress_insert_own" ON public.learning_progress
  FOR INSERT TO authenticated
  WITH CHECK (
    student_id = (select auth.uid())
    AND (subject_id IS NULL OR EXISTS (SELECT 1 FROM public.subjects s WHERE s.id = subject_id AND (s.owner_id IS NULL OR s.owner_id = (select auth.uid()))))
    AND (topic_id IS NULL OR EXISTS (SELECT 1 FROM public.subject_topics t WHERE t.id = topic_id AND (t.owner_id IS NULL OR t.owner_id = (select auth.uid()))))
  );
CREATE POLICY "learning_progress_update_own" ON public.learning_progress
  FOR UPDATE TO authenticated
  USING (student_id = (select auth.uid()))
  WITH CHECK (
    student_id = (select auth.uid())
    AND (subject_id IS NULL OR EXISTS (SELECT 1 FROM public.subjects s WHERE s.id = subject_id AND (s.owner_id IS NULL OR s.owner_id = (select auth.uid()))))
    AND (topic_id IS NULL OR EXISTS (SELECT 1 FROM public.subject_topics t WHERE t.id = topic_id AND (t.owner_id IS NULL OR t.owner_id = (select auth.uid()))))
  );
CREATE POLICY "learning_progress_delete_own" ON public.learning_progress
  FOR DELETE TO authenticated USING (student_id = (select auth.uid()));

-- 4G. AI Conversations & Messages (Explicit SELECT/INSERT/UPDATE/DELETE + Parent Ownership)
CREATE POLICY "ai_conversations_select_own" ON public.ai_conversations
  FOR SELECT TO authenticated USING (student_id = (select auth.uid()));
CREATE POLICY "ai_conversations_insert_own" ON public.ai_conversations
  FOR INSERT TO authenticated
  WITH CHECK (
    student_id = (select auth.uid())
    AND (subject_id IS NULL OR EXISTS (SELECT 1 FROM public.subjects s WHERE s.id = subject_id AND (s.owner_id IS NULL OR s.owner_id = (select auth.uid()))))
  );
CREATE POLICY "ai_conversations_update_own" ON public.ai_conversations
  FOR UPDATE TO authenticated
  USING (student_id = (select auth.uid()))
  WITH CHECK (
    student_id = (select auth.uid())
    AND (subject_id IS NULL OR EXISTS (SELECT 1 FROM public.subjects s WHERE s.id = subject_id AND (s.owner_id IS NULL OR s.owner_id = (select auth.uid()))))
  );
CREATE POLICY "ai_conversations_delete_own" ON public.ai_conversations
  FOR DELETE TO authenticated USING (student_id = (select auth.uid()));

CREATE POLICY "ai_messages_select_own" ON public.ai_messages
  FOR SELECT TO authenticated
  USING (
    student_id = (select auth.uid())
    AND EXISTS (SELECT 1 FROM public.ai_conversations c WHERE c.id = conversation_id AND c.student_id = (select auth.uid()))
  );
CREATE POLICY "ai_messages_insert_own" ON public.ai_messages
  FOR INSERT TO authenticated
  WITH CHECK (
    student_id = (select auth.uid())
    AND EXISTS (SELECT 1 FROM public.ai_conversations c WHERE c.id = conversation_id AND c.student_id = (select auth.uid()))
  );
CREATE POLICY "ai_messages_update_own" ON public.ai_messages
  FOR UPDATE TO authenticated
  USING (
    student_id = (select auth.uid())
    AND EXISTS (SELECT 1 FROM public.ai_conversations c WHERE c.id = conversation_id AND c.student_id = (select auth.uid()))
  )
  WITH CHECK (
    student_id = (select auth.uid())
    AND EXISTS (SELECT 1 FROM public.ai_conversations c WHERE c.id = conversation_id AND c.student_id = (select auth.uid()))
  );
CREATE POLICY "ai_messages_delete_own" ON public.ai_messages
  FOR DELETE TO authenticated
  USING (
    student_id = (select auth.uid())
    AND EXISTS (SELECT 1 FROM public.ai_conversations c WHERE c.id = conversation_id AND c.student_id = (select auth.uid()))
  );

-- 4H. Subject-Linked Student Tables (Explicit SELECT/INSERT/UPDATE/DELETE + Subject Ownership)
DO $$
DECLARE
  tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'assignments','study_sessions','planned_sessions','examination_schedules'
  ]
  LOOP
    EXECUTE format(
      'CREATE POLICY "%1$s_select_own" ON public.%1$I FOR SELECT TO authenticated USING (student_id = (select auth.uid()));
       CREATE POLICY "%1$s_insert_own" ON public.%1$I FOR INSERT TO authenticated WITH CHECK (
         student_id = (select auth.uid())
         AND (subject_id IS NULL OR EXISTS (SELECT 1 FROM public.subjects s WHERE s.id = subject_id AND (s.owner_id IS NULL OR s.owner_id = (select auth.uid()))))
       );
       CREATE POLICY "%1$s_update_own" ON public.%1$I FOR UPDATE TO authenticated USING (student_id = (select auth.uid())) WITH CHECK (
         student_id = (select auth.uid())
         AND (subject_id IS NULL OR EXISTS (SELECT 1 FROM public.subjects s WHERE s.id = subject_id AND (s.owner_id IS NULL OR s.owner_id = (select auth.uid()))))
       );
       CREATE POLICY "%1$s_delete_own" ON public.%1$I FOR DELETE TO authenticated USING (student_id = (select auth.uid()));',
      tbl
    );
  END LOOP;
END;
$$;

-- 4I. All Remaining Student-Owned Tables (Explicit SELECT, INSERT, UPDATE, DELETE policies)
DO $$
DECLARE
  tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'python_module_progress','python_exercise_progress','python_practice_attempts',
    'study_tasks','note_folders','notes','video_progress','custom_videos',
    'video_playlists','video_bookmarks','custom_questions','mock_test_results',
    'bookmarked_questions','exam_revision_items','quiz_history',
    'daily_challenge_completions','client_migration_logs'
  ]
  LOOP
    EXECUTE format(
      'CREATE POLICY "%1$s_select_own" ON public.%1$I FOR SELECT TO authenticated USING (student_id = (select auth.uid()));
       CREATE POLICY "%1$s_insert_own" ON public.%1$I FOR INSERT TO authenticated WITH CHECK (student_id = (select auth.uid()));
       CREATE POLICY "%1$s_update_own" ON public.%1$I FOR UPDATE TO authenticated USING (student_id = (select auth.uid())) WITH CHECK (student_id = (select auth.uid()));
       CREATE POLICY "%1$s_delete_own" ON public.%1$I FOR DELETE TO authenticated USING (student_id = (select auth.uid()));',
      tbl
    );
  END LOOP;
END;
$$;
