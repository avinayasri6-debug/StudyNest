import {
  fetchUserCloudWorkspace,
  mapCloudProfileToLocal
} from './cloudSyncService';
import { fetchExtendedCloudDomains } from './backupService';
import { parseSemesterNumber } from '../data/curriculumData';
import { DEFAULT_VIDEO_PLAYLISTS } from '../data/videosData';

export const DEFAULT_EXAM_IDS = new Set(['exam-1', 'exam-2', 'exam-3', 'exam-4']);
export const DEFAULT_PLAN_IDS = new Set(Array.from({ length: 12 }, (_, idx) => `plan-${idx + 1}`));
export const DEFAULT_PLAYLIST_IDS = new Set(DEFAULT_VIDEO_PLAYLISTS.map((p) => p.id));
const VALID_PYTHON_MODULE_IDS = new Set(Array.from({ length: 15 }, (_, idx) => `py-mod-${idx + 1}`));

/**
 * Returns true when an examination schedule entry is one of the built-in sample records (exam-1..exam-4).
 */
export function isBuiltInSampleExam(exam) {
  return Boolean(exam && typeof exam === 'object' && DEFAULT_EXAM_IDS.has(String(exam.id || '').trim()));
}

/**
 * Returns true when a planned study session is one of the built-in sample records (plan-1..plan-12).
 */
export function isBuiltInSamplePlannedSession(session) {
  return Boolean(session && typeof session === 'object' && DEFAULT_PLAN_IDS.has(String(session.id || '').trim()));
}

/**
 * Returns true when a video playlist is a built-in default template rather than a student-created custom playlist.
 */
export function isBuiltInSamplePlaylist(playlist) {
  if (!playlist || typeof playlist !== 'object') return false;
  if (playlist.isCustom === false) return true;
  if (playlist.isCustom === true) return false;
  const id = String(playlist.id || '').trim();
  return DEFAULT_PLAYLIST_IDS.has(id) || (id.startsWith('pl-') && !id.startsWith('pl-custom-'));
}

/**
 * Filters a localStorage upcomingExams array down to genuine student-created migration candidates,
 * excluding built-in sample records without modifying the source array or localStorage.
 */
export function filterMigratableUpcomingExams(exams) {
  if (!Array.isArray(exams)) return [];
  return exams.filter((exam) => !isBuiltInSampleExam(exam));
}

/**
 * Filters a localStorage plannedSessions array down to genuine student-created migration candidates.
 */
export function filterMigratablePlannedSessions(sessions) {
  if (!Array.isArray(sessions)) return [];
  return sessions.filter((session) => !isBuiltInSamplePlannedSession(session));
}

/**
 * Filters a localStorage videoPlaylists array down to genuine student-created custom playlists.
 */
export function filterMigratableVideoPlaylists(playlists) {
  if (!Array.isArray(playlists)) return [];
  return playlists.filter((playlist) => !isBuiltInSamplePlaylist(playlist));
}

/**
 * Authoritative registry of all 34 studynest_* localStorage keys mapped to Supabase tables & view hydration status.
 */
