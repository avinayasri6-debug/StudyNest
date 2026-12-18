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

const SAMPLE_EXAMS = [
  {
    id: 'exam-1',
    subjectId: 'math101',
    subjectCode: 'MATH 101',
    subjectName: 'Linear Algebra and Calculus',
    examType: 'Mid-Semester Theory Examination',
    date: '2026-12-24'
  },
  {
    id: 'exam-2',
    subjectId: 'cse101',
    subjectCode: 'CSE 101',
    subjectName: 'Problem Solving and Programming in Python',
    examType: 'Mid-Semester Lab Practical Exam',
    date: '2026-12-29'
  },
  {
    id: 'exam-3',
    subjectId: 'phy101',
    subjectCode: 'PHY 101',
    subjectName: 'Engineering Physics',
    examType: 'Unit Test & Viva Voce',
    date: '2027-01-03'
  },
  {
    id: 'exam-4',
    subjectId: 'ece101',
    subjectCode: 'ECE 101',
    subjectName: 'Fundamentals of Digital Electronics',
    examType: 'Internal Assessment Test 2',
    date: '2027-01-09'
  }
];

const GENUINE_EXAMS = [
  {
    id: 'exam-1766051234567',
    subjectCode: 'GGU-AIML-101',
    subjectTitle: 'Linear Algebra and Calculus',
    title: 'Semester 1 End Exam',
    date: '2027-01-20',
    targetScore: 90
  },
  {
    id: 'exam-1766059999999',
    subjectId: 'ggu-aiml-103',
    subjectCode: 'CSE 101',
    subjectName: 'Python Programming',
    examType: 'Lab Viva Examination',
    date: '2027-01-25'
  }
];

const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom' });

