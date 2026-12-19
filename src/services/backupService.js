import { supabase, isSupabaseConfigured } from './supabaseClient';
import {
  getProfile,
  getCompletedTopics,
  getPythonCompletedLessons,
  getTasks,
  getNotes,
  getQuizHistory,
  getStudySessions,
  getPlannedSessions,
  getUpcomingExams,
  getAssignments,
  getPythonPracticeProgress,
  getPythonPracticeHistory,
  getCompletedVideos,
  getWatchLaterVideos,
  getRecentlyWatchedVideos,
  getCustomVideos,
  getVideoPlaylists,
  getVideoBookmarks,
  getCustomFolders,
  getRecentNoteIds,
  getRevisedNoteIds,
  getCustomQuestions,
  getMockTestResults,
  getBookmarkedQuestions,
  getExamRevisionChecklist,
  getAIConversations,
  getCustomSubjects,
  getSubjectOverrides,
  getDailyChallengeCompletions
} from './storage';
import { getStoredTasks } from '../data/tasksData';
import {
  fetchUserCloudWorkspace,
  mapCloudProfileToLocal,
  mapLocalProfileToCloudRow
} from './cloudSyncService';
import { parseSemesterNumber } from '../data/curriculumData';

export const BACKUP_FORMAT_VERSION = 'sagevanta-backup-v1';

const OWNERSHIP_FIELDS = [
  'student_id',
  'user_id',
  'owner_id',
  'studentId',
  'userId',
  'ownerId',
  '_syncOrigin',
  '_cloudUpdatedAt',
  '_localUpdatedAt'
];

const FORBIDDEN_SECRET_KEYS = [
  'service_role',
  'SUPABASE_SERVICE_ROLE_KEY',
  'GEMINI_API_KEY',
  'access_token',
  'refresh_token'
];

const VALID_PYTHON_MODULE_IDS = new Set(
  Array.from({ length: 15 }, (_, idx) => `py-mod-${idx + 1}`)
);

function isPlainObject(val) {
  return Boolean(val) && typeof val === 'object' && !Array.isArray(val);
}

function parseTsMs(value) {
  if (!value) return 0;
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  const ms = Date.parse(String(value));
  return Number.isFinite(ms) ? ms : 0;
}