export const LEGACY_STORAGE_REGISTRY = [
  // Phase 4A Hydrated Domains
  { storageKey: 'studynest_profile_v2', domainKey: 'profile', label: 'Student Profile', supabaseTable: 'public.profiles', hydrationStatus: 'hydrated_4a', uiView: 'App.jsx / DashboardView / StudentProfileModal' },
  { storageKey: 'studynest_custom_subjects_v2', domainKey: 'customSubjects', label: 'Custom & Imported Subjects', supabaseTable: 'public.subjects + subject_units + subject_topics', hydrationStatus: 'hydrated_4a', uiView: 'SubjectsView / LearningStudioView' },
  { storageKey: 'studynest_subject_overrides_v2', domainKey: 'subjectOverrides', label: 'Subject Overrides', supabaseTable: 'public.student_enrollments', hydrationStatus: 'hydrated_4a', uiView: 'SubjectsView / SubjectModal' },
  { storageKey: 'studynest_subject_progress_v2', domainKey: 'completedTopics', label: 'Completed Subject Topics', supabaseTable: 'public.learning_progress', hydrationStatus: 'hydrated_4a', uiView: 'SubjectModal / ExamPrepView / DashboardView' },
  { storageKey: 'studynest_assignments_v2', domainKey: 'assignments', label: 'Assignments', supabaseTable: 'public.assignments', hydrationStatus: 'hydrated_4a', uiView: 'SubjectModal / StudyPlannerView' },
  { storageKey: 'studynest_tasks_v2', domainKey: 'tasks', label: 'Study Planner Tasks', supabaseTable: 'public.study_tasks (list_scope=planner)', hydrationStatus: 'hydrated_4a', uiView: 'StudyPlannerView' },
  { storageKey: 'studynest_study_sessions_v2', domainKey: 'studySessions', label: 'Study Sessions', supabaseTable: 'public.study_sessions', hydrationStatus: 'hydrated_4a', uiView: 'StudyPlannerView / DashboardView' },
  { storageKey: 'studynest_notes_v2', domainKey: 'notes', label: 'Academic Notes', supabaseTable: 'public.notes', hydrationStatus: 'hydrated_4a', uiView: 'NotesView / SubjectModal' },
  { storageKey: 'studynest_custom_folders_v2', domainKey: 'noteFolders', label: 'Note Folders', supabaseTable: 'public.note_folders', hydrationStatus: 'hydrated_4a', uiView: 'NotesView' },
  { storageKey: 'studynest_recent_notes_v2', domainKey: 'recentNoteIds', label: 'Recent Notes Order', supabaseTable: 'public.notes (last_viewed_at)', hydrationStatus: 'hydrated_4a', uiView: 'NotesView' },
  { storageKey: 'studynest_revised_notes_v2', domainKey: 'revisedNoteIds', label: 'Revised Notes Flags', supabaseTable: 'public.notes (is_revised)', hydrationStatus: 'hydrated_4a', uiView: 'NotesView' },

  // Unhydrated Cloud-Backed Domains (Tables exist in Supabase + RLS enabled, views still read localStorage)
  { storageKey: 'studynest_today_tasks_v1', domainKey: 'todayChecklist', label: "Today's Quick Checklist", supabaseTable: 'public.study_tasks (list_scope=today_checklist)', hydrationStatus: 'unhydrated_cloud', uiView: 'TodayTasks.jsx' },
  { storageKey: 'studynest_planned_sessions_v2', domainKey: 'plannedSessions', label: 'Planned Study Sessions', supabaseTable: 'public.planned_sessions', hydrationStatus: 'unhydrated_cloud', uiView: 'StudyPlannerView' },
  { storageKey: 'studynest_upcoming_exams_v2', domainKey: 'upcomingExams', label: 'Examination Schedules', supabaseTable: 'public.examination_schedules', hydrationStatus: 'unhydrated_cloud', uiView: 'ExamPrepView / DashboardView / StudyPlannerView' },
  { storageKey: 'studynest_python_completed_v2', domainKey: 'pythonCompletedLessons', label: 'Python Completed Modules', supabaseTable: 'public.python_module_progress', hydrationStatus: 'unhydrated_cloud', uiView: 'PythonAcademyView / DashboardView' },
  { storageKey: 'studynest_python_practice_v2', domainKey: 'pythonPracticeProgress', label: 'Python Exercise Progress', supabaseTable: 'public.python_exercise_progress', hydrationStatus: 'unhydrated_cloud', uiView: 'PythonAcademyView' },
  { storageKey: 'studynest_python_saved_code_v2', domainKey: 'pythonSavedCode', label: 'Python Saved Draft Code', supabaseTable: 'public.python_exercise_progress (saved_code)', hydrationStatus: 'unhydrated_cloud', uiView: 'PythonAcademyView' },
  { storageKey: 'studynest_python_history_v2', domainKey: 'pythonPracticeHistory', label: 'Python Practice History', supabaseTable: 'public.python_practice_attempts', hydrationStatus: 'unhydrated_cloud', uiView: 'PythonAcademyView' },
  { storageKey: 'studynest_completed_videos_v2', domainKey: 'completedVideos', label: 'Completed Videos', supabaseTable: 'public.video_progress (is_completed)', hydrationStatus: 'unhydrated_cloud', uiView: 'VideoLearningView' },
  { storageKey: 'studynest_watch_later_videos_v2', domainKey: 'watchLaterVideos', label: 'Watch Later Videos', supabaseTable: 'public.video_progress (is_watch_later)', hydrationStatus: 'unhydrated_cloud', uiView: 'VideoLearningView' },
  { storageKey: 'studynest_recently_watched_videos_v1', domainKey: 'recentlyWatchedVideos', label: 'Recently Watched Videos', supabaseTable: 'public.video_progress (last_watched_at)', hydrationStatus: 'unhydrated_cloud', uiView: 'VideoLearningView / DashboardView' },
  { storageKey: 'studynest_custom_videos_v1', domainKey: 'customVideos', label: 'Custom Curated Videos', supabaseTable: 'public.custom_videos', hydrationStatus: 'unhydrated_cloud', uiView: 'VideoLearningView' },
  { storageKey: 'studynest_video_playlists_v1', domainKey: 'videoPlaylists', label: 'Video Playlists', supabaseTable: 'public.video_playlists', hydrationStatus: 'unhydrated_cloud', uiView: 'VideoLearningView' },
  { storageKey: 'studynest_video_bookmarks_v1', domainKey: 'videoBookmarks', label: 'Video Timestamp Bookmarks', supabaseTable: 'public.video_bookmarks', hydrationStatus: 'unhydrated_cloud', uiView: 'VideoLearningView' },
  { storageKey: 'studynest_custom_questions_v2', domainKey: 'customQuestions', label: 'Custom Exam Questions', supabaseTable: 'public.custom_questions', hydrationStatus: 'unhydrated_cloud', uiView: 'ExamPrepView' },
  { storageKey: 'studynest_mock_test_results_v2', domainKey: 'mockTestResults', label: 'Mock Test Results', supabaseTable: 'public.mock_test_results', hydrationStatus: 'unhydrated_cloud', uiView: 'ExamPrepView' },
  { storageKey: 'studynest_bookmarked_questions_v2', domainKey: 'bookmarkedQuestions', label: 'Bookmarked Exam Questions', supabaseTable: 'public.bookmarked_questions', hydrationStatus: 'unhydrated_cloud', uiView: 'ExamPrepView' },
  { storageKey: 'studynest_exam_checklist_v2', domainKey: 'examRevisionChecklist', label: 'Exam Revision Checklist', supabaseTable: 'public.exam_revision_items', hydrationStatus: 'unhydrated_cloud', uiView: 'ExamPrepView' },
  { storageKey: 'studynest_quiz_history_v2', domainKey: 'quizHistory', label: 'Quiz Attempt History', supabaseTable: 'public.quiz_history', hydrationStatus: 'unhydrated_cloud', uiView: 'QuizzesView' },
  { storageKey: 'studynest_daily_challenges_v1', domainKey: 'dailyChallenges', label: 'Daily Engineering Challenges', supabaseTable: 'public.daily_challenge_completions', hydrationStatus: 'unhydrated_cloud', uiView: 'DashboardView' },
  { storageKey: 'studynest_ai_conversations_v1', domainKey: 'aiConversations', label: 'AI Tutor Conversations', supabaseTable: 'public.ai_conversations + ai_messages', hydrationStatus: 'unhydrated_cloud', uiView: 'AIAssistantView' },

  // Device Preferences & Legacy Keys
  { storageKey: 'studynest_ai_active_chat_id_v1', domainKey: 'aiActiveChatId', label: 'Active AI Chat Selection', supabaseTable: 'None (Device session state)', hydrationStatus: 'device_only', uiView: 'AIAssistantView' },
  { storageKey: 'studynest_ai_settings_v1', domainKey: 'aiSettings', label: 'AI Tutor Preferences', supabaseTable: 'None (Device preference)', hydrationStatus: 'device_only', uiView: 'AIAssistantView' },
  { storageKey: 'studynest_custom_topics_v2', domainKey: 'legacyCustomTopics', label: 'Legacy Custom Topics (Superseded)', supabaseTable: 'Superseded by public.subject_topics', hydrationStatus: 'legacy_unused', uiView: 'None (Legacy key)' }
];

function isPlainObject(val) {
  return Boolean(val) && typeof val === 'object' && !Array.isArray(val);
}

function parseTsMs(value) {
  if (!value) return 0;
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  const ms = Date.parse(String(value));
  return Number.isFinite(ms) ? ms : 0;
}

/**
 * Reads a localStorage key strictly read-only without invoking storage.js default-synthesis fallbacks.
 */
