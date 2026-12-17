# Sagevanta / StudyNest — Rollback, Backup & Data Recovery Runbook

> **PostgreSQL Requirement**: Migrations `202612170001`–`202612170004` target **PostgreSQL 15+** (used by Supabase) because `subjects`, `subject_units`, and `subject_topics` use `UNIQUE NULLS NOT DISTINCT`.

---

## 1. Critical Distinction: Schema Rollback vs. Student Data Restoration

| Operation | What It Does | Effect on Student Data | When to Use |
| :--- | :--- | :--- | :--- |
| **Schema Rollback** | Reverses DDL changes (`DROP POLICY`, `DROP TRIGGER`, `DROP INDEX`, `DROP TABLE`, or deletes catalog seed rows). | **Destructive** if tables or referenced rows are dropped (`DROP TABLE ... CASCADE` permanently deletes student rows). | Rolling back a bad migration in staging, or tearing down schema after verified backups exist. |
| **Student Data Restoration** | Restores student records without altering schema structure (via Supabase PITR, `pg_restore`, or authenticated per-student JSON re-import). | **Preserves / recovers** student records, progress, notes, bookmarks, sessions, and exams. | Recovering from accidental deletion, bad client sync, or post-rollback recovery. |

**Rule**: Never run a table-dropping **Schema Rollback** to "undo" a bad client sync or bug in student data. Use **Student Data Restoration** instead.

---

## 2. Mandatory Pre-Execution Backup Requirements

Before executing migrations or running any rollback in staging/production:

1. **Database Snapshot (DBA / Operator)**:
   - Verify Supabase **Point-in-Time Recovery (PITR)** or **automated daily backup** is active before applying schema changes.
   - Optionally capture a logical backup before DDL/rollback:
     ```bash
     pg_dump "$SUPABASE_DB_URL" --format=custom --schema=public --file="backup_public_$(date +%Y%m%d_%H%M%S).dump"
     ```
2. **Client JSON Backup (Student)**:
   - Students must be able to export all 34 `localStorage` keys as a single timestamped `.json` bundle before first migration and anytime afterward.
3. **Non-Destructive Browser Retention**:
   - Client migration (`Phase 5`) must **never** call `resetAllStudentData()` or wipe `localStorage` keys automatically after uploading to Supabase. Existing browser keys remain as an offline fallback alongside `public.client_migration_logs`.

---

## 3. Reverse-Order Schema Rollback Procedures

Always roll back in strict reverse order: **`0005` → `0004` → `0003` → `0002` → `0001`**.

### Step 0: Roll Back `202612170005_security_and_fk_index_hardening.sql`
```sql
BEGIN;
DROP INDEX IF EXISTS public.idx_ai_messages_conv_student, public.idx_subject_topics_unit_subject;
-- Re-granting EXECUTE to PUBLIC on handle_new_auth_user() is intentionally omitted for security.
COMMIT;
```

### Step 1: Roll Back `202612170004_seed_catalogs.sql`
> **[DESTRUCTIVE TO CATALOG DATA]**: Deleting catalog `subjects` triggers `ON DELETE CASCADE` on catalog `subject_units` / `subject_topics` and sets `subject_id = NULL` (`ON DELETE SET NULL`) on `student_enrollments`, `learning_progress`, `assignments`, `study_sessions`, `planned_sessions`, `examination_schedules`, and `ai_conversations`. Deleting `courses` cascades `semesters`.

```sql
BEGIN;

-- Delete only shared catalog seed rows (owner_id IS NULL); student custom/imported subjects remain untouched
DELETE FROM public.subject_topics WHERE owner_id IS NULL;
DELETE FROM public.subject_units WHERE owner_id IS NULL;
DELETE FROM public.subjects WHERE owner_id IS NULL;

DELETE FROM public.python_modules WHERE id LIKE 'py-mod-%';
DELETE FROM public.semesters WHERE course_id = 'ggu-btech-cse-aiml';
DELETE FROM public.courses WHERE id = 'ggu-btech-cse-aiml' OR id LIKE 'std-btech-%';
DELETE FROM public.universities WHERE id IN (
  'ggu','anna_univ','jntuh','jntuk','vtu','ap_affiliated','aktu','mumbai_univ',
  'sppu','ktu','makaut','iits','nits','iiits','bits','autonomous_generic'
);

COMMIT;
```

