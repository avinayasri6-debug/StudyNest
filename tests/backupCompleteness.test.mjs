import assert from 'node:assert/strict';
import { createServer } from 'vite';

function createMemoryStorage(initial = {}) {
  const store = new Map(Object.entries(initial));
  const writes = [];
  return {
    writes,
    api: {
      getItem: (key) => (store.has(key) ? store.get(key) : null),
      setItem: (key, val) => {
        writes.push({ op: 'setItem', key, val });
        store.set(key, String(val));
      },
      removeItem: (key) => {
        writes.push({ op: 'removeItem', key });
        store.delete(key);
      },
      clear: () => {
        writes.push({ op: 'clear' });
        store.clear();
      }
    }
  };
}

function createMockSupabaseFetch() {
  const db = {
    profiles: [
      {
        id: 'student-a-uuid',
        email: 'studenta@gmail.com',
        full_name: 'Student A',
        created_at: '2026-12-01T00:00:00.000Z',
        updated_at: '2026-12-01T00:00:00.000Z',
        onboarding_completed: false
      }
    ],
    subjects: [],
    subject_units: [],
    subject_topics: [],
    student_enrollments: [],
    learning_progress: [],
    assignments: [],
    study_tasks: [
      {
        student_id: 'student-a-uuid',
        list_scope: 'today_checklist',
        client_id: 'today-existing',
        title: 'Existing Cloud Checklist Item',
        completed: true,
        updated_at: '2026-12-18T12:00:00.000Z'
      }
    ],
    study_sessions: [],
    note_folders: [],
    notes: [
      {
        student_id: 'student-a-uuid',
        client_id: 'note-existing-cloud',
        title: 'Cloud Physics Note',
        description: '',
        subject_name: 'Physics',
        subject_code: 'PHY 101',
        folder_client_id: 'default',
        content: 'Newer cloud content',
        is_revised: false,
        last_viewed_at: null,
        updated_at: '2026-12-18T12:00:00.000Z'
      }
    ],
    planned_sessions: [],
    examination_schedules: [],
    python_module_progress: [],
    python_exercise_progress: [],
    python_practice_attempts: [],
    video_progress: [],
    custom_videos: [],
    video_playlists: [],
    video_bookmarks: [],
    custom_questions: [],
    mock_test_results: [],
    bookmarked_questions: [],
    exam_revision_items: [],
    quiz_history: [],
    daily_challenge_completions: [],
    ai_conversations: [],
    ai_messages: []
  };

  const operations = [];

  const mockFetch = async (urlInput, init = {}) => {
    const urlStr = typeof urlInput === 'string' ? urlInput : urlInput.url;
    const url = new URL(urlStr);
    const match = url.pathname.match(/\/rest\/v1\/([a-z0-9_]+)/i);
    if (!match) {
      return new Response(JSON.stringify({}), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }
    const table = match[1];
    const method = (init.method || 'GET').toUpperCase();
    const rows = db[table] || [];

    if (method === 'GET') {
      let filtered = [...rows];
      for (const [k, v] of url.searchParams.entries()) {
        if (k === 'select' || k === 'order' || k === 'or') continue;
        if (v.startsWith('eq.')) {
          const target = v.slice(3);
          filtered = filtered.filter((r) => String(r[k]) === target);
        }
      }
      const isSingle = (init.headers?.Accept || init.headers?.accept || '').includes('vnd.pgrst.object');
      if (isSingle) {
        return new Response(JSON.stringify(filtered[0] || null), {
          status: 200,
          headers: { 'Content-Type': 'application/json' }
        });
      }
      return new Response(JSON.stringify(filtered), {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
      });
    }

    const body = init.body ? JSON.parse(init.body) : null;
    const incoming = Array.isArray(body) ? body : body ? [body] : [];

    if (method === 'POST') {
      const conflictCols = (url.searchParams.get('on_conflict') || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      incoming.forEach((rec) => {
        const stamped = { ...rec, updated_at: rec.updated_at || new Date().toISOString() };
        operations.push({ table, method: 'UPSERT', row: stamped });
        if (conflictCols.length > 0) {
          const idx = rows.findIndex((existing) =>
            conflictCols.every((c) => String(existing[c] ?? '') === String(stamped[c] ?? ''))
          );
          if (idx >= 0) {
            rows[idx] = { ...rows[idx], ...stamped };
          } else {
            rows.push(stamped);
          }
        } else {
          rows.push(stamped);
        }
      });

      const isSingle = (init.headers?.Accept || init.headers?.accept || '').includes('vnd.pgrst.object');
      const resultBody = isSingle ? incoming[0] || {} : incoming;
      return new Response(JSON.stringify(resultBody), {
        status: 201,
        headers: { 'Content-Type': 'application/json' }
      });
    }

    if (method === 'PATCH') {
      let updated = [];
      rows.forEach((r, idx) => {
        let matches = true;
        for (const [k, v] of url.searchParams.entries()) {
          if (v.startsWith('eq.') && String(r[k]) !== v.slice(3)) {
            matches = false;
          }
        }
        if (matches) {
          rows[idx] = { ...r, ...body };
          updated.push(rows[idx]);
          operations.push({ table, method: 'PATCH', patch: body, row: rows[idx] });
        }
      });
      return new Response(JSON.stringify(updated), {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
      });
    }

    return new Response(JSON.stringify([]), { status: 200, headers: { 'Content-Type': 'application/json' } });
  };

  return { db, operations, mockFetch };
}

const { db, operations, mockFetch } = createMockSupabaseFetch();
globalThis.fetch = mockFetch;

const todayLocal = [
  {
    id: 'today-existing',
    title: 'Existing Cloud Checklist Item',
    subject: 'Physics',
    subjectTag: 'PHY 101',
    completed: false,
    updatedAt: '2026-12-10T00:00:00.000Z'
  },
  {
    id: 'today-new-1',
    title: 'Solve K-Map Practice Problems',
    subject: 'Digital Electronics',
    subjectTag: 'ECE 101',
    dueTime: '6:00 PM',
    estimatedMinutes: 30,
    completed: true,
    priority: 'high'
  },
  {
    id: 'today-dup-nat',
    title: 'Existing Cloud Checklist Item',
    subjectTag: 'PHY 101',
    completed: true
  }
];

const localNotes = [
  {
    id: 'note-existing-cloud',
    title: 'Old Local Physics Title',
    subjectTitle: 'Physics',
    subjectCode: 'PHY 101',
    folderId: 'default',
    content: 'Old local content should not overwrite newer cloud text',
    updatedAt: '2026-12-10T00:00:00.000Z'
  },
  {
    id: 'note-new-1',
    title: 'Calculus Summary Sheet',
    subjectTitle: 'Engineering Math',
    subjectCode: 'MATH 101',
    folderId: 'default',
    content: 'Eigenvalues and diagonalization summary',
    updatedAt: '2026-12-18T10:00:00.000Z'
  }
];

const sampleSeedStorage = {
  studynest_today_tasks_v1: JSON.stringify(todayLocal),
  studynest_notes_v2: JSON.stringify(localNotes),
  studynest_recent_notes_v2: JSON.stringify(['note-new-1', 'note-existing-cloud', 'note-new-1']),
  studynest_revised_notes_v2: JSON.stringify(['note-existing-cloud', 'note-new-1', 'note-new-1']),
  studynest_planned_sessions_v2: JSON.stringify([
    { id: 'plan-1', date: '2026-12-20', topic: 'Sample Planned Session', subjectCode: 'MATH 101' }
  ]),
  studynest_upcoming_exams_v2: JSON.stringify([
    { id: 'exam-1', subjectCode: 'MATH 101', examType: 'Mid-Sem Sample', date: '2026-12-24' }
  ]),
  studynest_video_playlists_v1: JSON.stringify([
    { id: 'pl-phy-nptel', title: 'NPTEL Physics Playlist', videoIds: ['v1'], isCustom: false }
  ])
};

const mem = createMemoryStorage(sampleSeedStorage);
globalThis.localStorage = mem.api;

const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom' });

try {
  const {
    BACKUP_FORMAT_VERSION,
    createStudentBackupPayload,
    validateAndPreviewBackup,
    applySafeCloudRestore
  } = await vite.ssrLoadModule('/src/services/backupService.js');

  const studentA = { id: 'student-a-uuid', email: 'studenta@gmail.com' };
  const studentB = { id: 'student-b-uuid', email: 'studentb@gmail.com' };

  // 1. Export full JSON backup -> preserves todayChecklist, note references, AND faithful built-in samples without writing localStorage
  const exported = await createStudentBackupPayload({ authSession: { user: studentA }, workspaceState: {} });
  assert.equal(exported.formatVersion, BACKUP_FORMAT_VERSION);
  assert.equal(exported.domains.todayChecklist.length, 3);
  assert.equal(exported.summary.domainCounts.todayChecklist, 3);
  assert.deepEqual(exported.domains.recentNoteIds, ['note-new-1', 'note-existing-cloud', 'note-new-1']);
  assert.deepEqual(exported.domains.revisedNoteIds, ['note-existing-cloud', 'note-new-1', 'note-new-1']);
  assert.equal(exported.domains.plannedSessions.length, 1);
  assert.equal(exported.domains.upcomingExams.length, 1);
  assert.equal(exported.domains.videoPlaylists.length, 9);
  assert.equal(mem.writes.length, 0);

  // 2. Ownership isolation: Student B cannot restore Student A's backup
  const crossAccountPreview = await validateAndPreviewBackup({ rawInput: exported, currentUser: studentB });
  assert.equal(crossAccountPreview.valid, false);
  assert.equal(crossAccountPreview.canApply, false);
  assert.ok(crossAccountPreview.blockingErrors.some((msg) => msg.includes('Cross-account restore blocked')));

  // 3. Student A validation preview preserves todayChecklist + deduplicates recentNoteIds & revisedNoteIds
  // Also inject untrusted student_id on an item to ensure it gets stripped and replaced with studentA.id
  const tamperedForOwnAccount = structuredClone(exported);
  tamperedForOwnAccount.domains.todayChecklist[1].student_id = 'attacker-id';
  tamperedForOwnAccount.domains.todayChecklist[1].owner_id = 'attacker-id';

  const ownPreview = await validateAndPreviewBackup({ rawInput: tamperedForOwnAccount, currentUser: studentA });
  assert.equal(ownPreview.valid, true);
  assert.equal(ownPreview.canApply, true);
  assert.equal(ownPreview.normalizedDomains.todayChecklist.length, 3);
  assert.deepEqual(ownPreview.normalizedDomains.recentNoteIds, ['note-new-1', 'note-existing-cloud']);
  assert.deepEqual(ownPreview.normalizedDomains.revisedNoteIds, ['note-existing-cloud', 'note-new-1']);

  const todayPreviewRow = ownPreview.domainRows.find((r) => r.label === "Today's Quick Checklist");
  assert.ok(todayPreviewRow, 'Expected Today\'s Quick Checklist row in backup restore preview');
  assert.equal(todayPreviewRow.inBackup, 3);
  assert.equal(todayPreviewRow.toAdd, 1); // only today-new-1; today-existing skippedNewerCloud, today-dup-nat skippedDuplicate
  assert.equal(todayPreviewRow.skippedNewerCloud, 1);
  assert.equal(todayPreviewRow.skippedDuplicate, 1);

  // 4. Safe restore applies todayChecklist (list_scope='today_checklist') + note references under studentA.id only
  const restoreRes = await applySafeCloudRestore({ previewResult: ownPreview, currentUser: studentA });
  assert.ok(restoreRes.appliedCount >= 2);
  assert.ok(restoreRes.skippedNewerCount >= 2); // newer today-existing + newer note-existing-cloud preserved!
  assert.ok(restoreRes.skippedDuplicateCount >= 1); // today-dup-nat skipped!

  const todayCloudRows = db.study_tasks.filter((r) => r.list_scope === 'today_checklist');
  assert.equal(todayCloudRows.length, 2);
  const restoredTodayNew = todayCloudRows.find((r) => r.client_id === 'today-new-1');
  assert.equal(restoredTodayNew.student_id, 'student-a-uuid');
  assert.equal(restoredTodayNew.list_scope, 'today_checklist');
  assert.equal(restoredTodayNew.completed, true);

  // Existing newer cloud note text was NOT overwritten, while missing flags (is_revised, last_viewed_at) were restored
  const cloudExistingNote = db.notes.find((n) => n.client_id === 'note-existing-cloud');
  assert.equal(cloudExistingNote.content, 'Newer cloud content');
  assert.equal(cloudExistingNote.is_revised, true);
  assert.ok(cloudExistingNote.last_viewed_at, 'Expected last_viewed_at to be backfilled from recentNoteIds');

  // Newly restored note received both revised flag and recent timestamp
  const cloudNewNote = db.notes.find((n) => n.client_id === 'note-new-1');
  assert.equal(cloudNewNote.student_id, 'student-a-uuid');
  assert.equal(cloudNewNote.is_revised, true);
  assert.ok(cloudNewNote.last_viewed_at);

  // Confirm all ops strictly scoped to student-a-uuid
  assert.ok(operations.every((op) => !op.row?.student_id || op.row.student_id === 'student-a-uuid'));
  assert.equal(mem.writes.length, 0);

  // 5. Backward compatibility with legacy backup JSON lacking todayChecklist / recentNoteIds / revisedNoteIds
  const legacyBackup = {
    formatVersion: BACKUP_FORMAT_VERSION,
    createdAt: '2026-12-17T00:00:00.000Z',
    sourceAccount: { userId: studentA.id, email: studentA.email, mode: 'authenticated' },
    domains: {
      tasks: [{ id: 'legacy-task-1', title: 'Legacy Task', completed: false }]
    }
  };
  const legacyPreview = await validateAndPreviewBackup({ rawInput: legacyBackup, currentUser: studentA });
  assert.equal(legacyPreview.valid, true);
  assert.deepEqual(legacyPreview.normalizedDomains.todayChecklist, []);
  assert.deepEqual(legacyPreview.normalizedDomains.recentNoteIds, []);
  assert.deepEqual(legacyPreview.normalizedDomains.revisedNoteIds, []);

  // 6. Backup containing ONLY dailyChallenges (must count in preview & enable restore)
  const dailyOnlyBackup = {
    formatVersion: BACKUP_FORMAT_VERSION,
    createdAt: '2026-12-19T10:00:00.000Z',
    sourceAccount: { userId: studentA.id, email: studentA.email, mode: 'authenticated' },
    domains: {
      dailyChallenges: {
        'chal-2026-12-19': { optionChosen: 2, isCorrect: true, completedAt: '2026-12-19T09:30:00.000Z' }
      }
    }
  };
  const dailyOnlyPreview = await validateAndPreviewBackup({ rawInput: dailyOnlyBackup, currentUser: studentA });
  assert.equal(dailyOnlyPreview.valid, true);
  assert.equal(dailyOnlyPreview.canApply, true);
  assert.equal(dailyOnlyPreview.previewSummary.totalInBackup, 1);
  assert.equal(dailyOnlyPreview.previewSummary.totalToAdd, 1);
  const dailyRow = dailyOnlyPreview.domainRows.find((r) => r.label === 'Daily Engineering Challenges');
  assert.ok(dailyRow, 'Expected Daily Engineering Challenges row in preview');
  assert.equal(dailyRow.inBackup, 1);
  assert.equal(dailyRow.toAdd, 1);

  const dailyRestoreRes = await applySafeCloudRestore({ previewResult: dailyOnlyPreview, currentUser: studentA });
  assert.equal(dailyRestoreRes.appliedCount, 1);
  assert.equal(db.daily_challenge_completions.length, 1);
  assert.equal(db.daily_challenge_completions[0].challenge_id, 'chal-2026-12-19');

  // 7. Backup containing ONLY pythonSavedCode (with empty pythonPracticeProgress)
  const savedCodeOnlyBackup = {
    formatVersion: BACKUP_FORMAT_VERSION,
    createdAt: '2026-12-19T10:05:00.000Z',
    sourceAccount: { userId: studentA.id, email: studentA.email, mode: 'authenticated' },
    domains: {
      pythonPracticeProgress: {},
      pythonSavedCode: {
        'py-ex-draft-only': 'def solve(x):\n    return x * 2'
      }
    }
  };
  const savedCodePreview = await validateAndPreviewBackup({ rawInput: savedCodeOnlyBackup, currentUser: studentA });
  assert.equal(savedCodePreview.valid, true);
  assert.equal(savedCodePreview.canApply, true);
  assert.equal(savedCodePreview.previewSummary.totalInBackup, 1);
  assert.equal(savedCodePreview.previewSummary.totalToAdd, 1);
  const pyRow = savedCodePreview.domainRows.find((r) => r.label === 'Python Academy Progress');
  assert.ok(pyRow, 'Expected Python Academy Progress row when only pythonSavedCode exists');
  assert.equal(pyRow.inBackup, 1);
  assert.equal(pyRow.toAdd, 1);

  const savedCodeRestoreRes = await applySafeCloudRestore({ previewResult: savedCodePreview, currentUser: studentA });
  assert.equal(savedCodeRestoreRes.appliedCount, 1);
  const restoredDraftRow = db.python_exercise_progress.find((r) => r.exercise_id === 'py-ex-draft-only');
  assert.ok(restoredDraftRow, 'Expected pythonSavedCode-only item to restore into python_exercise_progress');
  assert.equal(restoredDraftRow.saved_code, 'def solve(x):\n    return x * 2');

  // 8. Export merge with differing local vs cloud timestamps (newer local wins; newer cloud wins)
  db.python_exercise_progress.push(
    {
      student_id: 'student-a-uuid',
      exercise_id: 'py-ex-local-newer',
      solved: false,
      tests_passed: 1,
      total_tests: 3,
      updated_at: '2026-12-18T10:00:00.000Z'
    },
    {
      student_id: 'student-a-uuid',
      exercise_id: 'py-ex-cloud-newer',
      solved: true,
      tests_passed: 3,
      total_tests: 3,
      updated_at: '2026-12-19T11:00:00.000Z'
    }
  );
  db.daily_challenge_completions.push(
    {
      student_id: 'student-a-uuid',
      challenge_id: 'chal-local-newer',
      option_chosen: 0,
      is_correct: false,
      completed_at: '2026-12-18T08:00:00.000Z',
      updated_at: '2026-12-18T08:00:00.000Z'
    },
    {
      student_id: 'student-a-uuid',
      challenge_id: 'chal-cloud-newer',
      option_chosen: 3,
      is_correct: true,
      completed_at: '2026-12-19T11:30:00.000Z',
      updated_at: '2026-12-19T11:30:00.000Z'
    }
  );
  db.video_progress.push(
    {
      student_id: 'student-a-uuid',
      video_id: 'vid-local-newer',
      is_completed: false,
      is_watch_later: false,
      last_watched_at: '2026-12-18T09:00:00.000Z',
      progress_seconds: 120,
      video_title: 'Older Cloud Video'
    },
    {
      student_id: 'student-a-uuid',
      video_id: 'vid-cloud-newer',
      is_completed: false,
      is_watch_later: false,
      last_watched_at: '2026-12-19T12:00:00.000Z',
      progress_seconds: 480,
      video_title: 'Newer Cloud Video'
    }
  );

  // 9. Missing timestamps: preserves existing cloud-precedence behavior without inventing timestamps
  db.python_exercise_progress.push({
    student_id: 'student-a-uuid',
    exercise_id: 'py-ex-missing-ts',
    solved: true,
    tests_passed: 2,
    total_tests: 2,
    updated_at: null
  });
  db.daily_challenge_completions.push({
    student_id: 'student-a-uuid',
    challenge_id: 'chal-missing-ts',
    option_chosen: 2,
    is_correct: true,
    completed_at: null,
    updated_at: null
  });

  const tsMergeMem = createMemoryStorage({
    ...sampleSeedStorage,
    studynest_python_practice_v2: JSON.stringify({
      'py-ex-local-newer': { solved: true, testsPassed: 3, totalTests: 3, updatedAt: '2026-12-19T12:00:00.000Z' },
      'py-ex-cloud-newer': { solved: false, testsPassed: 1, totalTests: 3, updatedAt: '2026-12-18T09:00:00.000Z' },
      'py-ex-missing-ts': { solved: false, testsPassed: 0, totalTests: 2 }
    }),
    studynest_python_saved_code_v2: JSON.stringify({
      'py-ex-draft-only': 'print("local draft")'
    }),
    studynest_daily_challenges_v1: JSON.stringify({
      'chal-local-newer': { optionChosen: 1, isCorrect: true, completedAt: '2026-12-19T12:15:00.000Z' },
      'chal-cloud-newer': { optionChosen: 0, isCorrect: false, completedAt: '2026-12-18T07:00:00.000Z' },
      'chal-missing-ts': { optionChosen: 0, isCorrect: false }
    }),
    studynest_recently_watched_videos_v1: JSON.stringify([
      { videoId: 'vid-local-newer', watchedAt: '2026-12-19T12:30:00.000Z', progressSeconds: 360, title: 'Newer Local Video' },
      { videoId: 'vid-cloud-newer', watchedAt: '2026-12-18T06:00:00.000Z', progressSeconds: 60, title: 'Older Local Video' },
      { videoId: 'vid-missing-ts', progressSeconds: 45, title: 'No Timestamp Video' }
    ])
  });
  globalThis.localStorage = tsMergeMem.api;

  const mergedExport = await createStudentBackupPayload({ authSession: { user: studentA }, workspaceState: {} });
  // Newer local entries preserved over older cloud entries
  assert.equal(mergedExport.domains.pythonPracticeProgress['py-ex-local-newer'].solved, true);
  assert.equal(mergedExport.domains.dailyChallenges['chal-local-newer'].isCorrect, true);
  assert.equal(mergedExport.domains.recentlyWatchedVideos.find((v) => v.videoId === 'vid-local-newer').progressSeconds, 360);
  // Newer cloud entries preserved over older local entries
  assert.equal(mergedExport.domains.pythonPracticeProgress['py-ex-cloud-newer'].solved, true);
  assert.equal(mergedExport.domains.dailyChallenges['chal-cloud-newer'].isCorrect, true);
  assert.equal(mergedExport.domains.recentlyWatchedVideos.find((v) => v.videoId === 'vid-cloud-newer').progressSeconds, 480);
  // Missing timestamps preserve existing behavior without inventing timestamps
  assert.equal(mergedExport.domains.pythonPracticeProgress['py-ex-missing-ts'].solved, true);
  assert.equal(mergedExport.domains.dailyChallenges['chal-missing-ts'].optionChosen, 2);
  const missingTsVid = mergedExport.domains.recentlyWatchedVideos.find((v) => v.videoId === 'vid-missing-ts');
  assert.equal(missingTsVid.watchedAt, undefined);
  assert.equal(tsMergeMem.writes.length, 0);

  console.log('BACKUP_COMPLETENESS_TESTS_PASS: 9 suites passed (todayChecklist, note references, dailyChallenges-only & pythonSavedCode-only preview/restore, timestamp-aware merge, missing timestamps, duplicate/ownership protection, legacy compatibility)');
} finally {
  delete globalThis.localStorage;
  await vite.close();
}