export function readRawLocalStorageKey(storageKey, isRawString = false) {
  try {
    const raw = localStorage.getItem(storageKey);
    if (raw === null) {
      return { present: false, raw: null, parsed: null, parseError: null };
    }
    if (isRawString) {
      return { present: true, raw, parsed: raw, parseError: null };
    }
    const parsed = JSON.parse(raw);
    return { present: true, raw, parsed, parseError: null };
  } catch (err) {
    return { present: true, raw: null, parsed: null, parseError: err?.message || 'Corrupted JSON' };
  }
}

function readOfflineQueueLengthReadOnly(userId) {
  if (!userId) return 0;
  try {
    const raw = localStorage.getItem(`sagevanta_sync_queue_v1_${userId}`);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.length : 0;
  } catch {
    return 0;
  }
}

function makeEmptyDomainResult(entry, overrides = {}) {
  return {
    storageKey: entry.storageKey,
    domainKey: entry.domainKey,
    label: entry.label,
    supabaseTable: entry.supabaseTable,
    hydrationStatus: entry.hydrationStatus,
    uiView: entry.uiView,
    keyPresentInBrowser: false,
    localCount: 0,
    cloudCount: 0,
    safeToMigrateCount: 0,
    possibleDuplicateCount: 0,
    conflictCount: 0,
    invalidOrUnsupportedCount: 0,
    manualAttentionCount: 0,
    excludedSampleCount: 0,
    attentionItems: [],
    excludedSampleItems: [],
    ...overrides
  };
}

function classifyLocalItemsAgainstCloud({
  entry,
  localItems,
  cloudItems,
  validateItem = () => ({ ok: true }),
  getId = (x) => String(x?.id || ''),
  getNaturalKey = null,
  isDefaultSample = () => false,
  isExcludedSample = () => false,
  getExcludedReason = (x) => {
    const desc = [x?.subjectCode, x?.examType || x?.title].filter(Boolean).join(' — ');
    return `Built-in sample record${desc ? ` (${desc})` : ''} — excluded from migration; preserved locally`;
  },
  areEquivalent = null,
  getLocalTs = (x) => parseTsMs(x?._localUpdatedAt || x?.updatedAt || x?.createdAt),
  getCloudTs = (x) => parseTsMs(x?._cloudUpdatedAt || x?.updatedAt || x?.created_at || x?.recordedAt),
  allowContentUpdates = true
}) {
  const row = makeEmptyDomainResult(entry, {
    keyPresentInBrowser: true,
    localCount: localItems.length,
    cloudCount: cloudItems.length
  });

  const cloudById = new Map();
  const cloudNaturalSet = new Set();
  cloudItems.forEach((c) => {
    const id = getId(c);
    if (id) cloudById.set(id, c);
    if (getNaturalKey) {
      const nk = getNaturalKey(c);
      if (nk) cloudNaturalSet.add(nk);
    }
  });

  const seenLocalIds = new Set();
  const seenLocalNaturals = new Set();

  localItems.forEach((item, idx) => {
    const label = String(item?.title || item?.name || item?.topic || item?.testTitle || item?.id || `#${idx + 1}`).slice(0, 60);
    if (isExcludedSample(item)) {
      row.excludedSampleCount++;
      row.excludedSampleItems.push({
        category: 'excluded_sample',
        id: getId(item) || label,
        sampleLabel: String(item?.id || label).slice(0, 60),
        reason: getExcludedReason(item)
      });
      return;
    }

    const validRes = validateItem(item);
    if (!validRes.ok) {
      row.invalidOrUnsupportedCount++;
      row.manualAttentionCount++;
      row.attentionItems.push({ category: 'invalid', sampleLabel: label, reason: validRes.reason || 'Malformed record' });
      return;
    }

    const id = getId(item);
    const nk = getNaturalKey ? getNaturalKey(item) : null;

    if ((id && seenLocalIds.has(id)) || (nk && seenLocalNaturals.has(nk))) {
      row.possibleDuplicateCount++;
      row.manualAttentionCount++;
      row.attentionItems.push({ category: 'duplicate', sampleLabel: label, reason: 'Duplicate entry inside localStorage' });
      return;
    }
    if (id) seenLocalIds.add(id);
    if (nk) seenLocalNaturals.add(nk);

    const cloudMatch = id ? cloudById.get(id) : null;
    if (cloudMatch) {
      const sameContent = areEquivalent ? areEquivalent(item, cloudMatch) : true;
      if (sameContent || !allowContentUpdates) {
        row.possibleDuplicateCount++;
        return;
      }
      const lMs = getLocalTs(item);
      const cMs = getCloudTs(cloudMatch);
      row.conflictCount++;
      row.manualAttentionCount++;
      row.attentionItems.push({
        category: 'conflict',
        sampleLabel: label,
        reason:
          cMs >= lMs || !lMs
            ? 'Same ID exists in cloud with newer/competing data (cloud newer or local timestamp missing)'
            : 'Same ID modified both locally and in cloud — confirm before overwriting'
      });
      return;
    }

    if (nk && cloudNaturalSet.has(nk)) {
      row.possibleDuplicateCount++;
      row.manualAttentionCount++;
      row.attentionItems.push({
        category: 'duplicate',
        sampleLabel: label,
        reason: 'Possible duplicate: matches existing cloud record under a different ID'
      });
      return;
    }

    if (isDefaultSample(item)) {
      row.manualAttentionCount++;
      row.attentionItems.push({
        category: 'attention',
        sampleLabel: label,
        reason: 'Built-in sample/default record — confirm if you want to copy it to cloud'
      });
      return;
    }

    row.safeToMigrateCount++;
  });

  return row;
}

/**
 * Generates a complete, strictly READ-ONLY Phase 4C Migration Preparation Preview.
 * Never performs any INSERT, UPDATE, DELETE, UPSERT, or localStorage modification.
 */