### Step 2: Roll Back `202612170003_indexes_triggers_and_rls.sql`
> **[SECURITY WARNING — MAINTENANCE WINDOW ONLY]**: Disabling RLS exposes multi-tenant tables if client keys can reach PostgREST. Only execute this step when rotating immediately into `0002`/`0001` teardown or re-applying fixed policies inside a single transaction/maintenance window.

```sql
BEGIN;

-- 1. Drop RLS policies (Sections 4A–4I)
DO $$
DECLARE
  pol record;
BEGIN
  FOR pol IN
    SELECT schemaname, tablename, policyname
    FROM pg_policies
    WHERE schemaname = 'public'
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I.%I;', pol.policyname, pol.schemaname, pol.tablename);
  END LOOP;
END;
$$;

-- 2. Disable RLS on all 33 public tables
DO $$
DECLARE
  tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'universities','courses','semesters','python_modules','profiles',
    'subjects','subject_units','subject_topics','student_enrollments','learning_progress',
    'python_module_progress','python_exercise_progress','python_practice_attempts',
    'assignments','study_sessions','planned_sessions','examination_schedules',
    'ai_conversations','ai_messages','study_tasks','note_folders','notes',
    'video_progress','custom_videos','video_playlists','video_bookmarks',
    'custom_questions','mock_test_results','bookmarked_questions','exam_revision_items',
    'quiz_history','daily_challenge_completions','client_migration_logs'
  ]
  LOOP
    EXECUTE format('ALTER TABLE IF EXISTS public.%I DISABLE ROW LEVEL SECURITY;', tbl);
    EXECUTE format('DROP TRIGGER IF EXISTS trg_set_updated_at ON public.%I;', tbl);
  END LOOP;
END;
$$;

-- 3. Drop auth, ownership, and FK-normalization triggers/functions
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
DROP FUNCTION IF EXISTS public.handle_new_auth_user();

DROP TRIGGER IF EXISTS trg_enforce_unit_ownership ON public.subject_units;
DROP TRIGGER IF EXISTS trg_enforce_topic_ownership ON public.subject_topics;
DROP TRIGGER IF EXISTS trg_normalize_courses_fk ON public.courses;
DROP TRIGGER IF EXISTS trg_normalize_profiles_fk ON public.profiles;
DROP TRIGGER IF EXISTS trg_normalize_subjects_fk ON public.subjects;

-- 4. Drop non-unique helper indexes created by 0003
DROP INDEX IF EXISTS
  public.idx_courses_university_id,
  public.idx_semesters_course_id,
  public.idx_profiles_university_id,
  public.idx_profiles_course_id,
  public.idx_subjects_scope,
  public.idx_subjects_university_id,
  public.idx_subjects_course_id,
  public.idx_subjects_semester_id,
  public.idx_subject_units_subject_order,
  public.idx_subject_units_owner,
  public.idx_subject_topics_unit_order,
  public.idx_subject_topics_subject_id,
  public.idx_subject_topics_owner,
  public.idx_enrollments_student_sem,
  public.idx_enrollments_subject_id,
  public.idx_learning_progress_student_sub,
  public.idx_learning_progress_subject_id,
  public.idx_learning_progress_topic_id,
  public.idx_py_mod_progress_module,
  public.idx_py_attempts_student_created,
  public.idx_assignments_student_due,
  public.idx_assignments_subject_id,
  public.idx_study_sessions_student_date,
  public.idx_study_sessions_subject_id,
  public.idx_planned_sessions_student_date,
  public.idx_planned_sessions_subject_id,
  public.idx_exams_student_date,
  public.idx_exams_subject_id,
  public.idx_ai_conversations_student_updated,
  public.idx_ai_conversations_subject_id,
  public.idx_ai_messages_conv_seq,
  public.idx_ai_messages_student,
  public.idx_study_tasks_student_scope_due,
  public.idx_note_folders_student,
  public.idx_notes_student_updated,
  public.idx_notes_student_recent,
  public.idx_notes_student_folder,
  public.idx_video_progress_student_recent,
  public.idx_custom_videos_student,
  public.idx_video_playlists_student,
  public.idx_video_bookmarks_student_vid,
  public.idx_custom_questions_student_sub,
  public.idx_mock_results_student_rec,
  public.idx_bookmarked_questions_student,
  public.idx_exam_revision_student,
  public.idx_quiz_history_student_rec,
  public.idx_daily_challenges_student,
  public.idx_migration_logs_student;

COMMIT;
```