function normalizeNullableFk(val) {
  if (typeof val !== 'string') return null;
  const trimmed = val.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function normalizeDateStr(val) {
  if (typeof val !== 'string') return null;
  const trimmed = val.trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(trimmed) ? trimmed : null;
}

function clampMinutes(mins) {
  const n = Number.parseInt(mins, 10);
  if (!Number.isFinite(n) || n < 1) return null;
  return Math.min(1440, n);
}

function stripUntrustedOwnershipFields(value) {
  if (Array.isArray(value)) {
    return value.map((item) => stripUntrustedOwnershipFields(item));
  }
  if (!isPlainObject(value)) {
    return value;
  }
  const clean = {};
  Object.entries(value).forEach(([key, val]) => {
    if (OWNERSHIP_FIELDS.includes(key)) return;
    if (FORBIDDEN_SECRET_KEYS.includes(key)) return;
    clean[key] = stripUntrustedOwnershipFields(val);
  });
  return clean;
}

function containsForbiddenSecretKeys(obj, depth = 0) {
  if (depth > 4 || !isPlainObject(obj)) return false;
  for (const [k, v] of Object.entries(obj)) {
    if (FORBIDDEN_SECRET_KEYS.includes(k)) return true;
    if (isPlainObject(v) && containsForbiddenSecretKeys(v, depth + 1)) return true;
  }
  return false;
}

function extractTopLevelOwnerIds(parsed) {
  const candidates = [];
  if (isPlainObject(parsed?.sourceAccount) && parsed.sourceAccount.userId) {
    candidates.push(String(parsed.sourceAccount.userId).trim());
  }
  ['studentId', 'student_id', 'userId', 'user_id', 'ownerId', 'owner_id'].forEach((key) => {
    if (parsed?.[key]) {
      candidates.push(String(parsed[key]).trim());
    }
  });
  return candidates.filter(Boolean);
}

function mergeByIdForExport(primary = [], secondary = []) {
  const map = new Map();
  secondary.forEach((item) => {
    if (item?.id) map.set(String(item.id), stripUntrustedOwnershipFields(item));
  });
  primary.forEach((item) => {
    if (item?.id) map.set(String(item.id), stripUntrustedOwnershipFields(item));
  });
  return Array.from(map.values());
}

/**
 * Merges local and cloud dictionary entries by key using timestamps when available.
 * Older cloud entries never overwrite newer local entries; missing/ambiguous timestamps
 * preserve the existing cloud-precedence fallback without inventing timestamps.
 */
function mergeTimestampedMapsForExport(
  localMap = {},
  cloudMap = {},
  getTs = (entry) => parseTsMs(entry?.updatedAt)
) {
  const merged = {};
  const safeLocal = isPlainObject(localMap) ? localMap : {};
  const safeCloud = isPlainObject(cloudMap) ? cloudMap : {};
  const allKeys = new Set([...Object.keys(safeLocal), ...Object.keys(safeCloud)]);

  allKeys.forEach((key) => {
    const hasLocal = Object.prototype.hasOwnProperty.call(safeLocal, key);
    const hasCloud = Object.prototype.hasOwnProperty.call(safeCloud, key);
    if (hasLocal && !hasCloud) {
      merged[key] = stripUntrustedOwnershipFields(safeLocal[key]);
      return;
    }
    if (!hasLocal && hasCloud) {
      merged[key] = stripUntrustedOwnershipFields(safeCloud[key]);
      return;
    }

    const localVal = safeLocal[key];
    const cloudVal = safeCloud[key];
    const localMs = getTs(localVal);
    const cloudMs = getTs(cloudVal);
    const winner = localMs > 0 && (cloudMs === 0 || localMs > cloudMs) ? localVal : cloudVal;
    merged[key] = stripUntrustedOwnershipFields(winner);
  });

  return merged;
}

/**
 * Merges recentlyWatchedVideos by videoId using watchedAt timestamps so older cloud data
 * cannot overwrite newer local watch history. Missing timestamps preserve existing fallback order.
 */
function mergeRecentlyWatchedForExport(localList = [], cloudList = []) {
  const byVideoId = new Map();
  (Array.isArray(localList) ? localList : []).forEach((v) => {
    if (!v?.videoId) return;
    byVideoId.set(v.videoId, stripUntrustedOwnershipFields(v));
  });

  (Array.isArray(cloudList) ? cloudList : []).forEach((cloudItem) => {
    if (!cloudItem?.videoId) return;
    const cleanCloud = stripUntrustedOwnershipFields(cloudItem);
    const localItem = byVideoId.get(cloudItem.videoId);
    if (!localItem) {
      byVideoId.set(cloudItem.videoId, cleanCloud);
      return;
    }
    const localMs = parseTsMs(localItem.watchedAt || localItem.updatedAt);
    const cloudMs = parseTsMs(cleanCloud.watchedAt || cleanCloud.updatedAt);
    if (localMs > 0 && (cloudMs === 0 || localMs > cloudMs)) {
      return;
    }
    byVideoId.set(cloudItem.videoId, cleanCloud);
  });

  return Array.from(byVideoId.values()).sort(
    (a, b) => parseTsMs(b.watchedAt || b.updatedAt) - parseTsMs(a.watchedAt || a.updatedAt)
  );
}

function countDomainItems(domains) {
  const topicCount = Object.values(domains.completedTopics || {}).reduce(
    (sum, arr) => sum + (Array.isArray(arr) ? arr.length : 0),
    0
  );
  return {
    profile: domains.profile ? 1 : 0,
    customSubjects: (domains.customSubjects || []).length,
    subjectOverrides: Object.keys(domains.subjectOverrides || {}).length,
    completedTopics: topicCount,
    assignments: (domains.assignments || []).length,
    tasks: (domains.tasks || []).length,
    todayChecklist: (domains.todayChecklist || []).length,
    studySessions: (domains.studySessions || []).length,
    notes: (domains.notes || []).length,
    noteFolders: (domains.noteFolders || []).length,
    plannedSessions: (domains.plannedSessions || []).length,
    upcomingExams: (domains.upcomingExams || []).length,
    pythonCompletedLessons: (domains.pythonCompletedLessons || []).length,
    pythonPracticeExercises: new Set([
      ...Object.keys(domains.pythonPracticeProgress || {}),
      ...Object.keys(domains.pythonSavedCode || {})
    ]).size,
    completedVideos: (domains.completedVideos || []).length,
    watchLaterVideos: (domains.watchLaterVideos || []).length,
    recentlyWatchedVideos: (domains.recentlyWatchedVideos || []).length,
    customVideos: (domains.customVideos || []).length,
    videoPlaylists: (domains.videoPlaylists || []).length,
    videoBookmarks: (domains.videoBookmarks || []).length,
    customQuestions: (domains.customQuestions || []).length,
    mockTestResults: (domains.mockTestResults || []).length,
    bookmarkedQuestions: (domains.bookmarkedQuestions || []).length,
    examRevisionChecklist: (domains.examRevisionChecklist || []).length,
    quizHistory: (domains.quizHistory || []).length,
    dailyChallenges: Object.keys(domains.dailyChallenges || {}).length,
    aiConversations: (domains.aiConversations || []).length
  };
}

/**
 * Fetches extended Supabase domains (read-only) when online & authenticated.
 */
export async function fetchExtendedCloudDomains(userId) {
  if (!isSupabaseConfigured() || !supabase || !userId) return null;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return null;

  const [
    plannedRes,
    examsRes,
    pyModRes,
    pyExRes,
    pyHistRes,
    vidProgRes,
    customVidRes,
    playlistsRes,
    vidBookmarksRes,
    customQRes,
    mockRes,
    bookmarkedQRes,
    checklistRes,
    quizRes,
    dailyRes,
    aiConvRes,
    aiMsgRes,
    todayChecklistRes
  ] = await Promise.all([
    supabase.from('planned_sessions').select('*').eq('student_id', userId),
    supabase.from('examination_schedules').select('*').eq('student_id', userId),
    supabase.from('python_module_progress').select('*').eq('student_id', userId),
    supabase.from('python_exercise_progress').select('*').eq('student_id', userId),
    supabase.from('python_practice_attempts').select('*').eq('student_id', userId),
    supabase.from('video_progress').select('*').eq('student_id', userId),
    supabase.from('custom_videos').select('*').eq('student_id', userId),
    supabase.from('video_playlists').select('*').eq('student_id', userId),
    supabase.from('video_bookmarks').select('*').eq('student_id', userId),
    supabase.from('custom_questions').select('*').eq('student_id', userId),
    supabase.from('mock_test_results').select('*').eq('student_id', userId),
    supabase.from('bookmarked_questions').select('*').eq('student_id', userId),
    supabase.from('exam_revision_items').select('*').eq('student_id', userId),
    supabase.from('quiz_history').select('*').eq('student_id', userId),
    supabase.from('daily_challenge_completions').select('*').eq('student_id', userId),
    supabase.from('ai_conversations').select('*').eq('student_id', userId),
    supabase.from('ai_messages').select('*').eq('student_id', userId).order('seq_no', { ascending: true }),
    supabase.from('study_tasks').select('*').eq('student_id', userId).eq('list_scope', 'today_checklist')
  ]);

  const firstErr = [
    plannedRes.error,
    examsRes.error,
    pyModRes.error,
    pyExRes.error,
    pyHistRes.error,
    vidProgRes.error,
    customVidRes.error,
    playlistsRes.error,
    vidBookmarksRes.error,
    customQRes.error,
    mockRes.error,
    bookmarkedQRes.error,
    checklistRes.error,
    quizRes.error,
    dailyRes.error,
    aiConvRes.error,
    aiMsgRes.error,
    todayChecklistRes.error
  ].filter(Boolean)[0];

  if (firstErr) {
    throw new Error(firstErr.message || 'Unable to query extended cloud backup records.');
  }

  const msgsByConvId = new Map();
  (aiMsgRes.data || []).forEach((m) => {
    const arr = msgsByConvId.get(m.conversation_id) || [];
    arr.push({
      id: m.client_id,
      role: m.role,
      content: m.content,
      mode: m.mode || undefined,
      subjectId: m.subject_key || undefined,
      unitNumber: m.unit_number ?? undefined,
      topicName: m.topic_name || undefined,
      isDemo: Boolean(m.is_demo),
      provider: m.provider || undefined,
      model: m.model || undefined,
      createdAt: m.created_at
    });
    msgsByConvId.set(m.conversation_id, arr);
  });

  const pyProgress = {};
  const pySavedCode = {};
  (pyExRes.data || []).forEach((r) => {
    pyProgress[r.exercise_id] = {
      solved: Boolean(r.solved),
      solvedAt: r.solved_at || null,
      testsPassed: r.tests_passed ?? 0,
      totalTests: r.total_tests ?? 0,
      updatedAt: r.updated_at
    };
    if (typeof r.saved_code === 'string' && r.saved_code.length > 0) {
      pySavedCode[r.exercise_id] = r.saved_code;
    }
  });

  const completedVideos = [];
  const watchLaterVideos = [];
  const recentlyWatchedVideos = [];
  (vidProgRes.data || []).forEach((v) => {
    if (v.is_completed) completedVideos.push(v.video_id);
    if (v.is_watch_later) watchLaterVideos.push(v.video_id);
    if (v.last_watched_at) {
      recentlyWatchedVideos.push({
        videoId: v.video_id,
        watchedAt: v.last_watched_at,
        progressSeconds: v.progress_seconds ?? 0,
        title: v.video_title || '',
        subjectId: v.subject_key || '',
        subjectCode: v.subject_code || '',
        subjectTitle: v.subject_title || '',
        channel: v.channel || '',
        youtubeId: v.youtube_id || '',
        duration: v.duration || '',
        level: v.level || ''
      });
    }
  });

  const dailyChallenges = {};
  (dailyRes.data || []).forEach((d) => {
    dailyChallenges[d.challenge_id] = {
      optionChosen: d.option_chosen,
      isCorrect: Boolean(d.is_correct),
      completedAt: d.completed_at,
      updatedAt: d.updated_at
    };
  });

  return {
    plannedSessions: (plannedRes.data || []).map((p) => ({
      id: p.client_id,
      date: p.session_date,
      subjectId: p.subject_key || '',
      subjectCode: p.subject_code || '',
      subjectName: p.subject_name || '',
      topic: p.topic,
      startTime: p.start_time || '',
      endTime: p.end_time || '',
      priority: p.priority || 'medium',
      type: p.session_type || 'study',
      completed: Boolean(p.completed),
      updatedAt: p.updated_at
    })),
    upcomingExams: (examsRes.data || []).map((e) => ({
      id: e.client_id,
      subjectId: e.subject_key || '',
      subjectCode: e.subject_code || '',
      subjectName: e.subject_name || '',
      subjectTitle: e.subject_title || '',
      examType: e.exam_type || '',
      title: e.title || '',
      date: e.exam_date,
      time: e.exam_time || '',
      room: e.room || '',
      syllabusUnits: e.syllabus_units || '',
      targetScore: e.target_score || '',
      notes: e.notes || '',
      updatedAt: e.updated_at
    })),
    pythonCompletedLessons: (pyModRes.data || []).filter((m) => m.completed).map((m) => m.module_id),
    pythonPracticeProgress: pyProgress,
    pythonSavedCode: pySavedCode,
    pythonPracticeHistory: (pyHistRes.data || []).map((h) => ({
      id: h.client_id,
      exerciseId: h.exercise_id,
      title: h.exercise_title || '',
      type: h.attempt_type,
      success: Boolean(h.success),
      durationMs: h.duration_ms ?? 0,
      time: h.display_time || '',
      createdAt: h.created_at
    })),
    completedVideos,
    watchLaterVideos,
    recentlyWatchedVideos,
    customVideos: (customVidRes.data || []).map((v) => ({
      id: v.client_id,
      subjectId: v.subject_key || '',
      subjectCode: v.subject_code || '',
      subjectTitle: v.subject_title || '',
      unitNumber: v.unit_number ?? 1,
      unitTitle: v.unit_title || '',
      topicName: v.topic_name || '',
      title: v.title,
      channel: v.channel || '',
      instructor: v.instructor || '',
      youtubeId: v.youtube_id,
      duration: v.duration || '',
      durationSeconds: v.duration_seconds ?? 0,
      level: v.level || 'Intermediate',
      views: v.views || 'Student Curated',
      popularityScore: v.popularity_score ?? 85,
      addedDate: v.added_date || null,
      description: v.description || '',
      relatedNotes: Array.isArray(v.related_notes) ? v.related_notes : [],
      topicsCovered: Array.isArray(v.topics_covered) ? v.topics_covered : [],
      updatedAt: v.updated_at
    })),
    videoPlaylists: (playlistsRes.data || []).map((p) => ({
      id: p.client_id,
      title: p.title,
      description: p.description || '',
      subjectId: p.subject_key || '',
      subjectCode: p.subject_code || '',
      nptelUrl: p.nptel_url || '',
      videoIds: Array.isArray(p.video_ids) ? p.video_ids : [],
      isCustom: p.is_custom !== false,
      updatedAt: p.updated_at
    })),
    videoBookmarks: (vidBookmarksRes.data || []).map((b) => ({
      id: b.client_id,
      videoId: b.video_id,
      videoTitle: b.video_title || '',
      subjectTitle: b.subject_title || '',
      timestamp: b.timestamp_formatted,
      seconds: b.timestamp_seconds ?? 0,
      note: b.note || 'Key concept note',
      updatedAt: b.updated_at
    })),
    customQuestions: (customQRes.data || []).map((q) => ({
      id: q.client_id,
      subjectCode: q.subject_code,
      subjectTitle: q.subject_title || '',
      unit: q.unit || '',
      topic: q.topic || '',
      difficulty: q.difficulty || 'Medium',
      question: q.question,
      codeSnippet: q.code_snippet || '',
      options: Array.isArray(q.options) ? q.options : [],
      correctIndex: q.correct_index ?? 0,
      explanation: q.explanation || '',
      isSample: Boolean(q.is_sample),
      updatedAt: q.updated_at
    })),
    mockTestResults: (mockRes.data || []).map((r) => ({
      id: r.client_id,
      testTitle: r.test_title,
      subjectCode: r.subject_code || '',
      subjectTitle: r.subject_title || '',
      totalQuestions: r.total_questions,
      score: r.score,
      incorrectCount: r.incorrect_count ?? 0,
      unansweredCount: r.unanswered_count ?? 0,
      percentage: r.percentage,
      timeSpentSeconds: r.time_spent_seconds ?? 0,
      questionResults: Array.isArray(r.question_results) ? r.question_results : [],
      date: r.display_date || '',
      timestamp: r.recorded_at_ms || parseTsMs(r.recorded_at),
      recordedAt: r.recorded_at
    })),
    bookmarkedQuestions: (bookmarkedQRes.data || []).map((b) => b.question_key),
    examRevisionChecklist: (checklistRes.data || []).map((i) => ({
      id: i.client_id,
      text: i.text,
      subjectCode: i.subject_code || 'GENERAL',
      completed: Boolean(i.completed),
      updatedAt: i.updated_at
    })),
    quizHistory: (quizRes.data || []).map((q) => ({
      id: q.client_id,
      subjectId: q.subject_key || '',
      subjectCode: q.subject_code || '',
      subjectTitle: q.subject_title || '',
      score: q.score,
      total: q.total,
      percentage: q.percentage,
      date: q.display_date || '',
      timestamp: q.recorded_at_ms || parseTsMs(q.recorded_at),
      recordedAt: q.recorded_at
    })),
    dailyChallenges,
    aiConversations: (aiConvRes.data || []).map((c) => ({
      id: c.client_id,
      subjectId: c.subject_key || '',
      subjectCode: c.subject_code || '',
      subjectTitle: c.subject_title || '',
      title: c.title,
      mode: c.mode || 'intermediate',
      createdAt: c.created_at,
      updatedAt: c.updated_at,
      messages: msgsByConvId.get(c.id) || []
    })),
    todayChecklist: (todayChecklistRes.data || []).map((t) => ({
      id: t.client_id,
      title: t.title,
      subjectTag: t.subject_tag || '',
      dueDate: t.due_date || '',
      completed: Boolean(t.completed),
      updatedAt: t.updated_at
    })),
    rawRows: {
      plannedSessions: plannedRes.data || [],
      upcomingExams: examsRes.data || [],
      pythonModuleProgress: pyModRes.data || [],
      pythonExerciseProgress: pyExRes.data || [],
      pythonPracticeAttempts: pyHistRes.data || [],
      videoProgress: vidProgRes.data || [],
      customVideos: customVidRes.data || [],
      videoPlaylists: playlistsRes.data || [],
      videoBookmarks: vidBookmarksRes.data || [],
      customQuestions: customQRes.data || [],
      mockTestResults: mockRes.data || [],
      bookmarkedQuestions: bookmarkedQRes.data || [],
      examRevisionChecklist: checklistRes.data || [],
      quizHistory: quizRes.data || [],
      dailyChallenges: dailyRes.data || [],
      aiConversations: aiConvRes.data || [],
      todayChecklist: todayChecklistRes.data || []
    }
  };
}

/**
 * Generates a complete, read-only JSON backup payload of all supported student domains.
 * Does not mutate localStorage or expose secret keys.
 */
export async function createStudentBackupPayload({ authSession = null, workspaceState = {} } = {}) {
  const user = authSession?.user || null;
  let cloudCore = null;
  let cloudExtended = null;

  if (user?.id && isSupabaseConfigured() && supabase && (typeof navigator === 'undefined' || navigator.onLine !== false)) {
    try {
      [cloudCore, cloudExtended] = await Promise.all([
        fetchUserCloudWorkspace(user.id),
        fetchExtendedCloudDomains(user.id)
      ]);
    } catch (err) {
      console.warn('Cloud fetch skipped during backup export, falling back to active workspace state:', err?.message);
    }
  }

  const localProfile = workspaceState.profile || getProfile();
  const cloudProfileLocal = cloudCore?.profileRow
    ? mapCloudProfileToLocal(cloudCore.profileRow, localProfile)
    : null;
  const exportProfile = stripUntrustedOwnershipFields(
    cloudProfileLocal && parseTsMs(cloudProfileLocal._cloudUpdatedAt) >= parseTsMs(localProfile?._localUpdatedAt)
      ? cloudProfileLocal
      : localProfile
  );

  // Merge cloud + active workspace non-destructively in memory without altering localStorage
  const activeCompletedTopics = { ...(workspaceState.completedTopics || getCompletedTopics()) };
  if (cloudCore?.completedTopics) {
    Object.entries(cloudCore.completedTopics).forEach(([subKey, ids]) => {
      const mergedSet = new Set([...(activeCompletedTopics[subKey] || []), ...(ids || [])]);
      activeCompletedTopics[subKey] = Array.from(mergedSet);
    });
  }

  const mergedOverrides = { ...(workspaceState.subjectOverrides || getSubjectOverrides()) };
  if (cloudCore?.subjectOverrides) {
    Object.entries(cloudCore.subjectOverrides).forEach(([subKey, patch]) => {
      mergedOverrides[subKey] = stripUntrustedOwnershipFields({ ...(mergedOverrides[subKey] || {}), ...patch });
    });
  }

  let pythonSavedCode = {};
  try {
    const rawSaved = localStorage.getItem('studynest_python_saved_code_v2');
    pythonSavedCode = rawSaved ? JSON.parse(rawSaved) : {};
  } catch {
    pythonSavedCode = {};
  }
  // Note: studynest_python_saved_code_v2 stores plain code strings without draft timestamps,
  // so missing timestamps preserve existing cloud-precedence fallback without inventing timestamps.
  if (cloudExtended?.pythonSavedCode) {
    pythonSavedCode = stripUntrustedOwnershipFields({
      ...pythonSavedCode,
      ...cloudExtended.pythonSavedCode
    });
  } else {
    pythonSavedCode = stripUntrustedOwnershipFields(pythonSavedCode);
  }

  const completedVideosSet = new Set([
    ...(workspaceState.completedVideoIds || getCompletedVideos()),
    ...(cloudExtended?.completedVideos || [])
  ]);
  const watchLaterSet = new Set([
    ...(workspaceState.watchLaterVideoIds || getWatchLaterVideos()),
    ...(cloudExtended?.watchLaterVideos || [])
  ]);
  const pyModulesSet = new Set([
    ...(workspaceState.completedModuleIds || getPythonCompletedLessons()),
    ...(cloudExtended?.pythonCompletedLessons || [])
  ]);
  const bookmarkedQSet = new Set([
    ...getBookmarkedQuestions(),
    ...(cloudExtended?.bookmarkedQuestions || [])
  ]);

  const domains = {
    profile: exportProfile,
    customSubjects: mergeByIdForExport(
      cloudCore?.customSubjects || [],
      workspaceState.customSubjects || getCustomSubjects()
    ),
    subjectOverrides: mergedOverrides,
    completedTopics: activeCompletedTopics,
    assignments: mergeByIdForExport(
      cloudCore?.assignments || [],
      workspaceState.assignments || getAssignments()
    ),
    tasks: mergeByIdForExport(
      cloudCore?.tasks || [],
      workspaceState.tasks || getTasks()
    ),
    todayChecklist: mergeByIdForExport(
      cloudExtended?.todayChecklist || [],
      workspaceState.todayChecklist || getStoredTasks()
    ),
    studySessions: mergeByIdForExport(
      cloudCore?.studySessions || [],
      workspaceState.studySessions || getStudySessions()
    ),
    notes: mergeByIdForExport(
      cloudCore?.notes || [],
      workspaceState.notes || getNotes()
    ),
    noteFolders: mergeByIdForExport(
      cloudCore?.noteFolders || [],
      getCustomFolders()
    ),
    recentNoteIds: getRecentNoteIds(),
    revisedNoteIds: getRevisedNoteIds(),
    plannedSessions: mergeByIdForExport(
      cloudExtended?.plannedSessions || [],
      workspaceState.plannedSessions || getPlannedSessions()
    ),
    upcomingExams: mergeByIdForExport(
      cloudExtended?.upcomingExams || [],
      workspaceState.upcomingExams || getUpcomingExams()
    ),
    pythonCompletedLessons: Array.from(pyModulesSet),
    pythonPracticeProgress: mergeTimestampedMapsForExport(
      getPythonPracticeProgress(),
      cloudExtended?.pythonPracticeProgress || {},
      (entry) => parseTsMs(entry?.updatedAt || entry?.solvedAt)
    ),
    pythonPracticeHistory: mergeByIdForExport(
      cloudExtended?.pythonPracticeHistory || [],
      getPythonPracticeHistory()
    ),
    pythonSavedCode,
    completedVideos: Array.from(completedVideosSet),
    watchLaterVideos: Array.from(watchLaterSet),
    recentlyWatchedVideos: mergeRecentlyWatchedForExport(
      workspaceState.recentlyWatchedVideos || getRecentlyWatchedVideos(),
      cloudExtended?.recentlyWatchedVideos || []
    ),
    customVideos: mergeByIdForExport(
      cloudExtended?.customVideos || [],
      workspaceState.customVideos || getCustomVideos()
    ),
    videoPlaylists: mergeByIdForExport(
      cloudExtended?.videoPlaylists || [],
      workspaceState.videoPlaylists || getVideoPlaylists()
    ),
    videoBookmarks: mergeByIdForExport(
      cloudExtended?.videoBookmarks || [],
      workspaceState.videoBookmarks || getVideoBookmarks()
    ),
    customQuestions: mergeByIdForExport(
      cloudExtended?.customQuestions || [],
      getCustomQuestions()
    ),
    mockTestResults: mergeByIdForExport(
      cloudExtended?.mockTestResults || [],
      getMockTestResults()
    ),
    bookmarkedQuestions: Array.from(bookmarkedQSet),
    examRevisionChecklist: mergeByIdForExport(
      cloudExtended?.examRevisionChecklist || [],
      getExamRevisionChecklist()
    ),
    quizHistory: mergeByIdForExport(
      cloudExtended?.quizHistory || [],
      workspaceState.quizHistory || getQuizHistory()
    ),
    dailyChallenges: mergeTimestampedMapsForExport(
      getDailyChallengeCompletions(),
      cloudExtended?.dailyChallenges || {},
      (entry) => parseTsMs(entry?.updatedAt || entry?.completedAt)
    ),
    aiConversations: mergeByIdForExport(
      cloudExtended?.aiConversations || [],
      workspaceState.aiConversations || getAIConversations()
    )
  };

  const domainCounts = countDomainItems(domains);
  const totalRecords = Object.values(domainCounts).reduce((a, b) => a + b, 0);

  return {
    formatVersion: BACKUP_FORMAT_VERSION,
    app: 'Sagevanta',
    createdAt: new Date().toISOString(),
    sourceAccount: {
      userId: user?.id || null,
      email: user?.email || null,
      mode: user?.id ? 'authenticated' : 'local_only'
    },
    summary: {
      totalRecords,
      domainCounts
    },
    domains
  };
}

/**
 * Triggers browser download of the generated JSON backup file.
 */
export function downloadBackupJson(backupPayload) {
  const dateStamp = new Date().toISOString().split('T')[0];
  const filename = `sagevanta-backup-${dateStamp}.json`;
  const jsonText = JSON.stringify(backupPayload, null, 2);
  const blob = new Blob([jsonText], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return { filename, byteSize: jsonText.length };
}

/**
 * Validates an uploaded JSON backup string or object, strips untrusted ownership IDs,
 * checks cross-account protection, and builds an accurate restore preview against cloud records.
 */
export async function validateAndPreviewBackup({ rawInput, currentUser = null } = {}) {
  const blockingErrors = [];
  const warnings = [];

  let parsed = null;
  if (typeof rawInput === 'string') {
    if (!rawInput.trim()) {
      blockingErrors.push('Backup file is empty.');
    } else {
      try {
        parsed = JSON.parse(rawInput);
      } catch (err) {
        blockingErrors.push(`Invalid JSON file: ${err?.message || 'Unable to parse JSON.'}`);
      }
    }
  } else if (isPlainObject(rawInput)) {
    parsed = rawInput;
  } else {
    blockingErrors.push('Invalid backup input format.');
  }

  if (blockingErrors.length > 0 || !isPlainObject(parsed)) {
    if (blockingErrors.length === 0) {
      blockingErrors.push('Backup root must be a valid JSON object.');
    }
    return {
      valid: false,
      canApply: false,
      blockingErrors,
      warnings,
      metadata: null,
      previewSummary: null,
      domainRows: [],
      normalizedDomains: null
    };
  }

  if (containsForbiddenSecretKeys(parsed)) {
    blockingErrors.push('Security check failed: backup contains credential or token fields that are not allowed.');
  }

  if (parsed.formatVersion !== BACKUP_FORMAT_VERSION) {
    blockingErrors.push(
      `Unsupported or missing formatVersion ("${parsed.formatVersion || 'none'}"). Expected "${BACKUP_FORMAT_VERSION}".`
    );
  }

  if (!parsed.createdAt || !parseTsMs(parsed.createdAt)) {
    blockingErrors.push('Backup metadata is missing a valid creation timestamp (createdAt).');
  }

  if (!isPlainObject(parsed.domains)) {
    blockingErrors.push('Backup payload is missing a valid "domains" object.');
  }

  if (!currentUser?.id) {
    blockingErrors.push('Sign in to your Sagevanta account before restoring a backup.');
  } else {
    const ownerIds = extractTopLevelOwnerIds(parsed);
    const foreignOwner = ownerIds.find((id) => id !== currentUser.id);
    if (foreignOwner) {
      blockingErrors.push(
        'Cross-account restore blocked: this backup belongs to another Sagevanta student account and cannot be restored into your account.'
      );
    }

    const srcEmail = parsed?.sourceAccount?.email ? String(parsed.sourceAccount.email).trim().toLowerCase() : null;
    const curEmail = currentUser?.email ? String(currentUser.email).trim().toLowerCase() : null;
    if (srcEmail && curEmail && srcEmail !== curEmail && ownerIds.length > 0) {
      blockingErrors.push(
        'Cross-account restore blocked: backup email does not match the signed-in student account.'
      );
    }
  }

  if (blockingErrors.length > 0) {
    return {
      valid: false,
      canApply: false,
      blockingErrors,
      warnings,
      metadata: {
        formatVersion: parsed.formatVersion || 'Unknown',
        createdAt: parsed.createdAt || null,
        sourceMode: parsed?.sourceAccount?.mode || 'unknown',
        sourceUserId: parsed?.sourceAccount?.userId || null
      },
      previewSummary: null,
      domainRows: [],
      normalizedDomains: null
    };
  }

  // Deep-strip all untrusted imported student_id / user_id / owner_id fields from domain items
  const rawDomains = parsed.domains;
  const normalizedDomains = {};
  let invalidRecordCount = 0;

  // Helper to validate array domain items cleanly
  const validateArray = (key, validator) => {
    const val = rawDomains[key];
    if (val === undefined) {
      normalizedDomains[key] = [];
      return;
    }
    if (!Array.isArray(val)) {
      warnings.push(`Domain "${key}" was ignored because it is not an array.`);
      normalizedDomains[key] = [];
      invalidRecordCount++;
      return;
    }
    const cleanItems = [];
    val.forEach((entry, idx) => {
      const sanitized = stripUntrustedOwnershipFields(entry);
      const checked = validator(sanitized, idx);
      if (checked.ok) {
        cleanItems.push(checked.item);
      } else {
        invalidRecordCount++;
        warnings.push(`${key}[${idx}]: ${checked.reason}`);
      }
    });
    normalizedDomains[key] = cleanItems;
  };

  if (rawDomains.profile !== undefined) {
    if (isPlainObject(rawDomains.profile)) {
      const cleanProf = stripUntrustedOwnershipFields(rawDomains.profile);
      delete cleanProf.id;
      normalizedDomains.profile = {
        ...cleanProf,
        _backupTs: rawDomains.profile._localUpdatedAt || rawDomains.profile._cloudUpdatedAt || rawDomains.profile.updatedAt || parsed.createdAt
      };
    } else if (rawDomains.profile !== null) {
      warnings.push('Domain "profile" was ignored because it is not a valid object.');
      invalidRecordCount++;
    }
  }

  validateArray('customSubjects', (s, idx) => {
    if (!isPlainObject(s) || (!s.title && !s.code)) return { ok: false, reason: 'missing title/code' };
    return { ok: true, item: { ...s, id: String(s.id || `backup-sub-${idx + 1}`) } };
  });

  normalizedDomains.subjectOverrides = {};
  if (rawDomains.subjectOverrides !== undefined) {
    if (!isPlainObject(rawDomains.subjectOverrides)) {
      warnings.push('Domain "subjectOverrides" was ignored because it is not an object.');
      invalidRecordCount++;
    } else {
      Object.entries(rawDomains.subjectOverrides).forEach(([subKey, patch]) => {
        if (subKey && isPlainObject(patch)) {
          normalizedDomains.subjectOverrides[String(subKey)] = stripUntrustedOwnershipFields(patch);
        } else {
          invalidRecordCount++;
        }
      });
    }
  }

  normalizedDomains.completedTopics = {};
  if (rawDomains.completedTopics !== undefined) {
    if (!isPlainObject(rawDomains.completedTopics)) {
      warnings.push('Domain "completedTopics" was ignored because it is not an object.');
      invalidRecordCount++;
    } else {
      Object.entries(rawDomains.completedTopics).forEach(([subKey, topicList]) => {
        if (subKey && Array.isArray(topicList)) {
          normalizedDomains.completedTopics[String(subKey)] = Array.from(new Set(topicList.filter(Boolean).map(String)));
        } else {
          invalidRecordCount++;
        }
      });
    }
  }

  validateArray('assignments', (a, idx) => {
    if (!isPlainObject(a) || !String(a.title || '').trim()) return { ok: false, reason: 'missing title' };
    return { ok: true, item: { ...a, id: String(a.id || `backup-asg-${idx + 1}`) } };
  });

  validateArray('tasks', (t, idx) => {
    if (!isPlainObject(t) || !String(t.title || '').trim()) return { ok: false, reason: 'missing title' };
    return { ok: true, item: { ...t, id: String(t.id || `backup-task-${idx + 1}`) } };
  });

  validateArray('todayChecklist', (t, idx) => {
    if (!isPlainObject(t) || !String(t.title || '').trim()) return { ok: false, reason: 'missing checklist item title' };
    return { ok: true, item: { ...t, id: String(t.id || `backup-today-${idx + 1}`) } };
  });

  validateArray('studySessions', (s, idx) => {
    if (!isPlainObject(s)) return { ok: false, reason: 'not an object' };
    const mins = clampMinutes(s.minutes);
    if (!mins) return { ok: false, reason: 'invalid minutes (must be > 0)' };
    return { ok: true, item: { ...s, id: String(s.id || `backup-sess-${idx + 1}`), minutes: mins } };
  });

  validateArray('noteFolders', (f, idx) => {
    if (!isPlainObject(f) || !String(f.name || '').trim()) return { ok: false, reason: 'missing folder name' };
    return { ok: true, item: { ...f, id: String(f.id || `backup-fld-${idx + 1}`) } };
  });

  validateArray('notes', (n, idx) => {
    if (!isPlainObject(n) || (!String(n.title || '').trim() && !String(n.content || '').trim())) {
      return { ok: false, reason: 'missing title and content' };
    }
    return { ok: true, item: { ...n, id: String(n.id || `backup-note-${idx + 1}`) } };
  });

  const normalizeNoteIdArray = (rawVal, domainName) => {
    if (rawVal === undefined) return [];
    if (!Array.isArray(rawVal)) {
      warnings.push(`Domain "${domainName}" was ignored because it is not an array.`);
      invalidRecordCount++;
      return [];
    }
    return Array.from(
      new Set(
        rawVal
          .filter((id) => typeof id === 'string' || typeof id === 'number')
          .map((id) => String(id).trim())
          .filter(Boolean)
      )
    );
  };
  normalizedDomains.recentNoteIds = normalizeNoteIdArray(rawDomains.recentNoteIds, 'recentNoteIds');
  normalizedDomains.revisedNoteIds = normalizeNoteIdArray(rawDomains.revisedNoteIds, 'revisedNoteIds');

  validateArray('plannedSessions', (p, idx) => {
    if (!isPlainObject(p) || !String(p.topic || '').trim()) return { ok: false, reason: 'missing topic' };
    const d = normalizeDateStr(p.date);
    if (!d) return { ok: false, reason: 'invalid YYYY-MM-DD date' };
    return { ok: true, item: { ...p, id: String(p.id || `backup-plan-${idx + 1}`), date: d } };
  });

  validateArray('upcomingExams', (e, idx) => {
    if (!isPlainObject(e)) return { ok: false, reason: 'not an object' };
    const d = normalizeDateStr(e.date);
    if (!d) return { ok: false, reason: 'invalid YYYY-MM-DD exam date' };
    return { ok: true, item: { ...e, id: String(e.id || `backup-exam-${idx + 1}`), date: d } };
  });

  normalizedDomains.pythonCompletedLessons = Array.isArray(rawDomains.pythonCompletedLessons)
    ? Array.from(new Set(rawDomains.pythonCompletedLessons.filter((id) => VALID_PYTHON_MODULE_IDS.has(String(id))).map(String)))
    : [];

  normalizedDomains.pythonPracticeProgress = isPlainObject(rawDomains.pythonPracticeProgress)
    ? stripUntrustedOwnershipFields(rawDomains.pythonPracticeProgress)
    : {};
  normalizedDomains.pythonSavedCode = isPlainObject(rawDomains.pythonSavedCode)
    ? stripUntrustedOwnershipFields(rawDomains.pythonSavedCode)
    : {};

  validateArray('pythonPracticeHistory', (h, idx) => {
    if (!isPlainObject(h) || !h.exerciseId) return { ok: false, reason: 'missing exerciseId' };
    return { ok: true, item: { ...h, id: String(h.id || `backup-pyhist-${idx + 1}`) } };
  });

  normalizedDomains.completedVideos = Array.isArray(rawDomains.completedVideos)
    ? Array.from(new Set(rawDomains.completedVideos.filter(Boolean).map(String)))
    : [];
  normalizedDomains.watchLaterVideos = Array.isArray(rawDomains.watchLaterVideos)
    ? Array.from(new Set(rawDomains.watchLaterVideos.filter(Boolean).map(String)))
    : [];

  validateArray('recentlyWatchedVideos', (v) => {
    if (!isPlainObject(v) || !v.videoId) return { ok: false, reason: 'missing videoId' };
    return { ok: true, item: v };
  });

  validateArray('customVideos', (v, idx) => {
    if (!isPlainObject(v) || !v.title || !v.youtubeId) return { ok: false, reason: 'missing title or youtubeId' };
    return { ok: true, item: { ...v, id: String(v.id || `backup-vid-${idx + 1}`) } };
  });

  validateArray('videoPlaylists', (p, idx) => {
    if (!isPlainObject(p) || !p.title) return { ok: false, reason: 'missing playlist title' };
    return { ok: true, item: { ...p, id: String(p.id || `backup-pl-${idx + 1}`) } };
  });

  validateArray('videoBookmarks', (b, idx) => {
    if (!isPlainObject(b) || !b.videoId) return { ok: false, reason: 'missing videoId' };
    return { ok: true, item: { ...b, id: String(b.id || `backup-vb-${idx + 1}`) } };
  });

  validateArray('customQuestions', (q, idx) => {
    if (!isPlainObject(q) || !q.question || !Array.isArray(q.options)) return { ok: false, reason: 'missing question/options' };
    return { ok: true, item: { ...q, id: String(q.id || `backup-cq-${idx + 1}`) } };
  });

  validateArray('mockTestResults', (r, idx) => {
    if (!isPlainObject(r) || !r.testTitle || !(Number(r.totalQuestions) > 0)) return { ok: false, reason: 'missing testTitle/totalQuestions' };
    return { ok: true, item: { ...r, id: String(r.id || `backup-mock-${idx + 1}`) } };
  });

  normalizedDomains.bookmarkedQuestions = Array.isArray(rawDomains.bookmarkedQuestions)
    ? Array.from(new Set(rawDomains.bookmarkedQuestions.filter(Boolean).map(String)))
    : [];

  validateArray('examRevisionChecklist', (i, idx) => {
    if (!isPlainObject(i) || !String(i.text || '').trim()) return { ok: false, reason: 'missing checklist text' };
    return { ok: true, item: { ...i, id: String(i.id || `backup-chk-${idx + 1}`) } };
  });

  validateArray('quizHistory', (q, idx) => {
    if (!isPlainObject(q) || !(Number(q.total) > 0)) return { ok: false, reason: 'invalid quiz total' };
    return { ok: true, item: { ...q, id: String(q.id || `backup-quiz-${idx + 1}`) } };
  });

  normalizedDomains.dailyChallenges = isPlainObject(rawDomains.dailyChallenges)
    ? stripUntrustedOwnershipFields(rawDomains.dailyChallenges)
    : {};

  validateArray('aiConversations', (c, idx) => {
    if (!isPlainObject(c)) return { ok: false, reason: 'not an object' };
    return { ok: true, item: { ...c, id: String(c.id || `backup-chat-${idx + 1}`) } };
  });

  // Fetch live cloud data to accurately compute additions vs newer-cloud skips vs duplicates
  let cloudCore = null;
  let cloudExt = null;
  if (isSupabaseConfigured() && supabase && currentUser?.id && (typeof navigator === 'undefined' || navigator.onLine !== false)) {
    try {
      [cloudCore, cloudExt] = await Promise.all([
        fetchUserCloudWorkspace(currentUser.id),
        fetchExtendedCloudDomains(currentUser.id)
      ]);
    } catch (err) {
      warnings.push(`Could not reach cloud for conflict comparison (${err?.message}). Restore requires an active connection.`);
      return {
        valid: false,
        canApply: false,
        blockingErrors: ['Cloud connection required to verify existing records before restoring.'],
        warnings,
        metadata: {
          formatVersion: parsed.formatVersion,
          createdAt: parsed.createdAt,
          sourceMode: parsed?.sourceAccount?.mode || 'unknown'
        },
        previewSummary: null,
        domainRows: [],
        normalizedDomains: null
      };
    }
  } else {
    return {
      valid: false,
      canApply: false,
      blockingErrors: ['You appear to be offline. Connect to the internet to preview conflicts and restore safely to your cloud account.'],
      warnings,
      metadata: {
        formatVersion: parsed.formatVersion,
        createdAt: parsed.createdAt,
        sourceMode: parsed?.sourceAccount?.mode || 'unknown'
      },
      previewSummary: null,
      domainRows: [],
      normalizedDomains: null
    };
  }

  // Classify each domain into toAdd / toUpdate / skippedNewerCloud / skippedDuplicate
  const domainRows = [];
  const classifyList = ({
    label,
    backupItems,
    cloudItems,
    getId = (x) => x.id,
    getBackupTs = (x) => parseTsMs(x.updatedAt || x.createdAt || parsed.createdAt),
    getCloudTs = (x) => parseTsMs(x._cloudUpdatedAt || x.updatedAt || x.created_at),
    getNaturalKey = null,
    allowUpdate = true
  }) => {
    const cloudById = new Map();
    const cloudNaturalSet = new Set();
    cloudItems.forEach((c) => {
      const id = getId(c);
      if (id) cloudById.set(String(id), c);
      if (getNaturalKey) {
        const nk = getNaturalKey(c);
        if (nk) cloudNaturalSet.add(nk);
      }
    });

    const seenBackupIds = new Set();
    const seenBackupNaturals = new Set();
    let toAdd = 0;
    let toUpdate = 0;
    let skippedNewerCloud = 0;
    let skippedDuplicate = 0;

    backupItems.forEach((item) => {
      const id = String(getId(item) || '');
      const nk = getNaturalKey ? getNaturalKey(item) : null;
      if ((id && seenBackupIds.has(id)) || (nk && seenBackupNaturals.has(nk))) {
        skippedDuplicate++;
        return;
      }
      if (id) seenBackupIds.add(id);
      if (nk) seenBackupNaturals.add(nk);

      const existing = id ? cloudById.get(id) : null;
      if (existing) {
        if (!allowUpdate) {
          skippedDuplicate++;
          return;
        }
        const bMs = getBackupTs(item);
        const cMs = getCloudTs(existing);
        if (bMs > cMs) {
          toUpdate++;
        } else {
          skippedNewerCloud++;
        }
        return;
      }

      if (nk && cloudNaturalSet.has(nk)) {
        skippedDuplicate++;
        return;
      }

      toAdd++;
    });

    domainRows.push({
      label,
      inBackup: backupItems.length,
      toAdd,
      toUpdate,
      skippedNewerCloud,
      skippedDuplicate
    });
  };

  // Profile classification
  if (normalizedDomains.profile) {
    const cloudProfRow = cloudCore?.profileRow;
    const backupProfMs = parseTsMs(normalizedDomains.profile._backupTs);
    const cloudProfMs = parseTsMs(cloudProfRow?.updated_at);
    const isCloudDefault = cloudProfRow && !cloudProfRow.onboarding_completed && Date.parse(cloudProfRow.updated_at) <= Date.parse(cloudProfRow.created_at) + 2000;
    const willApplyProfile = !cloudProfRow || isCloudDefault || backupProfMs > cloudProfMs;
    domainRows.push({
      label: 'Student Profile',
      inBackup: 1,
      toAdd: !cloudProfRow ? 1 : 0,
      toUpdate: cloudProfRow && willApplyProfile ? 1 : 0,
      skippedNewerCloud: cloudProfRow && !willApplyProfile ? 1 : 0,
      skippedDuplicate: 0
    });
  }

  classifyList({
    label: 'Custom Subjects',
    backupItems: normalizedDomains.customSubjects,
    cloudItems: cloudCore?.customSubjects || [],
    getNaturalKey: (s) => `${String(s.code || '').trim().toLowerCase()}::${String(s.title || '').trim().toLowerCase()}::${parseSemesterNumber(s.semester)}`
  });

  const overridePairs = Object.entries(normalizedDomains.subjectOverrides).map(([id, patch]) => ({ id, ...patch }));
  const cloudOverridePairs = Object.entries(cloudCore?.subjectOverrides || {}).map(([id, patch]) => ({ id, ...patch }));
  classifyList({
    label: 'Course Overrides',
    backupItems: overridePairs,
    cloudItems: cloudOverridePairs
  });

  const topicItems = [];
  Object.entries(normalizedDomains.completedTopics).forEach(([subKey, ids]) => {
    ids.forEach((topicKey) => {
      topicItems.push({ id: `${subKey}::${topicKey}`, subKey, topicKey });
    });
  });
  const cloudTopicItems = Object.entries(cloudCore?.completedTopicMeta || {})
    .filter(([, meta]) => meta.completed)
    .map(([composite]) => ({ id: composite }));
  classifyList({
    label: 'Completed Topics',
    backupItems: topicItems,
    cloudItems: cloudTopicItems,
    allowUpdate: false
  });

  classifyList({
    label: 'Assignments',
    backupItems: normalizedDomains.assignments,
    cloudItems: cloudCore?.assignments || [],
    getNaturalKey: (a) => `${String(a.title || '').trim().toLowerCase()}::${String(a.subjectCode || '').trim().toLowerCase()}::${a.dueDate || ''}`
  });

  classifyList({
    label: 'Study Tasks',
    backupItems: normalizedDomains.tasks,
    cloudItems: cloudCore?.tasks || [],
    getNaturalKey: (t) => `${String(t.title || '').trim().toLowerCase()}::${t.dueDate || ''}`
  });

  if (normalizedDomains.todayChecklist.length > 0) {
    classifyList({
      label: "Today's Quick Checklist",
      backupItems: normalizedDomains.todayChecklist,
      cloudItems: cloudExt?.todayChecklist || [],
      getNaturalKey: (t) => `${String(t.title || '').trim().toLowerCase()}::${t.dueDate || ''}`
    });
  }

  classifyList({
    label: 'Study Sessions',
    backupItems: normalizedDomains.studySessions,
    cloudItems: cloudCore?.studySessions || [],
    getNaturalKey: (s) => `${s.date || ''}::${s.minutes}::${String(s.subject || '').trim().toLowerCase()}::${String(s.topic || '').trim().toLowerCase()}`,
    allowUpdate: false
  });

  classifyList({
    label: 'Note Folders',
    backupItems: normalizedDomains.noteFolders,
    cloudItems: cloudCore?.noteFolders || [],
    getNaturalKey: (f) => String(f.name || '').trim().toLowerCase()
  });

  classifyList({
    label: 'Notes',
    backupItems: normalizedDomains.notes,
    cloudItems: cloudCore?.notes || [],
    getNaturalKey: (n) => `${String(n.title || '').trim().toLowerCase()}::${String(n.subjectCode || '').trim().toLowerCase()}::${String(n.content || '').slice(0, 120)}`
  });

  classifyList({
    label: 'Planned Sessions',
    backupItems: normalizedDomains.plannedSessions,
    cloudItems: cloudExt?.plannedSessions || [],
    getNaturalKey: (p) => `${p.date}::${String(p.topic || '').trim().toLowerCase()}::${p.startTime || ''}`
  });

  classifyList({
    label: 'Exam Schedules',
    backupItems: normalizedDomains.upcomingExams,
    cloudItems: cloudExt?.upcomingExams || [],
    getNaturalKey: (e) => `${e.date}::${String(e.subjectCode || '').trim().toLowerCase()}::${String(e.examType || e.title || '').trim().toLowerCase()}`
  });

  const videoMergeIds = Array.from(
    new Set([
      ...normalizedDomains.completedVideos,
      ...normalizedDomains.watchLaterVideos,
      ...normalizedDomains.recentlyWatchedVideos.map((v) => v.videoId)
    ])
  ).map((vid) => ({ id: vid }));
  const cloudVideoIds = Array.from(
    new Set((cloudExt?.rawRows?.videoProgress || []).map((v) => v.video_id))
  ).map((vid) => ({ id: vid }));
  classifyList({
    label: 'Video Progress Items',
    backupItems: videoMergeIds,
    cloudItems: cloudVideoIds,
    allowUpdate: true
  });

  const cloudPyMod = new Set(cloudExt?.pythonCompletedLessons || []);
  const cloudPyEx = cloudExt?.pythonPracticeProgress || {};
  const cloudPyHistIds = new Set((cloudExt?.pythonPracticeHistory || []).map((h) => h.id));
  const mergedPyExIds = Array.from(
    new Set([
      ...Object.keys(normalizedDomains.pythonPracticeProgress || {}),
      ...Object.keys(normalizedDomains.pythonSavedCode || {})
    ])
  );
  const pyTotalBackup =
    normalizedDomains.pythonCompletedLessons.length +
    mergedPyExIds.length +
    normalizedDomains.pythonPracticeHistory.length;

  if (pyTotalBackup > 0) {
    let pyToAdd = 0;
    let pyToUpdate = 0;
    let pySkippedNewer = 0;
    let pySkippedDup = 0;

    normalizedDomains.pythonCompletedLessons.forEach((id) => {
      if (cloudPyMod.has(id)) pySkippedDup++;
      else pyToAdd++;
    });

    mergedPyExIds.forEach((exId) => {
      const entry = normalizedDomains.pythonPracticeProgress?.[exId] || {};
      const existing = cloudPyEx[exId];
      if (!existing) {
        pyToAdd++;
      } else {
        const backupMs = parseTsMs(entry.updatedAt || entry.solvedAt || parsed.createdAt);
        const cloudMs = parseTsMs(existing.updatedAt);
        if (backupMs > cloudMs) {
          pyToUpdate++;
        } else {
          pySkippedNewer++;
        }
      }
    });

    normalizedDomains.pythonPracticeHistory.forEach((h) => {
      if (cloudPyHistIds.has(h.id)) pySkippedDup++;
      else pyToAdd++;
    });

    domainRows.push({
      label: 'Python Academy Progress',
      inBackup: pyTotalBackup,
      toAdd: pyToAdd,
      toUpdate: pyToUpdate,
      skippedNewerCloud: pySkippedNewer,
      skippedDuplicate: pySkippedDup
    });
  }

  const dailyBackupEntries = Object.entries(normalizedDomains.dailyChallenges || {})
    .filter(([, entry]) => isPlainObject(entry))
    .map(([id, entry]) => ({ id, ...entry }));
  if (dailyBackupEntries.length > 0) {
    const cloudDailyEntries = Object.entries(cloudExt?.dailyChallenges || {})
      .filter(([, entry]) => isPlainObject(entry))
      .map(([id, entry]) => ({ id, ...entry }));
    classifyList({
      label: 'Daily Engineering Challenges',
      backupItems: dailyBackupEntries,
      cloudItems: cloudDailyEntries,
      getBackupTs: (x) => parseTsMs(x.updatedAt || x.completedAt || parsed.createdAt),
      getCloudTs: (x) => parseTsMs(x.updatedAt || x.completedAt),
      allowUpdate: true
    });
  }

  const extraArrayPairs = [
    ['Custom Videos', normalizedDomains.customVideos, cloudExt?.customVideos || []],
    ['Video Playlists', normalizedDomains.videoPlaylists, cloudExt?.videoPlaylists || []],
    ['Video Bookmarks', normalizedDomains.videoBookmarks, cloudExt?.videoBookmarks || []],
    ['Mock Test Results', normalizedDomains.mockTestResults, cloudExt?.mockTestResults || []],
    ['Custom Questions', normalizedDomains.customQuestions, cloudExt?.customQuestions || []],
    ['Exam Revision Checklist', normalizedDomains.examRevisionChecklist, cloudExt?.examRevisionChecklist || []],
    ['Quiz History', normalizedDomains.quizHistory, cloudExt?.quizHistory || []],
    ['AI Conversations', normalizedDomains.aiConversations, cloudExt?.aiConversations || []]
  ];

  extraArrayPairs.forEach(([label, backupItems, cloudItems]) => {
    if (backupItems.length > 0) {
      classifyList({
        label,
        backupItems,
        cloudItems,
        allowUpdate: label !== 'Mock Test Results' && label !== 'Quiz History'
      });
    }
  });

  if (normalizedDomains.bookmarkedQuestions.length > 0) {
    const cloudBQ = (cloudExt?.bookmarkedQuestions || []).map((q) => ({ id: q }));
    classifyList({
      label: 'Bookmarked Questions',
      backupItems: normalizedDomains.bookmarkedQuestions.map((q) => ({ id: q })),
      cloudItems: cloudBQ,
      allowUpdate: false
    });
  }

  const previewSummary = domainRows.reduce(
    (acc, row) => ({
      totalInBackup: acc.totalInBackup + row.inBackup,
      totalToAdd: acc.totalToAdd + row.toAdd,
      totalToUpdate: acc.totalToUpdate + row.toUpdate,
      totalSkippedNewerCloud: acc.totalSkippedNewerCloud + row.skippedNewerCloud,
      totalSkippedDuplicate: acc.totalSkippedDuplicate + row.skippedDuplicate,
      invalidRecordCount
    }),
    {
      totalInBackup: 0,
      totalToAdd: 0,
      totalToUpdate: 0,
      totalSkippedNewerCloud: 0,
      totalSkippedDuplicate: 0,
      invalidRecordCount
    }
  );

  return {
    valid: true,
    canApply: true,
    targetUserId: currentUser.id,
    blockingErrors: [],
    warnings,
    metadata: {
      formatVersion: parsed.formatVersion,
      createdAt: parsed.createdAt,
      sourceMode: parsed?.sourceAccount?.mode || 'unknown',
      sourceUserId: parsed?.sourceAccount?.userId || null
    },
    previewSummary,
    domainRows,
    normalizedDomains,
    backupCreatedAt: parsed.createdAt,
    snapshotCloud: { cloudCore, cloudExt }
  };
}

/**
 * Safely restores validated backup data into the authenticated student's Supabase tables ONLY.
 * - Uses currentUser.id exclusively (ignores any imported ownership IDs).
 * - Never deletes existing cloud rows.
 * - Never overwrites newer cloud records.
 * - Never modifies or deletes existing localStorage or offline queues.
 */
export async function applySafeCloudRestore({ previewResult, currentUser }) {
  if (!currentUser?.id) {
    throw new Error('Authentication required to restore backup.');
  }
  if (!previewResult?.canApply || !previewResult?.normalizedDomains) {
    throw new Error('Backup did not pass validation.');
  }
  if (previewResult.targetUserId && previewResult.targetUserId !== currentUser.id) {
    throw new Error('Authenticated user changed during restore. Aborted for safety.');
  }

  const userId = currentUser.id;
  const d = previewResult.normalizedDomains;
  const backupCreatedAt = previewResult.backupCreatedAt;
  const cloudCore = previewResult.snapshotCloud?.cloudCore || (await fetchUserCloudWorkspace(userId));
  const cloudExt = previewResult.snapshotCloud?.cloudExt || (await fetchExtendedCloudDomains(userId));

  let appliedCount = 0;
  let skippedNewerCount = 0;
  let skippedDuplicateCount = 0;

  // Build subject & topic UUID lookup maps strictly for user + catalog
  const [{ data: subRows }, { data: topicRows }] = await Promise.all([
    supabase.from('subjects').select('id, legacy_key, owner_id').or(`owner_id.is.null,owner_id.eq.${userId}`),
    supabase.from('subject_topics').select('id, legacy_topic_id, owner_id').or(`owner_id.is.null,owner_id.eq.${userId}`)
  ]);
  const subjectIdByKey = new Map();
  (subRows || []).forEach((s) => {
    if (!subjectIdByKey.has(s.legacy_key) || s.owner_id === userId) subjectIdByKey.set(s.legacy_key, s.id);
  });
  const topicIdByKey = new Map();
  (topicRows || []).forEach((t) => {
    if (!topicIdByKey.has(t.legacy_topic_id) || t.owner_id === userId) topicIdByKey.set(t.legacy_topic_id, t.id);
  });

  // 1. Profile (update only if newer than cloud or cloud is fresh un-onboarded)
  if (d.profile) {
    const cloudProf = cloudCore?.profileRow;
    const isCloudDefault = cloudProf && !cloudProf.onboarding_completed && Date.parse(cloudProf.updated_at) <= Date.parse(cloudProf.created_at) + 2000;
    const backupMs = parseTsMs(d.profile._backupTs || backupCreatedAt);
    const cloudMs = parseTsMs(cloudProf?.updated_at);
    if (!cloudProf || isCloudDefault || backupMs > cloudMs) {
      const row = mapLocalProfileToCloudRow(userId, d.profile);
      const { error } = await supabase.from('profiles').upsert(row, { onConflict: 'id' });
      if (error) throw error;
      appliedCount++;
    } else {
      skippedNewerCount++;
    }
  }

  // 2. Custom Subjects (+ units + topics)
  const existingSubById = new Map((cloudCore?.customSubjects || []).map((s) => [s.id, s]));
  const existingSubNatural = new Set(
    (cloudCore?.customSubjects || []).map(
      (s) => `${String(s.code || '').trim().toLowerCase()}::${String(s.title || '').trim().toLowerCase()}::${parseSemesterNumber(s.semester)}`
    )
  );
  for (const rawSub of d.customSubjects) {
    const sub = stripUntrustedOwnershipFields(rawSub);
    const nk = `${String(sub.code || '').trim().toLowerCase()}::${String(sub.title || '').trim().toLowerCase()}::${parseSemesterNumber(sub.semester)}`;
    const existing = existingSubById.get(sub.id);
    if (!existing && existingSubNatural.has(nk)) {
      skippedDuplicateCount++;
      continue;
    }
    if (existing && parseTsMs(existing._cloudUpdatedAt) >= parseTsMs(sub.updatedAt || backupCreatedAt)) {
      skippedNewerCount++;
      continue;
    }
    existingSubNatural.add(nk);

    const subRow = {
      legacy_key: sub.id,
      owner_id: userId,
      university_id: normalizeNullableFk(sub.universityId || ''),
      course_id: normalizeNullableFk(sub.courseId || ''),
      semester_number: parseSemesterNumber(sub.semester),
      branch_id: sub.branchId || 'all',
      code: sub.code || 'ENG 100',
      title: sub.title || 'Custom Subject',
      short_name: sub.shortName || sub.title || 'Custom',
      department: sub.department || 'Engineering Department',
      category: sub.category || 'Core Engineering',
      credits: Number(sub.credits ?? 4),
      color: sub.color || null,
      badge_text: sub.badgeText || null,
      weekly_hours: sub.weeklyHours || null,
      description: sub.description || '',
      source_type: sub.source === 'imported' ? 'imported' : 'custom',
      is_verified: false,
      is_sample: false,
      imported_from: sub.importedFrom || null,
      import_date: sub.importDate || null,
      learning_objectives: Array.isArray(sub.learningObjectives) ? sub.learningObjectives : [],
      recommended_resources: Array.isArray(sub.recommendedResources) ? sub.recommendedResources : [],
      important_questions: Array.isArray(sub.importantQuestions) ? sub.importantQuestions : []
    };
    const { data: savedSub, error: subErr } = await supabase
      .from('subjects')
      .upsert(subRow, { onConflict: 'owner_id,legacy_key' })
      .select('id')
      .single();
    if (subErr) throw subErr;
    subjectIdByKey.set(sub.id, savedSub.id);

    const units = Array.isArray(sub.units) ? sub.units : [];
    for (let uIdx = 0; uIdx < units.length; uIdx++) {
      const u = units[uIdx];
      const unitNum = Number.parseInt(u.unitNumber, 10) || uIdx + 1;
      const { data: savedUnit, error: uErr } = await supabase
        .from('subject_units')
        .upsert(
          {
            subject_id: savedSub.id,
            owner_id: userId,
            unit_number: unitNum,
            unit_title: u.unitTitle || `Unit ${unitNum}`,
            sort_order: uIdx + 1
          },
          { onConflict: 'subject_id,owner_id,unit_number' }
        )
        .select('id')
        .single();
      if (uErr) throw uErr;

      const topics = Array.isArray(u.topics) ? u.topics : [];
      if (topics.length > 0) {
        const topicPayload = topics.map((t, tIdx) => ({
          legacy_topic_id: String(t.id || `top-${unitNum}-${tIdx + 1}`),
          subject_id: savedSub.id,
          unit_id: savedUnit.id,
          owner_id: userId,
          name: t.name || 'Topic',
          is_custom: t.isCustom !== false,
          sort_order: tIdx + 1
        }));
        const { error: topErr } = await supabase
          .from('subject_topics')
          .upsert(topicPayload, { onConflict: 'owner_id,subject_id,legacy_topic_id' });
        if (topErr) throw topErr;
      }
    }
    appliedCount++;
  }

  // 3. Subject Overrides
  const cloudOverrides = cloudCore?.subjectOverrides || {};
  for (const [subKey, rawPatch] of Object.entries(d.subjectOverrides)) {
    const patch = stripUntrustedOwnershipFields(rawPatch);
    const existing = cloudOverrides[subKey];
    if (existing && parseTsMs(existing._cloudUpdatedAt) >= parseTsMs(patch.updatedAt || backupCreatedAt)) {
      skippedNewerCount++;
      continue;
    }
    const { error } = await supabase.from('student_enrollments').upsert(
      {
        student_id: userId,
        subject_id: subjectIdByKey.get(subKey) || null,
        subject_key: subKey,
        semester_number: parseSemesterNumber(patch.semester),
        custom_title: patch.title ?? null,
        custom_short_name: patch.shortName ?? null,
        custom_code: patch.code ?? null,
        custom_credits: patch.credits !== undefined ? Number(patch.credits) : null,
        custom_category: patch.category ?? null,
        custom_department: patch.department ?? null,
        custom_weekly_hours: patch.weeklyHours ?? null,
        custom_color: patch.color ?? null,
        custom_badge_text: patch.badgeText ?? null,
        custom_description: patch.description ?? null,
        custom_units: patch.units ?? null,
        custom_important_questions: patch.importantQuestions ?? null,
        custom_learning_objectives: patch.learningObjectives ?? null,
        custom_recommended_resources: patch.recommendedResources ?? null,
        is_active: true
      },
      { onConflict: 'student_id,subject_key' }
    );
    if (error) throw error;
    appliedCount++;
  }

  // 4. Learning Progress (additive completion — never uncompletes newer/existing progress)
  const existingTopicMeta = cloudCore?.completedTopicMeta || {};
  for (const [subKey, topicIds] of Object.entries(d.completedTopics)) {
    for (const topicKey of topicIds) {
      const meta = existingTopicMeta[`${subKey}::${topicKey}`];
      if (meta?.completed) {
        skippedDuplicateCount++;
        continue;
      }
      if (meta && !meta.completed && parseTsMs(meta.updatedAt) >= parseTsMs(backupCreatedAt)) {
        skippedNewerCount++;
        continue;
      }
      const { error } = await supabase.from('learning_progress').upsert(
        {
          student_id: userId,
          subject_id: subjectIdByKey.get(subKey) || null,
          subject_key: subKey,
          topic_id: topicIdByKey.get(topicKey) || null,
          topic_key: topicKey,
          completed: true,
          completed_at: backupCreatedAt
        },
        { onConflict: 'student_id,subject_key,topic_key' }
      );
      if (error) throw error;
      appliedCount++;
    }
  }

  // Generic safe additive array restorer with conflict & natural duplicate prevention
  const restoreArrayDomain = async ({
    items,
    cloudItems,
    table,
    onConflict,
    getId = (x) => x.id,
    getCloudTs = (x) => parseTsMs(x._cloudUpdatedAt || x.updatedAt || x.created_at),
    getBackupTs = (x) => parseTsMs(x.updatedAt || x.createdAt || backupCreatedAt),
    getNaturalKey = null,
    allowUpdate = true,
    buildRow
  }) => {
    const existingById = new Map();
    const existingNatural = new Set();
    cloudItems.forEach((c) => {
      const cid = getId(c);
      if (cid) existingById.set(String(cid), c);
      if (getNaturalKey) {
        const nk = getNaturalKey(c);
        if (nk) existingNatural.add(nk);
      }
    });

    const seenIds = new Set();
    const seenNaturals = new Set();

    for (const rawItem of items) {
      const item = stripUntrustedOwnershipFields(rawItem);
      const id = String(getId(item) || '');
      const nk = getNaturalKey ? getNaturalKey(item) : null;

      if ((id && seenIds.has(id)) || (nk && seenNaturals.has(nk))) {
        skippedDuplicateCount++;
        continue;
      }
      if (id) seenIds.add(id);
      if (nk) seenNaturals.add(nk);

      const existing = id ? existingById.get(id) : null;
      if (existing) {
        if (!allowUpdate) {
          skippedDuplicateCount++;
          continue;
        }
        if (getCloudTs(existing) >= getBackupTs(item)) {
          skippedNewerCount++;
          continue;
        }
      } else if (nk && existingNatural.has(nk)) {
        skippedDuplicateCount++;
        continue;
      }

      const row = buildRow(item);
      const { error } = await supabase.from(table).upsert(row, { onConflict });
      if (error) throw error;
      if (nk) existingNatural.add(nk);
      appliedCount++;
    }
  };

  // 5. Assignments
  await restoreArrayDomain({
    items: d.assignments,
    cloudItems: cloudCore?.assignments || [],
    table: 'assignments',
    onConflict: 'student_id,client_id',
    getNaturalKey: (a) => `${String(a.title || '').trim().toLowerCase()}::${String(a.subjectCode || '').trim().toLowerCase()}::${a.dueDate || ''}`,
    buildRow: (a) => ({
      student_id: userId,
      client_id: a.id,
      subject_id: subjectIdByKey.get(a.subjectId) || null,
      subject_key: a.subjectId || null,
      subject_code: a.subjectCode || 'ASG',
      title: a.title || 'Untitled Assignment',
      due_date: normalizeNullableFk(a.dueDate || ''),
      status: ['Submitted', 'In Progress', 'Pending'].includes(a.status) ? a.status : 'Pending'
    })
  });

  // 6. Study Tasks & Today's Quick Checklist
  const buildStudyTaskRow = (t, listScope, defaultTaskType) => {
    const status = ['completed', 'in-progress', 'pending'].includes(t.status)
      ? t.status
      : t.completed
      ? 'completed'
      : 'pending';
    return {
      student_id: userId,
      list_scope: listScope,
      client_id: t.id,
      title: t.title || 'Untitled Task',
      description: t.description || '',
      subject_name: t.subject || 'General Study',
      subject_tag: t.subjectTag || null,
      due_date: normalizeDateStr(t.dueDate || ''),
      due_time: t.dueTime || null,
      estimated_minutes: Number.isFinite(Number(t.estimatedMinutes)) ? Number(t.estimatedMinutes) : null,
      priority: ['high', 'medium', 'low'].includes(t.priority) ? t.priority : 'medium',
      task_type: t.type || defaultTaskType,
      status,
      completed: status === 'completed' || Boolean(t.completed)
    };
  };

  await restoreArrayDomain({
    items: d.tasks,
    cloudItems: cloudCore?.tasks || [],
    table: 'study_tasks',
    onConflict: 'student_id,list_scope,client_id',
    getNaturalKey: (t) => `${String(t.title || '').trim().toLowerCase()}::${t.dueDate || ''}`,
    buildRow: (t) => buildStudyTaskRow(t, 'planner', 'study')
  });

  await restoreArrayDomain({
    items: d.todayChecklist || [],
    cloudItems: cloudExt?.todayChecklist || [],
    table: 'study_tasks',
    onConflict: 'student_id,list_scope,client_id',
    getNaturalKey: (t) => `${String(t.title || '').trim().toLowerCase()}::${t.dueDate || ''}`,
    buildRow: (t) => buildStudyTaskRow(t, 'today_checklist', 'checklist')
  });

  // 7. Study Sessions
  await restoreArrayDomain({
    items: d.studySessions,
    cloudItems: cloudCore?.studySessions || [],
    table: 'study_sessions',
    onConflict: 'student_id,client_id',
    allowUpdate: false,
    getNaturalKey: (s) => `${s.date || ''}::${s.minutes}::${String(s.subject || '').trim().toLowerCase()}::${String(s.topic || '').trim().toLowerCase()}`,
    buildRow: (s) => {
      const ms = Number.isFinite(Number(s.timestamp)) ? Number(s.timestamp) : Date.now();
      return {
        student_id: userId,
        client_id: s.id,
        subject_id: null,
        subject_code: s.subject || 'GEN',
        topic: s.topic || '',
        session_date: normalizeDateStr(s.date || '') || new Date(ms).toISOString().split('T')[0],
        minutes: clampMinutes(s.minutes) || 25,
        session_type: s.type || 'pomodoro',
        logged_at_ms: ms,
        logged_at: new Date(ms).toISOString()
      };
    }
  });

  // 8. Note Folders
  await restoreArrayDomain({
    items: d.noteFolders,
    cloudItems: cloudCore?.noteFolders || [],
    table: 'note_folders',
    onConflict: 'student_id,client_id',
    getNaturalKey: (f) => String(f.name || '').trim().toLowerCase(),
    buildRow: (f) => ({
      student_id: userId,
      client_id: f.id,
      name: f.name,
      color: f.color || '#2d5a3f'
    })
  });

  // 9. Notes (preserving revisedNoteIds & recentNoteIds state cleanly)
  const revisedSet = new Set(Array.isArray(previewResult.normalizedDomains?.revisedNoteIds) ? previewResult.normalizedDomains.revisedNoteIds : []);
  const recentOrder = Array.isArray(previewResult.normalizedDomains?.recentNoteIds) ? previewResult.normalizedDomains.recentNoteIds : [];
  await restoreArrayDomain({
    items: d.notes,
    cloudItems: cloudCore?.notes || [],
    table: 'notes',
    onConflict: 'student_id,client_id',
    getNaturalKey: (n) => `${String(n.title || '').trim().toLowerCase()}::${String(n.subjectCode || '').trim().toLowerCase()}::${String(n.content || '').slice(0, 120)}`,
    buildRow: (n) => {
      const recentIdx = recentOrder.indexOf(n.id);
      const fallbackLastViewed = recentIdx >= 0 ? new Date(Date.now() - recentIdx * 1000).toISOString() : null;
      return {
        student_id: userId,
        client_id: n.id,
        title: n.title || 'Untitled Note',
        description: n.description || '',
        subject_name: n.subjectTitle || 'General Engineering',
        subject_code: n.subjectCode || 'MATH 101',
        folder_client_id: n.folderId || 'default',
        content: n.content || '',
        tags: Array.isArray(n.tags) ? n.tags : [],
        is_pinned: Boolean(n.isPinned),
        is_favorite: Boolean(n.isFavorite),
        is_revised: Boolean(n.isRevised || revisedSet.has(n.id)),
        is_python_note: Boolean(n.isPythonNote),
        python_category: n.pythonCategory || 'Python Basics',
        last_viewed_at: n.lastViewedAt || fallbackLastViewed,
        display_created_at: n.createdAt || null,
        display_updated_at: n.updatedAt || null
      };
    }
  });

  // Backfill revisedNoteIds / recentNoteIds flags on existing cloud notes that lacked them without overwriting newer content
  const cloudNoteById = new Map((cloudCore?.notes || []).map((n) => [n.id, n]));
  const noteFlagTargetIds = new Set([...revisedSet, ...recentOrder]);
  for (const noteId of noteFlagTargetIds) {
    const existingCloudNote = cloudNoteById.get(noteId);
    if (!existingCloudNote) continue;
    const patch = {};
    if (revisedSet.has(noteId) && !existingCloudNote.isRevised) {
      patch.is_revised = true;
    }
    const recentIdx = recentOrder.indexOf(noteId);
    if (recentIdx >= 0 && !existingCloudNote.lastViewedAt) {
      patch.last_viewed_at = new Date(Date.now() - recentIdx * 1000).toISOString();
    }
    if (Object.keys(patch).length > 0) {
      const { error } = await supabase
        .from('notes')
        .update(patch)
        .eq('student_id', userId)
        .eq('client_id', noteId);
      if (error) throw error;
    }
  }

  // 10. Planned Sessions & Upcoming Exams
  await restoreArrayDomain({
    items: d.plannedSessions,
    cloudItems: cloudExt?.plannedSessions || [],
    table: 'planned_sessions',
    onConflict: 'student_id,client_id',
    getNaturalKey: (p) => `${p.date}::${String(p.topic || '').trim().toLowerCase()}::${p.startTime || ''}`,
    buildRow: (p) => ({
      student_id: userId,
      client_id: p.id,
      subject_id: subjectIdByKey.get(p.subjectId) || null,
      subject_key: p.subjectId || null,
      subject_code: p.subjectCode || null,
      subject_name: p.subjectName || null,
      session_date: p.date,
      start_time: p.startTime || null,
      end_time: p.endTime || null,
      topic: p.topic,
      priority: ['high', 'medium', 'low'].includes(p.priority) ? p.priority : 'medium',
      session_type: p.type || 'study',
      completed: Boolean(p.completed)
    })
  });

  await restoreArrayDomain({
    items: d.upcomingExams,
    cloudItems: cloudExt?.upcomingExams || [],
    table: 'examination_schedules',
    onConflict: 'student_id,client_id',
    getNaturalKey: (e) => `${e.date}::${String(e.subjectCode || '').trim().toLowerCase()}::${String(e.examType || e.title || '').trim().toLowerCase()}`,
    buildRow: (e) => ({
      student_id: userId,
      client_id: e.id,
      subject_id: subjectIdByKey.get(e.subjectId) || null,
      subject_key: e.subjectId || null,
      subject_code: e.subjectCode || null,
      subject_name: e.subjectName || null,
      subject_title: e.subjectTitle || null,
      exam_type: e.examType || null,
      title: e.title || e.examType || 'Examination',
      exam_date: e.date,
      exam_time: e.time || null,
      room: e.room || null,
      syllabus_units: e.syllabusUnits || null,
      target_score: e.targetScore || null,
      notes: e.notes || null
    })
  });

  // 11. Python Academy progress
  const existingPyModSet = new Set(cloudExt?.pythonCompletedLessons || []);
  for (const modId of d.pythonCompletedLessons) {
    if (existingPyModSet.has(modId)) {
      skippedDuplicateCount++;
      continue;
    }
    const { error } = await supabase.from('python_module_progress').upsert(
      { student_id: userId, module_id: modId, completed: true, completed_at: backupCreatedAt },
      { onConflict: 'student_id,module_id' }
    );
    if (error) throw error;
    appliedCount++;
  }

  const cloudPyEx = cloudExt?.pythonPracticeProgress || {};
  const exIds = new Set([
    ...Object.keys(d.pythonPracticeProgress || {}),
    ...Object.keys(d.pythonSavedCode || {})
  ]);
  for (const exId of exIds) {
    const entry = d.pythonPracticeProgress[exId] || {};
    const existing = cloudPyEx[exId];
    if (existing && parseTsMs(existing.updatedAt) >= parseTsMs(entry.updatedAt || entry.solvedAt || backupCreatedAt)) {
      skippedNewerCount++;
      continue;
    }
    const { error } = await supabase.from('python_exercise_progress').upsert(
      {
        student_id: userId,
        exercise_id: exId,
        solved: Boolean(entry.solved),
        solved_at: entry.solvedAt || null,
        tests_passed: Number(entry.testsPassed ?? 0),
        total_tests: Number(entry.totalTests ?? 0),
        saved_code: d.pythonSavedCode?.[exId] ?? existing?.saved_code ?? null
      },
      { onConflict: 'student_id,exercise_id' }
    );
    if (error) throw error;
    appliedCount++;
  }

  await restoreArrayDomain({
    items: d.pythonPracticeHistory,
    cloudItems: cloudExt?.pythonPracticeHistory || [],
    table: 'python_practice_attempts',
    onConflict: 'student_id,client_id',
    allowUpdate: false,
    buildRow: (h) => ({
      student_id: userId,
      client_id: h.id,
      exercise_id: h.exerciseId,
      exercise_title: h.title || null,
      attempt_type: h.type === 'test' ? 'test' : 'run',
      success: Boolean(h.success),
      duration_ms: Number(h.durationMs ?? 0),
      display_time: h.time || null
    })
  });

  // 12. Video Hub (merge completed + watchLater + recentlyWatched by video_id without losing flags)
  const cloudVidMap = new Map((cloudExt?.rawRows?.videoProgress || []).map((v) => [v.video_id, v]));
  const backupRecentMap = new Map((d.recentlyWatchedVideos || []).map((v) => [v.videoId, v]));
  const completedVidSet = new Set(d.completedVideos || []);
  const watchLaterVidSet = new Set(d.watchLaterVideos || []);
  const allVideoIds = new Set([...completedVidSet, ...watchLaterVidSet, ...backupRecentMap.keys()]);

  for (const vidId of allVideoIds) {
    const existing = cloudVidMap.get(vidId);
    const recent = backupRecentMap.get(vidId);
    const nextCompleted = Boolean(existing?.is_completed || completedVidSet.has(vidId));
    const nextWatchLater = Boolean(existing?.is_watch_later || watchLaterVidSet.has(vidId));
    const existingWatchMs = parseTsMs(existing?.last_watched_at);
    const recentWatchMs = parseTsMs(recent?.watchedAt);
    const keepExistingWatch = existingWatchMs >= recentWatchMs;

    if (
      existing &&
      existing.is_completed === nextCompleted &&
      existing.is_watch_later === nextWatchLater &&
      keepExistingWatch
    ) {
      skippedDuplicateCount++;
      continue;
    }

    const { error } = await supabase.from('video_progress').upsert(
      {
        student_id: userId,
        video_id: vidId,
        is_completed: nextCompleted,
        is_watch_later: nextWatchLater,
        last_watched_at: keepExistingWatch ? existing?.last_watched_at || null : recent?.watchedAt || null,
        progress_seconds: keepExistingWatch ? existing?.progress_seconds ?? 0 : Number(recent?.progressSeconds ?? 0),
        video_title: recent?.title || existing?.video_title || null,
        subject_key: recent?.subjectId || existing?.subject_key || null,
        subject_code: recent?.subjectCode || existing?.subject_code || null,
        subject_title: recent?.subjectTitle || existing?.subject_title || null,
        channel: recent?.channel || existing?.channel || null,
        youtube_id: recent?.youtubeId || existing?.youtube_id || null,
        duration: recent?.duration || existing?.duration || null,
        level: recent?.level || existing?.level || null
      },
      { onConflict: 'student_id,video_id' }
    );
    if (error) throw error;
    appliedCount++;
  }

  await restoreArrayDomain({
    items: d.customVideos,
    cloudItems: cloudExt?.customVideos || [],
    table: 'custom_videos',
    onConflict: 'student_id,client_id',
    buildRow: (v) => ({
      student_id: userId,
      client_id: v.id,
      subject_key: v.subjectId || null,
      subject_code: v.subjectCode || null,
      subject_title: v.subjectTitle || null,
      unit_number: Number(v.unitNumber || 1),
      unit_title: v.unitTitle || null,
      topic_name: v.topicName || null,
      title: v.title,
      channel: v.channel || null,
      instructor: v.instructor || null,
      youtube_id: v.youtubeId,
      duration: v.duration || null,
      duration_seconds: Number(v.durationSeconds ?? 0),
      level: v.level || 'Intermediate',
      views: v.views || 'Student Curated',
      popularity_score: Number(v.popularityScore ?? 85),
      added_date: normalizeDateStr(v.addedDate || ''),
      description: v.description || null,
      related_notes: Array.isArray(v.relatedNotes) ? v.relatedNotes : [],
      topics_covered: Array.isArray(v.topicsCovered) ? v.topicsCovered : []
    })
  });

  await restoreArrayDomain({
    items: d.videoPlaylists,
    cloudItems: cloudExt?.videoPlaylists || [],
    table: 'video_playlists',
    onConflict: 'student_id,client_id',
    buildRow: (p) => ({
      student_id: userId,
      client_id: p.id,
      title: p.title,
      description: p.description || null,
      subject_key: p.subjectId || null,
      subject_code: p.subjectCode || null,
      nptel_url: p.nptelUrl || null,
      video_ids: Array.isArray(p.videoIds) ? p.videoIds : [],
      is_custom: p.isCustom !== false
    })
  });

  await restoreArrayDomain({
    items: d.videoBookmarks,
    cloudItems: cloudExt?.videoBookmarks || [],
    table: 'video_bookmarks',
    onConflict: 'student_id,client_id',
    buildRow: (b) => ({
      student_id: userId,
      client_id: b.id,
      video_id: b.videoId,
      video_title: b.videoTitle || null,
      subject_title: b.subjectTitle || null,
      timestamp_formatted: b.timestamp || '00:00',
      timestamp_seconds: Number(b.seconds ?? 0),
      note: b.note || 'Key concept note'
    })
  });

  // 13. Exam Prep, Mock Tests, Quizzes & Daily Challenges
  await restoreArrayDomain({
    items: d.customQuestions,
    cloudItems: cloudExt?.customQuestions || [],
    table: 'custom_questions',
    onConflict: 'student_id,client_id',
    buildRow: (q) => ({
      student_id: userId,
      client_id: q.id,
      subject_code: q.subjectCode || 'GENERAL',
      subject_title: q.subjectTitle || null,
      unit: q.unit || null,
      topic: q.topic || null,
      difficulty: q.difficulty || 'Medium',
      question: q.question,
      code_snippet: q.codeSnippet || null,
      options: Array.isArray(q.options) ? q.options : [],
      correct_index: Number(q.correctIndex ?? 0),
      explanation: q.explanation || null,
      is_sample: Boolean(q.isSample)
    })
  });

  await restoreArrayDomain({
    items: d.mockTestResults,
    cloudItems: cloudExt?.mockTestResults || [],
    table: 'mock_test_results',
    onConflict: 'student_id,client_id',
    allowUpdate: false,
    buildRow: (r) => ({
      student_id: userId,
      client_id: r.id,
      test_title: r.testTitle,
      subject_code: r.subjectCode || null,
      subject_title: r.subjectTitle || null,
      total_questions: Number(r.totalQuestions),
      score: Number(r.score ?? 0),
      incorrect_count: Number(r.incorrectCount ?? 0),
      unanswered_count: Number(r.unansweredCount ?? 0),
      percentage: Math.min(100, Math.max(0, Number(r.percentage ?? 0))),
      time_spent_seconds: Number(r.timeSpentSeconds ?? 0),
      question_results: Array.isArray(r.questionResults) ? r.questionResults : [],
      display_date: r.date || null,
      recorded_at_ms: Number.isFinite(Number(r.timestamp)) ? Number(r.timestamp) : null
    })
  });

  const existingBQSet = new Set(cloudExt?.bookmarkedQuestions || []);
  for (const qKey of d.bookmarkedQuestions || []) {
    if (existingBQSet.has(qKey)) {
      skippedDuplicateCount++;
      continue;
    }
    const { error } = await supabase
      .from('bookmarked_questions')
      .upsert({ student_id: userId, question_key: qKey }, { onConflict: 'student_id,question_key' });
    if (error) throw error;
    appliedCount++;
  }

  await restoreArrayDomain({
    items: d.examRevisionChecklist,
    cloudItems: cloudExt?.examRevisionChecklist || [],
    table: 'exam_revision_items',
    onConflict: 'student_id,client_id',
    buildRow: (i) => ({
      student_id: userId,
      client_id: i.id,
      text: i.text,
      subject_code: i.subjectCode || 'GENERAL',
      completed: Boolean(i.completed)
    })
  });

  await restoreArrayDomain({
    items: d.quizHistory,
    cloudItems: cloudExt?.quizHistory || [],
    table: 'quiz_history',
    onConflict: 'student_id,client_id',
    allowUpdate: false,
    buildRow: (q) => ({
      student_id: userId,
      client_id: q.id,
      subject_key: q.subjectId || null,
      subject_code: q.subjectCode || null,
      subject_title: q.subjectTitle || null,
      score: Number(q.score ?? 0),
      total: Number(q.total),
      percentage: Math.min(100, Math.max(0, Number(q.percentage ?? 0))),
      display_date: q.date || null,
      recorded_at_ms: Number.isFinite(Number(q.timestamp)) ? Number(q.timestamp) : null
    })
  });

  const cloudDaily = cloudExt?.dailyChallenges || {};
  for (const [chalId, rawEntry] of Object.entries(d.dailyChallenges || {})) {
    const entry = stripUntrustedOwnershipFields(rawEntry);
    const existing = cloudDaily[chalId];
    if (existing && parseTsMs(existing.updatedAt || existing.completedAt) >= parseTsMs(entry.updatedAt || entry.completedAt || backupCreatedAt)) {
      skippedNewerCount++;
      continue;
    }
    const { error } = await supabase.from('daily_challenge_completions').upsert(
      {
        student_id: userId,
        challenge_id: chalId,
        option_chosen: Number(entry.optionChosen ?? 0),
        is_correct: Boolean(entry.isCorrect),
        completed_at: entry.completedAt || backupCreatedAt
      },
      { onConflict: 'student_id,challenge_id' }
    );
    if (error) throw error;
    appliedCount++;
  }

  // 14. AI Conversations + Messages
  const cloudConvMap = new Map((cloudExt?.aiConversations || []).map((c) => [c.id, c]));
  for (const rawConv of d.aiConversations || []) {
    const conv = stripUntrustedOwnershipFields(rawConv);
    const existing = cloudConvMap.get(conv.id);
    if (existing && parseTsMs(existing.updatedAt) >= parseTsMs(conv.updatedAt || conv.createdAt || backupCreatedAt)) {
      skippedNewerCount++;
      continue;
    }
    const { data: savedConv, error: cErr } = await supabase
      .from('ai_conversations')
      .upsert(
        {
          student_id: userId,
          client_id: conv.id,
          subject_id: subjectIdByKey.get(conv.subjectId) || null,
          subject_key: conv.subjectId || null,
          subject_code: conv.subjectCode || null,
          subject_title: conv.subjectTitle || null,
          title: conv.title || 'New Engineering Study Chat',
          mode: ['beginner', 'intermediate', 'advanced'].includes(conv.mode) ? conv.mode : 'intermediate'
        },
        { onConflict: 'student_id,client_id' }
      )
      .select('id')
      .single();
    if (cErr) throw cErr;

    const msgs = Array.isArray(conv.messages) ? conv.messages : [];
    if (msgs.length > 0) {
      const msgRows = msgs.map((m, idx) => ({
        conversation_id: savedConv.id,
        student_id: userId,
        client_id: String(m.id || `msg-${idx + 1}`),
        role: ['user', 'assistant', 'system'].includes(m.role) ? m.role : 'user',
        content: String(m.content || ''),
        mode: m.mode || null,
        subject_key: m.subjectId || conv.subjectId || null,
        unit_number: Number.isFinite(Number(m.unitNumber)) ? Number(m.unitNumber) : null,
        topic_name: m.topicName || null,
        is_demo: Boolean(m.isDemo),
        provider: m.provider || null,
        model: m.model || null,
        seq_no: idx + 1
      }));
      const { error: mErr } = await supabase
        .from('ai_messages')
        .upsert(msgRows, { onConflict: 'conversation_id,client_id', ignoreDuplicates: true });
      if (mErr) throw mErr;
    }
    appliedCount++;
  }

  return {
    appliedCount,
    skippedNewerCount,
    skippedDuplicateCount
  };
}