export async function generateMigrationPreview({ currentUser = null } = {}) {
  const userId = currentUser?.id || null;
  let cloudCore = null;
  let cloudExt = null;
  let cloudConnected = false;
  let cloudError = '';

  if (userId) {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      cloudError = 'Device is offline. Showing local counts only; reconnect to compare against cloud records.';
    } else {
      try {
        [cloudCore, cloudExt] = await Promise.all([
          fetchUserCloudWorkspace(userId),
          fetchExtendedCloudDomains(userId)
        ]);
        cloudConnected = true;
      } catch (err) {
        cloudError = err?.message || 'Unable to query cloud records for comparison.';
      }
    }
  }

  const domainRows = [];
  const rawReads = {};
  LEGACY_STORAGE_REGISTRY.forEach((entry) => {
    rawReads[entry.storageKey] = readRawLocalStorageKey(
      entry.storageKey,
      entry.storageKey === 'studynest_ai_active_chat_id_v1'
    );
  });

  for (const entry of LEGACY_STORAGE_REGISTRY) {
    const read = rawReads[entry.storageKey];

    // If key has corrupted JSON
    if (read.parseError) {
      const r = makeEmptyDomainResult(entry, {
        keyPresentInBrowser: true,
        localCount: 1,
        invalidOrUnsupportedCount: 1,
        manualAttentionCount: 1,
        attentionItems: [{ category: 'invalid', sampleLabel: entry.storageKey, reason: `Corrupted JSON: ${read.parseError}` }]
      });
      domainRows.push(r);
      continue;
    }

    // Handle per-domain logic cleanly
    const val = read.parsed;

    if (entry.domainKey === 'profile') {
      const cloudProfRow = cloudCore?.profileRow || null;
      const cloudCount = cloudProfRow ? 1 : 0;
      if (!read.present) {
        domainRows.push(makeEmptyDomainResult(entry, { cloudCount }));
        continue;
      }
      if (!isPlainObject(val)) {
        domainRows.push(makeEmptyDomainResult(entry, {
          keyPresentInBrowser: true,
          localCount: 1,
          cloudCount,
          invalidOrUnsupportedCount: 1,
          manualAttentionCount: 1,
          attentionItems: [{ category: 'invalid', sampleLabel: 'Profile', reason: 'Expected object in studynest_profile_v2' }]
        }));
        continue;
      }
      const isLocalDefault =
        (!val.name || val.name === 'Engineering Student') &&
        (!val.college || val.college === 'Engineering Institute of Technology') &&
        !val.onboardingCompleted;
      const r = makeEmptyDomainResult(entry, {
        keyPresentInBrowser: true,
        localCount: 1,
        cloudCount
      });
      if (!cloudProfRow) {
        if (isLocalDefault) {
          r.manualAttentionCount = 1;
          r.attentionItems.push({ category: 'attention', sampleLabel: val.name || 'Default Profile', reason: 'Default un-onboarded profile placeholder' });
        } else {
          r.safeToMigrateCount = 1;
        }
      } else {
        const mappedCloud = mapCloudProfileToLocal(cloudProfRow, {});
        const sameMain =
          (mappedCloud?.name || '') === (val.name || '') &&
          (mappedCloud?.college || '') === (val.college || '') &&
          (mappedCloud?.branchId || '') === (val.branchId || '') &&
          (mappedCloud?.semester || '') === (val.semester || '');
        const isCloudDefault = !cloudProfRow.onboarding_completed && parseTsMs(cloudProfRow.updated_at) <= parseTsMs(cloudProfRow.created_at) + 2000;
        if (sameMain) {
          r.possibleDuplicateCount = 1;
        } else if (isCloudDefault && !isLocalDefault) {
          r.safeToMigrateCount = 1;
        } else {
          r.conflictCount = 1;
          r.manualAttentionCount = 1;
          r.attentionItems.push({
            category: 'conflict',
            sampleLabel: `${val.name || 'Local'} vs ${cloudProfRow.full_name || 'Cloud'}`,
            reason: 'Local and cloud profiles differ; review before replacing profile fields'
          });
        }
      }
      domainRows.push(r);
      continue;
    }

    if (entry.domainKey === 'customSubjects') {
      const localList = Array.isArray(val) ? val : [];
      const cloudList = cloudCore?.customSubjects || [];
      if (!read.present) {
        domainRows.push(makeEmptyDomainResult(entry, { cloudCount: cloudList.length }));
        continue;
      }
      domainRows.push(
        classifyLocalItemsAgainstCloud({
          entry,
          localItems: localList,
          cloudItems: cloudList,
          validateItem: (s) => (isPlainObject(s) && (s.title || s.code) ? { ok: true } : { ok: false, reason: 'Missing title or code' }),
          getNaturalKey: (s) => `${String(s.code || '').trim().toLowerCase()}::${String(s.title || '').trim().toLowerCase()}::${parseSemesterNumber(s.semester)}`,
          areEquivalent: (l, c) =>
            String(l.title || '') === String(c.title || '') &&
            String(l.code || '') === String(c.code || '') &&
            Number(l.credits ?? 4) === Number(c.credits ?? 4) &&
            (l.units?.length || 0) === (c.units?.length || 0)
        })
      );
      continue;
    }

    if (entry.domainKey === 'subjectOverrides') {
      const localEntries = isPlainObject(val) ? Object.entries(val).map(([id, patch]) => ({ id, ...(isPlainObject(patch) ? patch : {}) })) : [];
      const cloudEntries = Object.entries(cloudCore?.subjectOverrides || {}).map(([id, patch]) => ({ id, ...patch }));
      if (!read.present) {
        domainRows.push(makeEmptyDomainResult(entry, { cloudCount: cloudEntries.length }));
        continue;
      }
      domainRows.push(
        classifyLocalItemsAgainstCloud({
          entry,
          localItems: localEntries,
          cloudItems: cloudEntries,
          validateItem: (o) => (o.id ? { ok: true } : { ok: false, reason: 'Missing subject key' }),
          areEquivalent: (l, c) => String(l.title || '') === String(c.title || '') && String(l.description || '') === String(c.description || '')
        })
      );
      continue;
    }

    if (entry.domainKey === 'completedTopics') {
      const localTopicPairs = [];
      if (isPlainObject(val)) {
        Object.entries(val).forEach(([subKey, arr]) => {
          if (Array.isArray(arr)) {
            arr.forEach((topicKey) => {
              if (topicKey) localTopicPairs.push({ id: `${subKey}::${topicKey}`, title: `${subKey} / ${topicKey}` });
            });
          }
        });
      }
      const cloudTopicPairs = Object.entries(cloudCore?.completedTopicMeta || {})
        .filter(([, meta]) => meta.completed)
        .map(([id]) => ({ id }));
      if (!read.present) {
        domainRows.push(makeEmptyDomainResult(entry, { cloudCount: cloudTopicPairs.length }));
        continue;
      }
      domainRows.push(
        classifyLocalItemsAgainstCloud({
          entry,
          localItems: localTopicPairs,
          cloudItems: cloudTopicPairs,
          allowContentUpdates: false
        })
      );
      continue;
    }

    if (entry.domainKey === 'assignments') {
      const localList = Array.isArray(val) ? val : [];
      const cloudList = cloudCore?.assignments || [];
      if (!read.present) {
        domainRows.push(makeEmptyDomainResult(entry, { cloudCount: cloudList.length }));
        continue;
      }
      domainRows.push(
        classifyLocalItemsAgainstCloud({
          entry,
          localItems: localList,
          cloudItems: cloudList,
          validateItem: (a) => (isPlainObject(a) && String(a.title || '').trim() ? { ok: true } : { ok: false, reason: 'Missing assignment title' }),
          getNaturalKey: (a) => `${String(a.title || '').trim().toLowerCase()}::${String(a.subjectCode || '').trim().toLowerCase()}::${a.dueDate || ''}`,
          areEquivalent: (l, c) => String(l.title || '') === String(c.title || '') && String(l.status || 'Pending') === String(c.status || 'Pending') && String(l.dueDate || '') === String(c.dueDate || '')
        })
      );
      continue;
    }

    if (entry.domainKey === 'tasks') {
      const localList = Array.isArray(val) ? val : [];
      const cloudList = cloudCore?.tasks || [];
      if (!read.present) {
        domainRows.push(makeEmptyDomainResult(entry, { cloudCount: cloudList.length }));
        continue;
      }
      domainRows.push(
        classifyLocalItemsAgainstCloud({
          entry,
          localItems: localList,
          cloudItems: cloudList,
          validateItem: (t) => (isPlainObject(t) && String(t.title || '').trim() ? { ok: true } : { ok: false, reason: 'Missing task title' }),
          getNaturalKey: (t) => `${String(t.title || '').trim().toLowerCase()}::${t.dueDate || ''}`,
          areEquivalent: (l, c) => String(l.title || '') === String(c.title || '') && Boolean(l.completed) === Boolean(c.completed)
        })
      );
      continue;
    }

    if (entry.domainKey === 'todayChecklist') {
      const localList = Array.isArray(val) ? val : [];
      const cloudList = cloudExt?.todayChecklist || [];
      if (!read.present) {
        domainRows.push(makeEmptyDomainResult(entry, { cloudCount: cloudList.length }));
        continue;
      }
      domainRows.push(
        classifyLocalItemsAgainstCloud({
          entry,
          localItems: localList,
          cloudItems: cloudList,
          validateItem: (t) => (isPlainObject(t) && String(t.title || '').trim() ? { ok: true } : { ok: false, reason: 'Missing checklist item title' }),
          getNaturalKey: (t) => `${String(t.title || '').trim().toLowerCase()}::${t.dueDate || ''}`,
          areEquivalent: (l, c) => String(l.title || '') === String(c.title || '') && Boolean(l.completed) === Boolean(c.completed)
        })
      );
      continue;
    }

    if (entry.domainKey === 'studySessions') {
      const localList = Array.isArray(val) ? val : [];
      const cloudList = cloudCore?.studySessions || [];
      if (!read.present) {
        domainRows.push(makeEmptyDomainResult(entry, { cloudCount: cloudList.length }));
        continue;
      }
      domainRows.push(
        classifyLocalItemsAgainstCloud({
          entry,
          localItems: localList,
          cloudItems: cloudList,
          validateItem: (s) => (isPlainObject(s) && Number(s.minutes) > 0 && Number(s.minutes) <= 1440 ? { ok: true } : { ok: false, reason: 'Invalid session minutes' }),
          getNaturalKey: (s) => `${s.date || ''}::${s.minutes}::${String(s.subject || '').trim().toLowerCase()}::${String(s.topic || '').trim().toLowerCase()}`,
          allowContentUpdates: false
        })
      );
      continue;
    }

    if (entry.domainKey === 'notes') {
      const localList = Array.isArray(val) ? val : [];
      const cloudList = cloudCore?.notes || [];
      if (!read.present) {
        domainRows.push(makeEmptyDomainResult(entry, { cloudCount: cloudList.length }));
        continue;
      }
      domainRows.push(
        classifyLocalItemsAgainstCloud({
          entry,
          localItems: localList,
          cloudItems: cloudList,
          validateItem: (n) => (isPlainObject(n) && (String(n.title || '').trim() || String(n.content || '').trim()) ? { ok: true } : { ok: false, reason: 'Note missing both title and content' }),
          getNaturalKey: (n) => `${String(n.title || '').trim().toLowerCase()}::${String(n.subjectCode || '').trim().toLowerCase()}::${String(n.content || '').slice(0, 120)}`,
          areEquivalent: (l, c) => String(l.title || '') === String(c.title || '') && String(l.content || '') === String(c.content || '')
        })
      );
      continue;
    }

    if (entry.domainKey === 'noteFolders') {
      const localList = Array.isArray(val) ? val : [];
      const cloudList = cloudCore?.noteFolders || [];
      if (!read.present) {
        domainRows.push(makeEmptyDomainResult(entry, { cloudCount: cloudList.length }));
        continue;
      }
      domainRows.push(
        classifyLocalItemsAgainstCloud({
          entry,
          localItems: localList,
          cloudItems: cloudList,
          validateItem: (f) => (isPlainObject(f) && String(f.name || '').trim() ? { ok: true } : { ok: false, reason: 'Missing folder name' }),
          getNaturalKey: (f) => String(f.name || '').trim().toLowerCase(),
          areEquivalent: (l, c) => String(l.name || '') === String(c.name || '')
        })
      );
      continue;
    }

    if (entry.domainKey === 'recentNoteIds' || entry.domainKey === 'revisedNoteIds') {
      const localIds = Array.isArray(val) ? Array.from(new Set(val.filter(Boolean).map(String))) : [];
      const cloudMatched = (cloudCore?.notes || []).filter((n) =>
        entry.domainKey === 'revisedNoteIds' ? Boolean(n.isRevised) : Boolean(n.lastViewedAt)
      );
      if (!read.present) {
        domainRows.push(makeEmptyDomainResult(entry, { cloudCount: cloudMatched.length }));
        continue;
      }
      const cloudNoteIds = new Set((cloudCore?.notes || []).map((n) => n.id));
      const localNotesPresent = Array.isArray(rawReads['studynest_notes_v2']?.parsed)
        ? new Set(rawReads['studynest_notes_v2'].parsed.map((n) => n?.id))
        : new Set();
      const cloudFlaggedIds = new Set(cloudMatched.map((n) => n.id));
      const r = makeEmptyDomainResult(entry, {
        keyPresentInBrowser: true,
        localCount: localIds.length,
        cloudCount: cloudFlaggedIds.size
      });
      localIds.forEach((id) => {
        if (cloudFlaggedIds.has(id)) {
          r.possibleDuplicateCount++;
        } else if (cloudNoteIds.has(id) || localNotesPresent.has(id)) {
          r.safeToMigrateCount++;
        } else {
          r.manualAttentionCount++;
          r.attentionItems.push({ category: 'attention', sampleLabel: id, reason: 'References a note ID not found in local or cloud notes' });
        }
      });
      domainRows.push(r);
      continue;
    }

    if (entry.domainKey === 'plannedSessions') {
      const localList = Array.isArray(val) ? val : [];
      const cloudList = cloudExt?.plannedSessions || [];
      if (!read.present) {
        domainRows.push(makeEmptyDomainResult(entry, { cloudCount: cloudList.length }));
        continue;
      }
      domainRows.push(
        classifyLocalItemsAgainstCloud({
          entry,
          localItems: localList,
          cloudItems: cloudList,
          validateItem: (p) => (isPlainObject(p) && String(p.topic || '').trim() && /^\d{4}-\d{2}-\d{2}$/.test(p.date || '') ? { ok: true } : { ok: false, reason: 'Invalid topic or YYYY-MM-DD date' }),
          getNaturalKey: (p) => `${p.date}::${String(p.topic || '').trim().toLowerCase()}::${p.startTime || ''}`,
          isExcludedSample: isBuiltInSamplePlannedSession,
          getExcludedReason: (p) => {
            const desc = [p?.subjectCode, p?.topic].filter(Boolean).join(' — ');
            return `Built-in sample planned session${desc ? ` (${desc})` : ''} — excluded from migration; preserved locally`;
          },
          areEquivalent: (l, c) => String(l.topic || '') === String(c.topic || '') && Boolean(l.completed) === Boolean(c.completed)
        })
      );
      continue;
    }

    if (entry.domainKey === 'upcomingExams') {
      const localList = Array.isArray(val) ? val : [];
      const cloudList = cloudExt?.upcomingExams || [];
      if (!read.present) {
        domainRows.push(makeEmptyDomainResult(entry, { cloudCount: cloudList.length }));
        continue;
      }
      domainRows.push(
        classifyLocalItemsAgainstCloud({
          entry,
          localItems: localList,
          cloudItems: cloudList,
          validateItem: (e) => (isPlainObject(e) && /^\d{4}-\d{2}-\d{2}$/.test(e.date || '') ? { ok: true } : { ok: false, reason: 'Invalid YYYY-MM-DD exam date' }),
          getNaturalKey: (e) => `${e.date}::${String(e.subjectCode || '').trim().toLowerCase()}::${String(e.examType || e.title || '').trim().toLowerCase()}`,
          isExcludedSample: isBuiltInSampleExam,
          areEquivalent: (l, c) => String(l.examType || l.title || '') === String(c.examType || c.title || '') && String(l.date || '') === String(c.date || '')
        })
      );
      continue;
    }

    if (entry.domainKey === 'pythonCompletedLessons') {
      const localIds = Array.isArray(val) ? val : [];
      const cloudIds = (cloudExt?.pythonCompletedLessons || []).map((id) => ({ id }));
      if (!read.present) {
        domainRows.push(makeEmptyDomainResult(entry, { cloudCount: cloudIds.length }));
        continue;
      }
      domainRows.push(
        classifyLocalItemsAgainstCloud({
          entry,
          localItems: localIds.map((id) => ({ id: String(id), title: String(id) })),
          cloudItems: cloudIds,
          validateItem: (x) => (VALID_PYTHON_MODULE_IDS.has(x.id) ? { ok: true } : { ok: false, reason: `Unknown Python module ID "${x.id}"` }),
          allowContentUpdates: false
        })
      );
      continue;
    }

    if (entry.domainKey === 'pythonPracticeProgress' || entry.domainKey === 'pythonSavedCode') {
      const localEntries = isPlainObject(val)
        ? Object.entries(val).map(([id, data]) => ({ id, data, title: id }))
        : [];
      const cloudMap = entry.domainKey === 'pythonSavedCode' ? cloudExt?.pythonSavedCode || {} : cloudExt?.pythonPracticeProgress || {};
      const cloudEntries = Object.entries(cloudMap).map(([id, data]) => ({ id, data }));
      if (!read.present) {
        domainRows.push(makeEmptyDomainResult(entry, { cloudCount: cloudEntries.length }));
        continue;
      }
      domainRows.push(
        classifyLocalItemsAgainstCloud({
          entry,
          localItems: localEntries,
          cloudItems: cloudEntries,
          areEquivalent: (l, c) => JSON.stringify(l.data) === JSON.stringify(c.data),
          getLocalTs: (x) => parseTsMs(x?.data?.updatedAt || x?.data?.solvedAt),
          getCloudTs: (x) => parseTsMs(x?.data?.updatedAt || x?.data?.solvedAt)
        })
      );
      continue;
    }

    if (entry.domainKey === 'pythonPracticeHistory') {
      const localList = Array.isArray(val) ? val : [];
      const cloudList = cloudExt?.pythonPracticeHistory || [];
      if (!read.present) {
        domainRows.push(makeEmptyDomainResult(entry, { cloudCount: cloudList.length }));
        continue;
      }
      domainRows.push(
        classifyLocalItemsAgainstCloud({
          entry,
          localItems: localList,
          cloudItems: cloudList,
          validateItem: (h) => (isPlainObject(h) && h.exerciseId ? { ok: true } : { ok: false, reason: 'Missing exerciseId' }),
          allowContentUpdates: false
        })
      );
      continue;
    }

    if (entry.domainKey === 'completedVideos' || entry.domainKey === 'watchLaterVideos') {
      const localIds = Array.isArray(val) ? val.map((id) => ({ id: String(id), title: String(id) })) : [];
      const cloudArr = entry.domainKey === 'completedVideos' ? cloudExt?.completedVideos || [] : cloudExt?.watchLaterVideos || [];
      if (!read.present) {
        domainRows.push(makeEmptyDomainResult(entry, { cloudCount: cloudArr.length }));
        continue;
      }
      domainRows.push(
        classifyLocalItemsAgainstCloud({
          entry,
          localItems: localIds,
          cloudItems: cloudArr.map((id) => ({ id })),
          allowContentUpdates: false
        })
      );
      continue;
    }

    if (entry.domainKey === 'recentlyWatchedVideos') {
      const localList = Array.isArray(val) ? val.map((v) => ({ ...v, id: v?.videoId, title: v?.title || v?.videoId })) : [];
      const cloudList = (cloudExt?.recentlyWatchedVideos || []).map((v) => ({ ...v, id: v.videoId }));
      if (!read.present) {
        domainRows.push(makeEmptyDomainResult(entry, { cloudCount: cloudList.length }));
        continue;
      }
      domainRows.push(
        classifyLocalItemsAgainstCloud({
          entry,
          localItems: localList,
          cloudItems: cloudList,
          validateItem: (v) => (isPlainObject(v) && v.videoId ? { ok: true } : { ok: false, reason: 'Missing videoId' }),
          getLocalTs: (v) => parseTsMs(v.watchedAt),
          getCloudTs: (v) => parseTsMs(v.watchedAt),
          areEquivalent: (l, c) => String(l.watchedAt || '') === String(c.watchedAt || '') && Number(l.progressSeconds ?? 0) === Number(c.progressSeconds ?? 0)
        })
      );
      continue;
    }

    if (entry.domainKey === 'customVideos') {
      const localList = Array.isArray(val) ? val : [];
      const cloudList = cloudExt?.customVideos || [];
      if (!read.present) {
        domainRows.push(makeEmptyDomainResult(entry, { cloudCount: cloudList.length }));
        continue;
      }
      domainRows.push(
        classifyLocalItemsAgainstCloud({
          entry,
          localItems: localList,
          cloudItems: cloudList,
          validateItem: (v) => (isPlainObject(v) && v.title && v.youtubeId ? { ok: true } : { ok: false, reason: 'Missing title or youtubeId' }),
          getNaturalKey: (v) => String(v.youtubeId || '').trim(),
          areEquivalent: (l, c) => String(l.title || '') === String(c.title || '')
        })
      );
      continue;
    }

    if (entry.domainKey === 'videoPlaylists') {
      const localList = Array.isArray(val) ? val : [];
      const cloudList = cloudExt?.videoPlaylists || [];
      if (!read.present) {
        domainRows.push(makeEmptyDomainResult(entry, { cloudCount: cloudList.length }));
        continue;
      }
      domainRows.push(
        classifyLocalItemsAgainstCloud({
          entry,
          localItems: localList,
          cloudItems: cloudList,
          validateItem: (p) => (isPlainObject(p) && p.title ? { ok: true } : { ok: false, reason: 'Missing playlist title' }),
          isExcludedSample: isBuiltInSamplePlaylist,
          getExcludedReason: (p) => {
            const desc = p?.title ? ` (${p.title})` : '';
            return `Built-in course playlist${desc} — excluded from migration; preserved locally`;
          },
          areEquivalent: (l, c) => JSON.stringify(l.videoIds || []) === JSON.stringify(c.videoIds || []) && String(l.title || '') === String(c.title || '')
        })
      );
      continue;
    }

    if (entry.domainKey === 'videoBookmarks') {
      const localList = Array.isArray(val) ? val : [];
      const cloudList = cloudExt?.videoBookmarks || [];
      if (!read.present) {
        domainRows.push(makeEmptyDomainResult(entry, { cloudCount: cloudList.length }));
        continue;
      }
      domainRows.push(
        classifyLocalItemsAgainstCloud({
          entry,
          localItems: localList,
          cloudItems: cloudList,
          validateItem: (b) => (isPlainObject(b) && b.videoId ? { ok: true } : { ok: false, reason: 'Missing videoId' }),
          getNaturalKey: (b) => `${b.videoId}::${Number(b.seconds ?? 0)}::${String(b.note || '').trim().toLowerCase()}`,
          areEquivalent: (l, c) => String(l.note || '') === String(c.note || '')
        })
      );
      continue;
    }

    if (entry.domainKey === 'customQuestions') {
      const localList = Array.isArray(val) ? val : [];
      const cloudList = cloudExt?.customQuestions || [];
      if (!read.present) {
        domainRows.push(makeEmptyDomainResult(entry, { cloudCount: cloudList.length }));
        continue;
      }
      domainRows.push(
        classifyLocalItemsAgainstCloud({
          entry,
          localItems: localList,
          cloudItems: cloudList,
          validateItem: (q) => (isPlainObject(q) && q.question && Array.isArray(q.options) ? { ok: true } : { ok: false, reason: 'Missing question text or options array' }),
          areEquivalent: (l, c) => String(l.question || '') === String(c.question || '')
        })
      );
      continue;
    }

    if (entry.domainKey === 'mockTestResults') {
      const localList = Array.isArray(val) ? val : [];
      const cloudList = cloudExt?.mockTestResults || [];
      if (!read.present) {
        domainRows.push(makeEmptyDomainResult(entry, { cloudCount: cloudList.length }));
        continue;
      }
      domainRows.push(
        classifyLocalItemsAgainstCloud({
          entry,
          localItems: localList,
          cloudItems: cloudList,
          validateItem: (r) => (isPlainObject(r) && r.testTitle && Number(r.totalQuestions) > 0 ? { ok: true } : { ok: false, reason: 'Invalid testTitle or totalQuestions' }),
          allowContentUpdates: false
        })
      );
      continue;
    }

    if (entry.domainKey === 'bookmarkedQuestions') {
      const localList = Array.isArray(val) ? val.map((id) => ({ id: String(id), title: String(id) })) : [];
      const cloudList = (cloudExt?.bookmarkedQuestions || []).map((id) => ({ id }));
      if (!read.present) {
        domainRows.push(makeEmptyDomainResult(entry, { cloudCount: cloudList.length }));
        continue;
      }
      domainRows.push(
        classifyLocalItemsAgainstCloud({
          entry,
          localItems: localList,
          cloudItems: cloudList,
          allowContentUpdates: false
        })
      );
      continue;
    }

    if (entry.domainKey === 'examRevisionChecklist') {
      const localList = Array.isArray(val) ? val : [];
      const cloudList = cloudExt?.examRevisionChecklist || [];
      if (!read.present) {
        domainRows.push(makeEmptyDomainResult(entry, { cloudCount: cloudList.length }));
        continue;
      }
      domainRows.push(
        classifyLocalItemsAgainstCloud({
          entry,
          localItems: localList,
          cloudItems: cloudList,
          validateItem: (i) => (isPlainObject(i) && String(i.text || '').trim() ? { ok: true } : { ok: false, reason: 'Missing checklist text' }),
          getNaturalKey: (i) => `${String(i.subjectCode || 'GENERAL').toLowerCase()}::${String(i.text || '').trim().toLowerCase()}`,
          areEquivalent: (l, c) => String(l.text || '') === String(c.text || '') && Boolean(l.completed) === Boolean(c.completed)
        })
      );
      continue;
    }

    if (entry.domainKey === 'quizHistory') {
      const localList = Array.isArray(val) ? val : [];
      const cloudList = cloudExt?.quizHistory || [];
      if (!read.present) {
        domainRows.push(makeEmptyDomainResult(entry, { cloudCount: cloudList.length }));
        continue;
      }
      domainRows.push(
        classifyLocalItemsAgainstCloud({
          entry,
          localItems: localList,
          cloudItems: cloudList,
          validateItem: (q) => (isPlainObject(q) && Number(q.total) > 0 ? { ok: true } : { ok: false, reason: 'Invalid quiz total' }),
          allowContentUpdates: false
        })
      );
      continue;
    }

    if (entry.domainKey === 'dailyChallenges') {
      const localList = isPlainObject(val)
        ? Object.entries(val).map(([id, data]) => ({ id, title: id, ...(isPlainObject(data) ? data : {}) }))
        : [];
      const cloudList = Object.entries(cloudExt?.dailyChallenges || {}).map(([id, data]) => ({ id, ...data }));
      if (!read.present) {
        domainRows.push(makeEmptyDomainResult(entry, { cloudCount: cloudList.length }));
        continue;
      }
      domainRows.push(
        classifyLocalItemsAgainstCloud({
          entry,
          localItems: localList,
          cloudItems: cloudList,
          areEquivalent: (l, c) => Number(l.optionChosen) === Number(c.optionChosen)
        })
      );
      continue;
    }

    if (entry.domainKey === 'aiConversations') {
      const localList = Array.isArray(val) ? val : [];
      const cloudList = cloudExt?.aiConversations || [];
      if (!read.present) {
        domainRows.push(makeEmptyDomainResult(entry, { cloudCount: cloudList.length }));
        continue;
      }
      domainRows.push(
        classifyLocalItemsAgainstCloud({
          entry,
          localItems: localList,
          cloudItems: cloudList,
          validateItem: (c) => (isPlainObject(c) ? { ok: true } : { ok: false, reason: 'Conversation entry is not an object' }),
          getNaturalKey: (c) => `${String(c.title || '').trim().toLowerCase()}::${String(c.subjectCode || '').trim().toLowerCase()}`,
          areEquivalent: (l, c) => (l.messages?.length || 0) === (c.messages?.length || 0) && String(l.title || '') === String(c.title || '')
        })
      );
      continue;
    }

    // Device preference or unused legacy keys (aiActiveChatId, aiSettings, legacyCustomTopics)
    if (entry.hydrationStatus === 'device_only') {
      domainRows.push(
        makeEmptyDomainResult(entry, {
          keyPresentInBrowser: read.present,
          localCount: read.present ? 1 : 0,
          cloudCount: 0
        })
      );
      continue;
    }

    // legacy_unused (studynest_custom_topics_v2)
    const legacyCount = Array.isArray(val) ? val.length : isPlainObject(val) ? Object.keys(val).length : read.present ? 1 : 0;
    const legacyRow = makeEmptyDomainResult(entry, {
      keyPresentInBrowser: read.present,
      localCount: legacyCount,
      cloudCount: 0,
      invalidOrUnsupportedCount: legacyCount,
      manualAttentionCount: legacyCount
    });
    if (legacyCount > 0) {
      legacyRow.attentionItems.push({
        category: 'invalid',
        sampleLabel: entry.storageKey,
        reason: 'Deprecated key superseded by subject_topics; requires manual review if non-empty'
      });
    }
    domainRows.push(legacyRow);
  }

  const unhydratedCloudDomains = domainRows
    .filter((r) => r.hydrationStatus === 'unhydrated_cloud')
    .map((r) => ({
      label: r.label,
      storageKey: r.storageKey,
      supabaseTable: r.supabaseTable,
      uiView: r.uiView,
      localCount: r.localCount,
      cloudCount: r.cloudCount,
      hasCloudDataNotHydratedInView: r.cloudCount > 0
    }));

  const totals = domainRows.reduce(
    (acc, r) => ({
      totalKeysInspected: acc.totalKeysInspected + 1,
      keysPresentInBrowser: acc.keysPresentInBrowser + (r.keyPresentInBrowser ? 1 : 0),
      totalLocalRecords: acc.totalLocalRecords + r.localCount,
      totalCloudRecords: acc.totalCloudRecords + r.cloudCount,
      totalSafeToMigrate: acc.totalSafeToMigrate + r.safeToMigrateCount,
      totalPossibleDuplicates: acc.totalPossibleDuplicates + r.possibleDuplicateCount,
      totalConflicts: acc.totalConflicts + r.conflictCount,
      totalInvalidOrUnsupported: acc.totalInvalidOrUnsupported + r.invalidOrUnsupportedCount,
      totalManualAttention: acc.totalManualAttention + r.manualAttentionCount,
      totalExcludedSamples: acc.totalExcludedSamples + (r.excludedSampleCount || 0),
      unhydratedDomainCount: acc.unhydratedDomainCount + (r.hydrationStatus === 'unhydrated_cloud' ? 1 : 0),
      unhydratedDomainsWithCloudData: acc.unhydratedDomainsWithCloudData + (r.hydrationStatus === 'unhydrated_cloud' && r.cloudCount > 0 ? 1 : 0),
      offlineQueueCount: acc.offlineQueueCount
    }),
    {
      totalKeysInspected: 0,
      keysPresentInBrowser: 0,
      totalLocalRecords: 0,
      totalCloudRecords: 0,
      totalSafeToMigrate: 0,
      totalPossibleDuplicates: 0,
      totalConflicts: 0,
      totalInvalidOrUnsupported: 0,
      totalManualAttention: 0,
      totalExcludedSamples: 0,
      unhydratedDomainCount: 0,
      unhydratedDomainsWithCloudData: 0,
      offlineQueueCount: readOfflineQueueLengthReadOnly(userId)
    }
  );

  return {
    previewOnly: true,
    generatedAt: new Date().toISOString(),
    targetUserId: userId,
    cloudConnected,
    cloudError,
    totals,
    domainRows,
    unhydratedCloudDomains
  };
}