### Step 3: Roll Back `202612170002_notes_videos_exams_tasks.sql`
> **[DESTRUCTIVE TO STUDENT DATA]**: Permanently drops all 14 feature tables (tasks, folders, notes, video progress/custom videos/playlists/bookmarks, custom questions, mock tests, bookmarked questions, revision checklist, quiz history, daily challenges, and migration logs). Take a verified backup first.

```sql
BEGIN;

DROP TABLE IF EXISTS
  public.client_migration_logs,
  public.daily_challenge_completions,
  public.quiz_history,
  public.exam_revision_items,
  public.bookmarked_questions,
  public.mock_test_results,
  public.custom_questions,
  public.video_bookmarks,
  public.video_playlists,
  public.custom_videos,
  public.video_progress,
  public.notes,
  public.note_folders,
  public.study_tasks;

COMMIT;
```

### Step 4: Roll Back `202612170001_core_academic_schema.sql`
> **[DESTRUCTIVE TO STUDENT DATA]**: Permanently drops all 19 core tables (profiles, subjects, units, topics, enrollments, learning progress, Python progress/history, assignments, study sessions, planned sessions, exams, and AI conversations/messages). Does not drop `auth.users` or `pgcrypto`.

```sql
BEGIN;

DROP TABLE IF EXISTS
  public.ai_messages,
  public.ai_conversations,
  public.examination_schedules,
  public.planned_sessions,
  public.study_sessions,
  public.assignments,
  public.python_practice_attempts,
  public.python_exercise_progress,
  public.python_module_progress,
  public.python_modules,
  public.learning_progress,
  public.student_enrollments,
  public.subject_topics,
  public.subject_units,
  public.subjects,
  public.profiles,
  public.semesters,
  public.courses,
  public.universities;

DROP FUNCTION IF EXISTS public.enforce_curriculum_ownership();
DROP FUNCTION IF EXISTS public.normalize_empty_fk_strings();
DROP FUNCTION IF EXISTS public.set_updated_at();

COMMIT;
```

---

## 4. Student Data Restoration Workflows

### A. Database-Level Restoration (All Students)
1. Use Supabase **PITR** to restore the database to the exact timestamp prior to data corruption/loss, **or** restore the pre-change `pg_dump` snapshot into a clean branch/staging database first and inspect row counts before promoting.
2. Verify all 33 tables still have RLS enabled (`pg_tables.rowsecurity = true`) after any restore.

### B. Per-Student JSON Backup Restoration (Self-Service / PostgREST)
When restoring from an exported student `.json` backup:
1. **Authentication & Ownership Enforcement**:
   - Require an active Supabase authenticated session (`auth.uid()`).
   - Overwrite/strip any `student_id` or `owner_id` fields inside the JSON payload with the authenticated `session.user.id`. PostgreSQL RLS `WITH CHECK` policies reject any attempt to write under another student's UUID (`42501`).
2. **Pre-Upsert Data Normalization & Lossless Rules**:
   - **Empty FK normalization**: Coerce `""` to `NULL` for `university_id`, `course_id`, `semester_id`, `subject_id`, `topic_id` (also enforced in DB by `normalize_empty_fk_strings()`).
   - **Merged video progress**: Combine `studynest_completed_videos_v2`, `studynest_watch_later_videos_v2`, and `studynest_recently_watched_videos_v1` by `video_id` into one payload (`is_completed`, `is_watch_later`, `last_watched_at`, `progress_seconds`, and metadata) before calling `.upsert(..., { onConflict: 'student_id,video_id' })`.
   - **Recent notes ordering & missing IDs**: Filter `studynest_recent_notes_v2` and `studynest_revised_notes_v2` against existing notes in `studynest_notes_v2`; assign monotonically decreasing `last_viewed_at` timestamps (`baseTime - index * 1000ms`) so recency order survives `ORDER BY last_viewed_at DESC`, and log any orphaned IDs safely in `client_migration_logs.summary` without failing.
   - **Bookmarked questions differential sync**: Upsert restored `bookmarked_questions` (`onConflict: 'student_id,question_key'`) and issue `DELETE` for unbookmarked keys when performing full snapshot reconciliation.
   - **Subject overrides fallback**: Upsert `studynest_subject_overrides_v2` into `student_enrollments` keyed on `(student_id, subject_key)` (`onConflict: 'student_id,subject_key'`), populating `subject_id` when the matching catalog/custom UUID exists or leaving `subject_id = NULL` safely when unseeded.
3. **Audit Record**:
   - Write completion metadata into `client_migration_logs` (`onConflict: 'student_id,migration_key'`).
