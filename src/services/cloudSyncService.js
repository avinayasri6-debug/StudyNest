import { supabase, isSupabaseConfigured } from './supabaseClient';
import { getBranchByName } from '../data/branchesData';
import { getUniversityByName } from '../data/universitiesData';
import { parseSemesterNumber } from '../data/curriculumData';

export const SYNC_STATUS = {
  SYNCED: 'Synced',
  SYNCING: 'Syncing',
  OFFLINE: 'Offline',
  FAILED: 'Sync failed'
};

const QUEUE_KEY_PREFIX = 'sagevanta_sync_queue_v1_';
const CACHE_KEY_PREFIX = 'sagevanta_cloud_cache_v1_';

function normalizeNullableFk(val) {
  if (typeof val !== 'string') return val ?? null;
  const trimmed = val.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function parseTsMs(value) {
  if (!value) return 0;
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  const ms = Date.parse(String(value));
  return Number.isFinite(ms) ? ms : 0;
}

function clampStudyMinutes(mins) {
  const n = Number.parseInt(mins, 10);
  if (!Number.isFinite(n) || n < 1) return 1;
  return Math.min(1440, n);
}

function normalizeTaskStatus(t) {
  if (t?.status === 'completed' || t?.status === 'in-progress' || t?.status === 'pending') {
    return t.status;
  }
  return t?.completed ? 'completed' : 'pending';
}

function normalizeAssignmentStatus(status) {
  if (status === 'Submitted' || status === 'In Progress' || status === 'Pending') {
    return status;
  }
  return 'Pending';
}

function getQueueKey(userId) {
  return `${QUEUE_KEY_PREFIX}${userId}`;
}

function getCacheKey(userId) {
  return `${CACHE_KEY_PREFIX}${userId}`;
}

/**
 * Reads per-user pending offline mutation queue from localStorage.
 */
export function loadPendingSyncQueue(userId) {
  if (!userId) return [];
  try {
    const raw = localStorage.getItem(getQueueKey(userId));
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/**
 * Persists per-user pending offline mutation queue without modifying user studynest_* keys.
 */
export function savePendingSyncQueue(userId, queue) {
  if (!userId) return;
  try {
    localStorage.setItem(getQueueKey(userId), JSON.stringify(queue || []));
  } catch (err) {
    console.warn('Unable to persist pending sync queue:', err?.message);
  }
}

/**
 * Enqueues or coalesces an offline cloud mutation for the authenticated student.
 */
export function enqueueSyncOperation(userId, op) {
  if (!userId || !op) return [];
  const current = loadPendingSyncQueue(userId);
  const dedupeKey = op.dedupeKey || null;
  const filtered = dedupeKey
    ? current.filter((item) => item.dedupeKey !== dedupeKey)
    : current;
  const next = [
    ...filtered,
    {
      ...op,
      enqueuedAt: op.enqueuedAt || new Date().toISOString()
    }
  ];
  savePendingSyncQueue(userId, next);
  return next;
}

/**
 * Reads per-user cached cloud state for offline resilience across reloads.
 */
export function loadUserCloudCache(userId) {
  if (!userId) return null;
  try {
    const raw = localStorage.getItem(getCacheKey(userId));
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

/**
 * Stores per-user cloud snapshot separately from global studynest_* keys.
 */
export function saveUserCloudCache(userId, snapshot) {
  if (!userId) return;
  try {
    localStorage.setItem(getCacheKey(userId), JSON.stringify(snapshot || {}));
  } catch (err) {
    console.warn('Unable to cache cloud workspace snapshot:', err?.message);
  }
}

/**
 * Maps frontend profile object to public.profiles row payload.
 */
export function mapLocalProfileToCloudRow(userId, profile = {}) {
  const matchedUni = profile.universityId
    ? { id: profile.universityId }
    : getUniversityByName(profile.college);
  const matchedBranch = profile.branchId
    ? { id: profile.branchId }
    : getBranchByName(profile.branch);
  const semNum = parseSemesterNumber(profile.semester);

  return {
    id: userId,
    full_name: (profile.name || 'Engineering Student').trim() || 'Engineering Student',
    avatar_data_url: profile.profilePic || null,
    university_id: normalizeNullableFk(matchedUni?.id || ''),
    college_name: (profile.college || 'Engineering Institute of Technology').trim(),
    course_id: normalizeNullableFk(profile.courseId || ''),
    degree: profile.degree || 'B.Tech',
    branch_id: profile.branchId || matchedBranch?.id || 'cse',
    branch_name: profile.branch || 'Computer Science and Engineering',
    active_semester_number: semNum,
    semester_label: profile.semester || `Semester ${semNum}`,
    academic_year: profile.year || 'First Year',
    admission_batch: profile.admissionBatch || '2024 - 2028',
    curriculum_regulation: profile.curriculum || 'AICTE 2024 Model Curriculum',
    onboarding_completed: Boolean(profile.onboardingCompleted),
    weekly_hours_target: Number(profile.studyGoals?.weeklyHoursTarget ?? 20),
    daily_target_hours: Number(profile.studyGoals?.dailyTargetHours ?? 3.5),
    primary_focus: profile.studyGoals?.primaryFocus || 'Python Academy & Linear Algebra',
    target_grade: profile.studyGoals?.targetGrade || 'Excellence (Grade A / 9.0+ GPA)',
    personal_motto: profile.studyGoals?.personalMotto || 'Consistent daily problem solving builds mastery.'
  };
}

/**
 * Maps public.profiles database row to frontend profile shape.
 */
export function mapCloudProfileToLocal(row, baseProfile = {}) {
  if (!row) return null;
  return {
    ...baseProfile,
    name: row.full_name || baseProfile.name || 'Engineering Student',
    college: row.college_name || baseProfile.college || 'Engineering Institute of Technology',
    universityId: row.university_id || undefined,
    courseId: row.course_id || undefined,
    degree: row.degree || baseProfile.degree || 'B.Tech',
    branch: row.branch_name || baseProfile.branch || 'Computer Science and Engineering',
    branchId: row.branch_id || baseProfile.branchId || 'cse',
    year: row.academic_year || baseProfile.year || 'First Year',
    semester: row.semester_label || `Semester ${row.active_semester_number || 1}`,
    admissionBatch: row.admission_batch || baseProfile.admissionBatch || '2024 - 2028',
    curriculum: row.curriculum_regulation || baseProfile.curriculum || 'AICTE 2024 Model Curriculum',
    profilePic: row.avatar_data_url ?? baseProfile.profilePic ?? null,
    onboardingCompleted:
      typeof row.onboarding_completed === 'boolean'
        ? row.onboarding_completed
        : Boolean(baseProfile.onboardingCompleted),
    studyGoals: {
      weeklyHoursTarget: Number(row.weekly_hours_target ?? baseProfile.studyGoals?.weeklyHoursTarget ?? 20),
      dailyTargetHours: Number(row.daily_target_hours ?? baseProfile.studyGoals?.dailyTargetHours ?? 3.5),
      primaryFocus: row.primary_focus || baseProfile.studyGoals?.primaryFocus || 'Python Academy & Linear Algebra',
      targetGrade: row.target_grade || baseProfile.studyGoals?.targetGrade || 'Excellence (Grade A / 9.0+ GPA)',
      personalMotto: row.personal_motto || baseProfile.studyGoals?.personalMotto || 'Consistent daily problem solving builds mastery.'
    },
    _cloudUpdatedAt: row.updated_at || null,
    _localUpdatedAt: row.updated_at || baseProfile._localUpdatedAt || null
  };
}

/**
 * Resolves catalog UUID maps so student rows can link catalog UUIDs when available, or fall back to NULL cleanly.
 */
async function fetchCatalogIdMaps(userId) {
  const [{ data: subRows }, { data: topicRows }] = await Promise.all([
    supabase
      .from('subjects')
      .select('id, legacy_key, owner_id')
      .or(`owner_id.is.null,owner_id.eq.${userId}`),
    supabase
      .from('subject_topics')
      .select('id, legacy_topic_id, owner_id')
      .or(`owner_id.is.null,owner_id.eq.${userId}`)
  ]);

  const subjectIdByKey = new Map();
  (subRows || []).forEach((s) => {
    // Prefer user-owned subject ID if duplicate legacy_key exists, otherwise catalog
    if (!subjectIdByKey.has(s.legacy_key) || s.owner_id === userId) {
      subjectIdByKey.set(s.legacy_key, s.id);
    }
  });

  const topicIdByKey = new Map();
  (topicRows || []).forEach((t) => {
    if (!topicIdByKey.has(t.legacy_topic_id) || t.owner_id === userId) {
      topicIdByKey.set(t.legacy_topic_id, t.id);
    }
  });

  return { subjectIdByKey, topicIdByKey };
}

/**
 * Fetches all 6 Phase 4A cloud domains for the authenticated user cleanly under RLS.
 */
export async function fetchUserCloudWorkspace(userId) {
  if (!isSupabaseConfigured() || !supabase || !userId) {
    throw new Error('Supabase client is not ready.');
  }

  const [
    profileRes,
    subjectsRes,
    unitsRes,
    topicsRes,
    enrollmentsRes,
    progressRes,
    assignmentsRes,
    tasksRes,
    sessionsRes,
    notesRes,
    foldersRes
  ] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', userId).maybeSingle(),
    supabase.from('subjects').select('*').eq('owner_id', userId).order('created_at', { ascending: false }),
    supabase.from('subject_units').select('*').eq('owner_id', userId).order('unit_number', { ascending: true }),
    supabase.from('subject_topics').select('*').eq('owner_id', userId).order('sort_order', { ascending: true }),
    supabase.from('student_enrollments').select('*').eq('student_id', userId),
    supabase.from('learning_progress').select('*').eq('student_id', userId),
    supabase.from('assignments').select('*').eq('student_id', userId).order('created_at', { ascending: false }),
    supabase.from('study_tasks').select('*').eq('student_id', userId).eq('list_scope', 'planner').order('created_at', { ascending: false }),
    supabase.from('study_sessions').select('*').eq('student_id', userId).order('logged_at', { ascending: false }),
    supabase.from('notes').select('*').eq('student_id', userId).order('updated_at', { ascending: false }),
    supabase.from('note_folders').select('*').eq('student_id', userId).order('created_at', { ascending: true })
  ]);

  const errors = [
    profileRes.error,
    subjectsRes.error,
    unitsRes.error,
    topicsRes.error,
    enrollmentsRes.error,
    progressRes.error,
    assignmentsRes.error,
    tasksRes.error,
    sessionsRes.error,
    notesRes.error,
    foldersRes.error
  ].filter(Boolean);

  if (errors.length > 0) {
    throw new Error(errors[0].message || 'Failed to load cloud data.');
  }

  // Reconstruct customSubjects with nested units & topics
  const unitsBySubject = new Map();
  (unitsRes.data || []).forEach((u) => {
    const list = unitsBySubject.get(u.subject_id) || [];
    list.push({
      _dbId: u.id,
      unitNumber: u.unit_number,
      unitTitle: u.unit_title,
      topics: []
    });
    unitsBySubject.set(u.subject_id, list);
  });

  const topicsByUnitDbId = new Map();
  (topicsRes.data || []).forEach((t) => {
    const list = topicsByUnitDbId.get(t.unit_id) || [];
    list.push({
      id: t.legacy_topic_id,
      name: t.name,
      isCustom: Boolean(t.is_custom)
    });
    topicsByUnitDbId.set(t.unit_id, list);
  });

  const customSubjects = (subjectsRes.data || []).map((s) => {
    const subUnits = (unitsBySubject.get(s.id) || []).map((u) => ({
      unitNumber: u.unitNumber,
      unitTitle: u.unitTitle,
      topics: topicsByUnitDbId.get(u._dbId) || []
    }));

    return {
      id: s.legacy_key,
      code: s.code,
      title: s.title,
      shortName: s.short_name || s.title,
      department: s.department || 'Engineering Department',
      category: s.category || 'Core Engineering',
      credits: Number(s.credits ?? 4),
      semester: Number(s.semester_number ?? 1),
      branchId: s.branch_id || 'all',
      color: s.color || undefined,
      badgeText: s.badge_text || undefined,
      weeklyHours: s.weekly_hours || undefined,
      description: s.description || '',
      verified: false,
      source: s.source_type === 'imported' ? 'imported' : 'custom',
      importedFrom: s.imported_from || undefined,
      importDate: s.import_date || undefined,
      learningObjectives: Array.isArray(s.learning_objectives) ? s.learning_objectives : [],
      recommendedResources: Array.isArray(s.recommended_resources) ? s.recommended_resources : [],
      importantQuestions: Array.isArray(s.important_questions) ? s.important_questions : [],
      units: subUnits,
      _cloudUpdatedAt: s.updated_at,
      _syncOrigin: 'cloud'
    };
  });

  // Reconstruct subjectOverrides from student_enrollments
  const subjectOverrides = {};
  (enrollmentsRes.data || []).forEach((en) => {
    const patch = { _cloudUpdatedAt: en.updated_at };
    if (en.custom_title != null) patch.title = en.custom_title;
    if (en.custom_short_name != null) patch.shortName = en.custom_short_name;
    if (en.custom_code != null) patch.code = en.custom_code;
    if (en.custom_credits != null) patch.credits = Number(en.custom_credits);
    if (en.custom_category != null) patch.category = en.custom_category;
    if (en.custom_department != null) patch.department = en.custom_department;
    if (en.custom_weekly_hours != null) patch.weeklyHours = en.custom_weekly_hours;
    if (en.custom_color != null) patch.color = en.custom_color;
    if (en.custom_badge_text != null) patch.badgeText = en.custom_badge_text;
    if (en.custom_description != null) patch.description = en.custom_description;
    if (en.custom_units != null) patch.units = en.custom_units;
    if (en.custom_important_questions != null) patch.importantQuestions = en.custom_important_questions;
    if (en.custom_learning_objectives != null) patch.learningObjectives = en.custom_learning_objectives;
    if (en.custom_recommended_resources != null) patch.recommendedResources = en.custom_recommended_resources;
    subjectOverrides[en.subject_key] = patch;
  });

  // Reconstruct completedTopics map ({ [subjectKey]: string[] }) + timestamps
  const completedTopics = {};
  const completedTopicMeta = {};
  (progressRes.data || []).forEach((row) => {
    completedTopicMeta[`${row.subject_key}::${row.topic_key}`] = {
      completed: Boolean(row.completed),
      updatedAt: row.updated_at
    };
    if (row.completed) {
      if (!completedTopics[row.subject_key]) completedTopics[row.subject_key] = [];
      if (!completedTopics[row.subject_key].includes(row.topic_key)) {
        completedTopics[row.subject_key].push(row.topic_key);
      }
    }
  });

  const assignments = (assignmentsRes.data || []).map((a) => ({
    id: a.client_id,
    subjectId: a.subject_key || '',
    subjectCode: a.subject_code || 'ASG',
    title: a.title,
    dueDate: a.due_date || '',
    status: a.status,
    _cloudUpdatedAt: a.updated_at,
    _syncOrigin: 'cloud'
  }));

  const tasks = (tasksRes.data || []).map((t) => ({
    id: t.client_id,
    title: t.title,
    description: t.description || '',
    subject: t.subject_name || 'General Study',
    subjectTag: t.subject_tag || '',
    dueDate: t.due_date || '',
    dueTime: t.due_time || '',
    estimatedMinutes: t.estimated_minutes || undefined,
    priority: t.priority || 'medium',
    type: t.task_type || 'study',
    status: t.status || (t.completed ? 'completed' : 'pending'),
    completed: Boolean(t.completed),
    _cloudUpdatedAt: t.updated_at,
    _syncOrigin: 'cloud'
  }));

  const studySessions = (sessionsRes.data || []).map((s) => ({
    id: s.client_id,
    date: s.session_date,
    minutes: Number(s.minutes),
    subject: s.subject_code || 'GEN',
    topic: s.topic || '',
    type: s.session_type || 'pomodoro',
    timestamp: s.logged_at_ms || parseTsMs(s.logged_at),
    _cloudUpdatedAt: s.updated_at,
    _syncOrigin: 'cloud'
  }));

  const notes = (notesRes.data || []).map((n) => ({
    id: n.client_id,
    title: n.title,
    description: n.description || '',
    subjectTitle: n.subject_name || 'General Engineering',
    subjectCode: n.subject_code || 'MATH 101',
    folderId: n.folder_client_id || 'default',
    content: n.content || '',
    tags: Array.isArray(n.tags) ? n.tags : [],
    isPinned: Boolean(n.is_pinned),
    isFavorite: Boolean(n.is_favorite),
    isRevised: Boolean(n.is_revised),
    isPythonNote: Boolean(n.is_python_note),
    pythonCategory: n.python_category || 'Python Basics',
    createdAt: n.display_created_at || n.created_at,
    updatedAt: n.display_updated_at || n.updated_at,
    lastViewedAt: n.last_viewed_at || null,
    _cloudUpdatedAt: n.updated_at,
    _syncOrigin: 'cloud'
  }));

  const noteFolders = (foldersRes.data || []).map((f) => ({
    id: f.client_id,
    name: f.name,
    color: f.color || '#2d5a3f',
    _cloudUpdatedAt: f.updated_at
  }));

  return {
    profileRow: profileRes.data || null,
    customSubjects,
    subjectOverrides,
    completedTopics,
    completedTopicMeta,
    assignments,
    tasks,
    studySessions,
    notes,
    noteFolders,
    fetchedAt: new Date().toISOString()
  };
}

/**
 * Merges cloud collection items with unmigrated local items WITHOUT auto-uploading legacy localStorage records.
 * When both share an ID, newer timestamp (_cloudUpdatedAt vs _localUpdatedAt) wins so older local data never overwrites newer cloud data.
 */
export function mergeCloudAndLocalList(cloudList = [], localList = []) {
  const byId = new Map();

  localList.forEach((item) => {
    if (!item?.id) return;
    byId.set(item.id, item);
  });

  cloudList.forEach((cloudItem) => {
    if (!cloudItem?.id) return;
    const localItem = byId.get(cloudItem.id);
    if (!localItem) {
      byId.set(cloudItem.id, cloudItem);
      return;
    }

    const cloudMs = parseTsMs(cloudItem._cloudUpdatedAt || cloudItem.updated_at);
    const localMs = parseTsMs(localItem._localUpdatedAt || localItem._cloudUpdatedAt);

    // Newer cloud data always beats older/untouched local data
    if (cloudMs >= localMs) {
      byId.set(cloudItem.id, cloudItem);
    }
  });

  return Array.from(byId.values());
}

/**
 * Executes a single queued cloud operation with timestamp conflict protection.
 */
async function executeSingleSyncOperation(userId, op, catalogMaps) {
  const { domain, action, payload } = op;

  if (domain === 'profile' && action === 'upsert') {
    const { data: existing } = await supabase
      .from('profiles')
      .select('updated_at')
      .eq('id', userId)
      .maybeSingle();

    const cloudMs = parseTsMs(existing?.updated_at);
    const opMs = parseTsMs(op.enqueuedAt);
    if (cloudMs > opMs && op.baseCloudUpdatedAt && cloudMs > parseTsMs(op.baseCloudUpdatedAt)) {
      return { skippedConflict: true, domain: 'profile' };
    }

    const row = mapLocalProfileToCloudRow(userId, payload);
    const { error } = await supabase.from('profiles').upsert(row, { onConflict: 'id' });
    if (error) throw error;
    return { skippedConflict: false };
  }

  if (domain === 'custom_subject' && action === 'upsert') {
    const sub = payload;
    const { data: existingSub } = await supabase
      .from('subjects')
      .select('id, updated_at')
      .eq('owner_id', userId)
      .eq('legacy_key', sub.id)
      .maybeSingle();

    if (existingSub && parseTsMs(existingSub.updated_at) > parseTsMs(op.enqueuedAt) && sub._cloudUpdatedAt && parseTsMs(existingSub.updated_at) > parseTsMs(sub._cloudUpdatedAt)) {
      return { skippedConflict: true, domain: 'custom_subject' };
    }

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

    catalogMaps.subjectIdByKey.set(sub.id, savedSub.id);

    const units = Array.isArray(sub.units) ? sub.units : [];
    for (let idx = 0; idx < units.length; idx++) {
      const u = units[idx];
      const unitNum = Number.parseInt(u.unitNumber, 10) || idx + 1;
      const { data: savedUnit, error: unitErr } = await supabase
        .from('subject_units')
        .upsert(
          {
            subject_id: savedSub.id,
            owner_id: userId,
            unit_number: unitNum,
            unit_title: u.unitTitle || `Unit ${unitNum}`,
            sort_order: idx + 1
          },
          { onConflict: 'subject_id,owner_id,unit_number' }
        )
        .select('id')
        .single();
      if (unitErr) throw unitErr;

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
    return { skippedConflict: false };
  }

  if (domain === 'custom_subject' && action === 'delete') {
    const { error } = await supabase
      .from('subjects')
      .delete()
      .eq('owner_id', userId)
      .eq('legacy_key', payload.id);
    if (error) throw error;
    return { skippedConflict: false };
  }

  if (domain === 'subject_override' && action === 'upsert') {
    const { subjectId, override } = payload;
    const resolvedSubUuid = catalogMaps.subjectIdByKey.get(subjectId) || null;
    const row = {
      student_id: userId,
      subject_id: resolvedSubUuid,
      subject_key: subjectId,
      semester_number: parseSemesterNumber(override.semester),
      custom_title: override.title ?? null,
      custom_short_name: override.shortName ?? null,
      custom_code: override.code ?? null,
      custom_credits: override.credits !== undefined ? Number(override.credits) : null,
      custom_category: override.category ?? null,
      custom_department: override.department ?? null,
      custom_weekly_hours: override.weeklyHours ?? null,
      custom_color: override.color ?? null,
      custom_badge_text: override.badgeText ?? null,
      custom_description: override.description ?? null,
      custom_units: override.units ?? null,
      custom_important_questions: override.importantQuestions ?? null,
      custom_learning_objectives: override.learningObjectives ?? null,
      custom_recommended_resources: override.recommendedResources ?? null,
      is_active: true
    };
    const { error } = await supabase
      .from('student_enrollments')
      .upsert(row, { onConflict: 'student_id,subject_key' });
    if (error) throw error;
    return { skippedConflict: false };
  }

  if (domain === 'learning_progress' && action === 'upsert') {
    const { subjectKey, topicKey, completed } = payload;
    const { data: existingProg } = await supabase
      .from('learning_progress')
      .select('updated_at')
      .eq('student_id', userId)
      .eq('subject_key', subjectKey)
      .eq('topic_key', topicKey)
      .maybeSingle();

    if (existingProg && parseTsMs(existingProg.updated_at) > parseTsMs(op.enqueuedAt)) {
      return { skippedConflict: true, domain: 'learning_progress' };
    }

    const row = {
      student_id: userId,
      subject_id: catalogMaps.subjectIdByKey.get(subjectKey) || null,
      subject_key: subjectKey,
      topic_id: catalogMaps.topicIdByKey.get(topicKey) || null,
      topic_key: topicKey,
      completed: Boolean(completed),
      completed_at: completed ? op.enqueuedAt : null
    };
    const { error } = await supabase
      .from('learning_progress')
      .upsert(row, { onConflict: 'student_id,subject_key,topic_key' });
    if (error) throw error;
    return { skippedConflict: false };
  }

  if (domain === 'assignment' && action === 'upsert') {
    const a = payload;
    const { data: existing } = await supabase
      .from('assignments')
      .select('updated_at')
      .eq('student_id', userId)
      .eq('client_id', a.id)
      .maybeSingle();
    if (existing && a._cloudUpdatedAt && parseTsMs(existing.updated_at) > parseTsMs(a._cloudUpdatedAt) && parseTsMs(existing.updated_at) > parseTsMs(op.enqueuedAt)) {
      return { skippedConflict: true, domain: 'assignment' };
    }

    const row = {
      student_id: userId,
      client_id: a.id,
      subject_id: catalogMaps.subjectIdByKey.get(a.subjectId) || null,
      subject_key: a.subjectId || null,
      subject_code: a.subjectCode || 'ASG',
      title: a.title || 'Untitled Assignment',
      due_date: normalizeNullableFk(a.dueDate || ''),
      status: normalizeAssignmentStatus(a.status)
    };
    const { error } = await supabase
      .from('assignments')
      .upsert(row, { onConflict: 'student_id,client_id' });
    if (error) throw error;
    return { skippedConflict: false };
  }

  if (domain === 'assignment' && action === 'delete') {
    const { error } = await supabase
      .from('assignments')
      .delete()
      .eq('student_id', userId)
      .eq('client_id', payload.id);
    if (error) throw error;
    return { skippedConflict: false };
  }

  if (domain === 'task' && action === 'upsert') {
    const t = payload;
    const { data: existing } = await supabase
      .from('study_tasks')
      .select('updated_at')
      .eq('student_id', userId)
      .eq('list_scope', 'planner')
      .eq('client_id', t.id)
      .maybeSingle();
    if (existing && t._cloudUpdatedAt && parseTsMs(existing.updated_at) > parseTsMs(t._cloudUpdatedAt) && parseTsMs(existing.updated_at) > parseTsMs(op.enqueuedAt)) {
      return { skippedConflict: true, domain: 'task' };
    }

    const status = normalizeTaskStatus(t);
    const row = {
      student_id: userId,
      list_scope: 'planner',
      client_id: t.id,
      title: t.title || 'Untitled Task',
      description: t.description || '',
      subject_name: t.subject || 'General Study',
      subject_tag: t.subjectTag || null,
      due_date: /^\d{4}-\d{2}-\d{2}$/.test(t.dueDate || '') ? t.dueDate : null,
      due_time: t.dueTime || null,
      estimated_minutes: Number.isFinite(Number(t.estimatedMinutes)) ? Number(t.estimatedMinutes) : null,
      priority: ['high', 'medium', 'low'].includes(t.priority) ? t.priority : 'medium',
      task_type: t.type || 'study',
      status,
      completed: status === 'completed' || Boolean(t.completed)
    };
    const { error } = await supabase
      .from('study_tasks')
      .upsert(row, { onConflict: 'student_id,list_scope,client_id' });
    if (error) throw error;
    return { skippedConflict: false };
  }

  if (domain === 'task' && action === 'delete') {
    const { error } = await supabase
      .from('study_tasks')
      .delete()
      .eq('student_id', userId)
      .eq('list_scope', 'planner')
      .eq('client_id', payload.id);
    if (error) throw error;
    return { skippedConflict: false };
  }

  if (domain === 'study_session' && action === 'upsert') {
    const s = payload;
    const ms = Number.isFinite(Number(s.timestamp)) ? Number(s.timestamp) : Date.now();
    const row = {
      student_id: userId,
      client_id: s.id,
      subject_id: null,
      subject_code: s.subject || 'GEN',
      topic: s.topic || '',
      session_date: /^\d{4}-\d{2}-\d{2}$/.test(s.date || '') ? s.date : new Date(ms).toISOString().split('T')[0],
      minutes: clampStudyMinutes(s.minutes),
      session_type: s.type || 'pomodoro',
      logged_at_ms: ms,
      logged_at: new Date(ms).toISOString()
    };
    const { error } = await supabase
      .from('study_sessions')
      .upsert(row, { onConflict: 'student_id,client_id' });
    if (error) throw error;
    return { skippedConflict: false };
  }

  if (domain === 'note' && action === 'upsert') {
    const n = payload;
    const { data: existing } = await supabase
      .from('notes')
      .select('updated_at')
      .eq('student_id', userId)
      .eq('client_id', n.id)
      .maybeSingle();

    if (existing && n._cloudUpdatedAt && parseTsMs(existing.updated_at) > parseTsMs(n._cloudUpdatedAt) && parseTsMs(existing.updated_at) > parseTsMs(op.enqueuedAt)) {
      return { skippedConflict: true, domain: 'note' };
    }

    const row = {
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
      is_revised: Boolean(n.isRevised),
      is_python_note: Boolean(n.isPythonNote),
      python_category: n.pythonCategory || 'Python Basics',
      last_viewed_at: n.lastViewedAt || null,
      display_created_at: n.createdAt || null,
      display_updated_at: n.updatedAt || null
    };
    const { error } = await supabase
      .from('notes')
      .upsert(row, { onConflict: 'student_id,client_id' });
    if (error) throw error;
    return { skippedConflict: false };
  }

  if (domain === 'note' && action === 'delete') {
    const { error } = await supabase
      .from('notes')
      .delete()
      .eq('student_id', userId)
      .eq('client_id', payload.id);
    if (error) throw error;
    return { skippedConflict: false };
  }

  if (domain === 'note_folder' && action === 'upsert') {
    const f = payload;
    const { error } = await supabase
      .from('note_folders')
      .upsert(
        {
          student_id: userId,
          client_id: f.id,
          name: f.name,
          color: f.color || '#2d5a3f'
        },
        { onConflict: 'student_id,client_id' }
      );
    if (error) throw error;
    return { skippedConflict: false };
  }

  return { skippedConflict: false };
}

/**
 * Flushes the per-user offline mutation queue safely in FIFO order.
 * Keeps failed operations in the queue so no data is lost on network failure.
 */
export async function flushPendingSyncQueue(userId) {
  if (!isSupabaseConfigured() || !supabase || !userId) {
    return { flushedCount: 0, remainingCount: 0, conflictCount: 0 };
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    const pending = loadPendingSyncQueue(userId);
    return { flushedCount: 0, remainingCount: pending.length, conflictCount: 0, offline: true };
  }

  const queue = loadPendingSyncQueue(userId);
  if (queue.length === 0) {
    return { flushedCount: 0, remainingCount: 0, conflictCount: 0 };
  }

  const catalogMaps = await fetchCatalogIdMaps(userId);
  let flushedCount = 0;
  let conflictCount = 0;
  const remaining = [];

  for (let i = 0; i < queue.length; i++) {
    const op = queue[i];
    try {
      const res = await executeSingleSyncOperation(userId, op, catalogMaps);
      flushedCount++;
      if (res?.skippedConflict) conflictCount++;
    } catch (err) {
      // Preserve failed item and remaining tail in queue so order and data stay intact
      remaining.push(...queue.slice(i));
      savePendingSyncQueue(userId, remaining);
      throw new Error(err?.message || 'Cloud synchronization failed.');
    }
  }

  savePendingSyncQueue(userId, []);
  return { flushedCount, remainingCount: 0, conflictCount };
}

/**
 * Computes added/updated and removed items between two object lists keyed by `id`.
 */
export function diffListById(prevList = [], nextList = [], cloudOwnedIds = new Set()) {
  const prevMap = new Map(prevList.map((item) => [item.id, item]));
  const nextIds = new Set(nextList.map((item) => item.id));

  const upserts = [];
  nextList.forEach((nextItem) => {
    if (!nextItem?.id) return;
    const prevItem = prevMap.get(nextItem.id);
    if (!prevItem) {
      upserts.push(nextItem);
      return;
    }
    if (JSON.stringify(prevItem) !== JSON.stringify(nextItem)) {
      upserts.push(nextItem);
    }
  });

  const deletes = [];
  prevList.forEach((prevItem) => {
    if (prevItem?.id && !nextIds.has(prevItem.id) && (cloudOwnedIds.has(prevItem.id) || prevItem._syncOrigin === 'cloud')) {
      deletes.push(prevItem);
    }
  });

  return { upserts, deletes };
}