try {
  const {
    generateMigrationPreview,
    isBuiltInSampleExam,
    filterMigratableUpcomingExams,
    isBuiltInSamplePlannedSession,
    filterMigratablePlannedSessions,
    isBuiltInSamplePlaylist,
    filterMigratableVideoPlaylists
  } = await vite.ssrLoadModule('/src/services/migrationPreviewService.js');

  // 1. Direct helper checks
  for (const sample of SAMPLE_EXAMS) {
    assert.equal(isBuiltInSampleExam(sample), true, `Expected ${sample.id} to be detected as built-in sample`);
  }
  for (const genuine of GENUINE_EXAMS) {
    assert.equal(isBuiltInSampleExam(genuine), false, `Expected ${genuine.id} to remain eligible`);
  }
  const filteredMixed = filterMigratableUpcomingExams([...SAMPLE_EXAMS, ...GENUINE_EXAMS]);
  assert.deepEqual(
    filteredMixed.map((e) => e.id),
    GENUINE_EXAMS.map((e) => e.id)
  );

  // 2. Preview with ONLY the 4 built-in sample exams
  const sampleOnlyPayload = JSON.stringify(SAMPLE_EXAMS);
  const storageA = createMemoryStorage({ studynest_upcoming_exams_v2: sampleOnlyPayload });
  globalThis.localStorage = storageA.api;

  const previewA = await generateMigrationPreview({ currentUser: null });
  const examRowA = previewA.domainRows.find((r) => r.domainKey === 'upcomingExams');
  assert.equal(examRowA.localCount, 4);
  assert.equal(examRowA.excludedSampleCount, 4);
  assert.equal(examRowA.safeToMigrateCount, 0);
  assert.equal(examRowA.manualAttentionCount, 0);
  assert.equal(examRowA.attentionItems.length, 0);
  assert.deepEqual(
    examRowA.excludedSampleItems.map((i) => i.id),
    ['exam-1', 'exam-2', 'exam-3', 'exam-4']
  );
  assert.equal(previewA.totals.totalExcludedSamples, 4);
  assert.equal(previewA.totals.totalSafeToMigrate, 0);
  assert.equal(previewA.totals.totalManualAttention, 0);
  assert.equal(storageA.api.getItem('studynest_upcoming_exams_v2'), sampleOnlyPayload);
  assert.equal(storageA.writes.length, 0);

  // 3. Preview with 4 built-in samples + 2 genuine student exams
  const mixedPayload = JSON.stringify([...SAMPLE_EXAMS, ...GENUINE_EXAMS]);
  const storageB = createMemoryStorage({ studynest_upcoming_exams_v2: mixedPayload });
  globalThis.localStorage = storageB.api;

  const previewB = await generateMigrationPreview({ currentUser: null });
  const examRowB = previewB.domainRows.find((r) => r.domainKey === 'upcomingExams');
  assert.equal(examRowB.localCount, 6);
  assert.equal(examRowB.excludedSampleCount, 4);
  assert.equal(examRowB.safeToMigrateCount, 2);
  assert.equal(examRowB.manualAttentionCount, 0);
  assert.equal(previewB.totals.totalExcludedSamples, 4);
  assert.equal(previewB.totals.totalSafeToMigrate, 2);
  assert.equal(previewB.totals.totalManualAttention, 0);
  assert.equal(storageB.api.getItem('studynest_upcoming_exams_v2'), mixedPayload);
  assert.equal(storageB.writes.length, 0);

  // 4. Genuine malformed student exam still triggers manual attention while sample exams stay excluded
  const malformedPayload = JSON.stringify([
    ...SAMPLE_EXAMS,
    { id: 'exam-1766061111111', title: 'Bad Date Exam', date: 'not-a-date' }
  ]);
  const storageC = createMemoryStorage({ studynest_upcoming_exams_v2: malformedPayload });
  globalThis.localStorage = storageC.api;

  const previewC = await generateMigrationPreview({ currentUser: null });
  const examRowC = previewC.domainRows.find((r) => r.domainKey === 'upcomingExams');
  assert.equal(examRowC.localCount, 5);
  assert.equal(examRowC.excludedSampleCount, 4);
  assert.equal(examRowC.safeToMigrateCount, 0);
  assert.equal(examRowC.invalidOrUnsupportedCount, 1);
  assert.equal(examRowC.manualAttentionCount, 1);
  assert.equal(storageC.writes.length, 0);

  // 5. Planned sessions: plan-1..plan-12 excluded while genuine student sessions remain eligible
  const samplePlans = Array.from({ length: 12 }, (_, idx) => ({
    id: `plan-${idx + 1}`,
    date: '2026-12-20',
    topic: `Built-in Sample Topic ${idx + 1}`,
    subjectCode: 'MATH 101'
  }));
  const genuinePlans = [
    { id: 'plan-1766051234567', date: '2027-01-12', topic: 'Student Custom Calculus Revision', subjectCode: 'MATH 101' }
  ];
  samplePlans.forEach((p) => assert.equal(isBuiltInSamplePlannedSession(p), true));
  genuinePlans.forEach((p) => assert.equal(isBuiltInSamplePlannedSession(p), false));
  assert.deepEqual(
    filterMigratablePlannedSessions([...samplePlans, ...genuinePlans]).map((p) => p.id),
    ['plan-1766051234567']
  );

  // 6. Video playlists: default pl-* and isCustom === false excluded while genuine custom pl-custom-* retained
  const samplePlaylists = [
    { id: 'pl-phy-nptel', title: 'NPTEL Physics Playlist', videoIds: ['v1'], isCustom: false },
    { id: 'pl-math-complete', title: 'Engineering Mathematics Master Series', videoIds: ['v2'], isCustom: false },
    { id: 'pl-legacy-default', title: 'Legacy Built-in Playlist', videoIds: ['v3'] }
  ];
  const genuinePlaylists = [
    { id: 'pl-custom-1766051234567', title: 'My Finals Revision Playlist', videoIds: ['v1', 'v2'], isCustom: true },
    { id: 'custom-playlist-2', title: 'Weekend Coding Prep', videoIds: ['v4'] }
  ];
  samplePlaylists.forEach((pl) => assert.equal(isBuiltInSamplePlaylist(pl), true, `Expected ${pl.id} to be sample`));
  genuinePlaylists.forEach((pl) => assert.equal(isBuiltInSamplePlaylist(pl), false, `Expected ${pl.id} to be genuine`));
  assert.deepEqual(
    filterMigratableVideoPlaylists([...samplePlaylists, ...genuinePlaylists]).map((p) => p.id),
    ['pl-custom-1766051234567', 'custom-playlist-2']
  );

  const mixedSamplesPayload = {
    studynest_upcoming_exams_v2: JSON.stringify([...SAMPLE_EXAMS, ...GENUINE_EXAMS]),
    studynest_planned_sessions_v2: JSON.stringify([...samplePlans, ...genuinePlans]),
    studynest_video_playlists_v1: JSON.stringify([...samplePlaylists, ...genuinePlaylists])
  };
  const storageD = createMemoryStorage(mixedSamplesPayload);
  globalThis.localStorage = storageD.api;

  const previewD = await generateMigrationPreview({ currentUser: null });
  const planRowD = previewD.domainRows.find((r) => r.domainKey === 'plannedSessions');
  const plRowD = previewD.domainRows.find((r) => r.domainKey === 'videoPlaylists');

  assert.equal(planRowD.localCount, 13);
  assert.equal(planRowD.excludedSampleCount, 12);
  assert.equal(planRowD.safeToMigrateCount, 1);
  assert.equal(planRowD.manualAttentionCount, 0);

  assert.equal(plRowD.localCount, 5);
  assert.equal(plRowD.excludedSampleCount, 3);
  assert.equal(plRowD.safeToMigrateCount, 2);
  assert.equal(plRowD.manualAttentionCount, 0);

  assert.equal(previewD.totals.totalExcludedSamples, 19); // 4 exams + 12 plans + 3 playlists
  assert.equal(previewD.totals.totalSafeToMigrate, 5); // 2 genuine exams + 1 genuine plan + 2 genuine playlists
  assert.equal(previewD.totals.totalManualAttention, 0);
  assert.equal(storageD.writes.length, 0);

  console.log('MIGRATION_PREVIEW_TESTS_PASS: 6 suites passed (exams/plans/playlists samples excluded, genuine records preserved, localStorage untouched)');
} finally {
  delete globalThis.localStorage;
  await vite.close();
}
