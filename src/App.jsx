import React, { useState, useEffect, useCallback, useRef } from 'react';
import Sidebar from './components/Sidebar';
import TopNav from './components/TopNav';
import BottomNav from './components/BottomNav';
import SubjectModal from './components/SubjectModal';
import StudentProfileModal from './components/StudentProfileModal';
import AcademicOnboardingModal from './components/AcademicOnboardingModal';
import AuthModal from './components/AuthModal';
import EngineeringPlayground from './components/EngineeringPlayground';
import Toast from './components/Toast';
import {
  getAuthSession,
  subscribeToAuthChanges,
  ensureOwnCloudProfile
} from './services/authService';
import {
  SYNC_STATUS,
  loadPendingSyncQueue,
  enqueueSyncOperation,
  loadUserCloudCache,
  saveUserCloudCache,
  fetchUserCloudWorkspace,
  mergeCloudAndLocalList,
  flushPendingSyncQueue,
  mapCloudProfileToLocal,
  diffListById
} from './services/cloudSyncService';

// Primary Section Views
import DashboardView from './views/DashboardView';
import LearningStudioView from './views/LearningStudioView';
import SubjectsView from './views/SubjectsView';
import PythonAcademyView from './views/PythonAcademyView';
import VideoLearningView from './views/VideoLearningView';
import ExamPrepView from './views/ExamPrepView';
import StudyPlannerView from './views/StudyPlannerView';
import AIAssistantView from './views/AIAssistantView';

// Storage Service
import {
  getProfile,
  saveProfile,
  getCompletedTopics,
  saveCompletedTopics,
  getPythonCompletedLessons,
  savePythonCompletedLessons,
  getTasks,
  saveTasks,
  getNotes,
  saveNotes,
  getQuizHistory,
  getStudySessions,
  logStudySession,
  getAssignments,
  saveAssignments,
  getCompletedVideos,
  saveCompletedVideos,
  getWatchLaterVideos,
  saveWatchLaterVideos,
  getAIConversations,
  saveAIConversations,
  getPlannedSessions,
  savePlannedSessions,
  getUpcomingExams,
  saveUpcomingExams,
  getRecentlyWatchedVideos,
  logRecentlyWatchedVideo,
  getCustomVideos,
  saveCustomVideos,
  getVideoPlaylists,
  saveVideoPlaylists,
  getVideoBookmarks,
  saveVideoBookmarks,
  getCustomSubjects,
  saveCustomSubjects,
  getSubjectOverrides,
  updateSubjectOverride,
  getCustomFolders,
  getRecentNoteIds,
  getRevisedNoteIds
} from './services/storage';

import { SEMESTER_1_SUBJECTS } from './data/subjectsData';
import { parseSemesterNumber } from './data/curriculumData';
import './App.css';

const VALID_VIEWS = ['dashboard', 'learning-studio', 'ai-assistant', 'subjects', 'python', 'videos', 'exam-prep', 'planner'];

export default function App() {
  const [activeView, setActiveView] = useState('dashboard');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedSubject, setSelectedSubject] = useState(null);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [authSession, setAuthSession] = useState(null);
  const [cloudProfile, setCloudProfile] = useState(null);
  const [syncStatus, setSyncStatus] = useState(SYNC_STATUS.OFFLINE);
  const [lastSyncedAt, setLastSyncedAt] = useState(null);
  const [syncError, setSyncError] = useState('');
  const [pendingSyncCount, setPendingSyncCount] = useState(0);
  const [isPlaygroundOpen, setIsPlaygroundOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState(null);

  const cloudKnownIdsRef = useRef({
    customSubjects: new Set(),
    assignments: new Set(),
    tasks: new Set(),
    notes: new Set(),
    folders: new Set()
  });
  const activeUserIdRef = useRef(null);
  const notesRef = useRef([]);

  // ==========================================
  // PERSISTENT DATA STATES
  // ==========================================
  const [profile, setProfileState] = useState(() => getProfile());
  const [isOnboardingOpen, setIsOnboardingOpen] = useState(() => {
    const p = getProfile();
    return !p.onboardingCompleted;
  });
  const [completedTopics, setCompletedTopicsState] = useState(() => getCompletedTopics());
  const [completedModuleIds, setCompletedModuleIdsState] = useState(() => getPythonCompletedLessons());
  const [tasks, setTasksState] = useState(() => getTasks());
  const [notes, setNotesState] = useState(() => getNotes());
  const [quizHistory] = useState(() => getQuizHistory());
  const [studySessions, setStudySessionsState] = useState(() => getStudySessions());
  const [completedVideoIds, setCompletedVideoIdsState] = useState(() => getCompletedVideos());
  const [watchLaterVideoIds, setWatchLaterVideoIdsState] = useState(() => getWatchLaterVideos());
  const [aiConversations, setAiConversationsState] = useState(() => getAIConversations());
  const [plannedSessions, setPlannedSessionsState] = useState(() => getPlannedSessions());
  const [upcomingExams, setUpcomingExamsState] = useState(() => getUpcomingExams());
  const [recentlyWatchedVideos, setRecentlyWatchedVideosState] = useState(() => getRecentlyWatchedVideos());
  const [customVideos, setCustomVideosState] = useState(() => getCustomVideos());
  const [videoPlaylists, setVideoPlaylistsState] = useState(() => getVideoPlaylists());
  const [videoBookmarks, setVideoBookmarksState] = useState(() => getVideoBookmarks());
  const [customSubjects, setCustomSubjectsState] = useState(() => getCustomSubjects());
  const [subjectOverrides, setSubjectOverridesState] = useState(() => getSubjectOverrides());

  // Initialize assignments from subjects if empty
  const [assignments, setAssignmentsState] = useState(() => {
    const stored = getAssignments();
    if (stored && stored.length > 0) return stored;
    // Default initial seed
    const initialList = [];
    SEMESTER_1_SUBJECTS.forEach((s) => {
      if (s.initialAssignments) {
        s.initialAssignments.forEach((a) => {
          initialList.push({ ...a, subjectId: s.id, subjectCode: s.code });
        });
      }
    });
    return initialList;
  });

  useEffect(() => {
    notesRef.current = notes;
  }, [notes]);

  // Reset workspace state safely from existing localStorage (used when signing out)
  const restoreLocalStateFromStorage = useCallback(() => {
    const localProfile = getProfile();
    setProfileState(localProfile);
    setIsOnboardingOpen(!localProfile.onboardingCompleted);
    setCompletedTopicsState(getCompletedTopics());
    setTasksState(getTasks());
    setNotesState(getNotes());
    setStudySessionsState(getStudySessions());
    setCustomSubjectsState(getCustomSubjects());
    setSubjectOverridesState(getSubjectOverrides());

    const storedAsgs = getAssignments();
    if (storedAsgs && storedAsgs.length > 0) {
      setAssignmentsState(storedAsgs);
    }
    cloudKnownIdsRef.current = {
      customSubjects: new Set(),
      assignments: new Set(),
      tasks: new Set(),
      notes: new Set(),
      folders: new Set()
    };
  }, []);

  // Merge hydrated cloud snapshot into active memory without auto-uploading or deleting localStorage
  const applyCloudWorkspaceToState = useCallback((cloudData) => {
    if (!cloudData) return;

    cloudKnownIdsRef.current = {
      customSubjects: new Set((cloudData.customSubjects || []).map((s) => s.id)),
      assignments: new Set((cloudData.assignments || []).map((a) => a.id)),
      tasks: new Set((cloudData.tasks || []).map((t) => t.id)),
      notes: new Set((cloudData.notes || []).map((n) => n.id)),
      folders: new Set((cloudData.noteFolders || []).map((f) => f.id))
    };

    if (cloudData.profileRow) {
      setCloudProfile(cloudData.profileRow);
      const row = cloudData.profileRow;
      const isCloudMeaningful = Boolean(
        row.onboarding_completed ||
          (row.college_name && row.college_name !== 'Engineering Institute of Technology') ||
          (row.branch_id && row.branch_id !== 'cse') ||
          Date.parse(row.updated_at) > Date.parse(row.created_at) + 2000
      );
      if (isCloudMeaningful) {
        setProfileState((prev) => {
          const cloudMs = Date.parse(row.updated_at || '') || 0;
          const localMs = Date.parse(prev?._localUpdatedAt || '') || 0;
          if (!prev?.onboardingCompleted || cloudMs >= localMs) {
            return mapCloudProfileToLocal(row, prev);
          }
          return prev;
        });
        if (row.onboarding_completed) {
          setIsOnboardingOpen(false);
        }
      }
    }

    if (Array.isArray(cloudData.customSubjects) && cloudData.customSubjects.length > 0) {
      setCustomSubjectsState((prev) => mergeCloudAndLocalList(cloudData.customSubjects, prev));
    }

    if (cloudData.subjectOverrides && Object.keys(cloudData.subjectOverrides).length > 0) {
      setSubjectOverridesState((prev) => {
        const merged = { ...prev };
        Object.entries(cloudData.subjectOverrides).forEach(([subKey, cloudPatch]) => {
          const localPatch = merged[subKey];
          const cloudMs = Date.parse(cloudPatch?._cloudUpdatedAt || '') || 0;
          const localMs = Date.parse(localPatch?._localUpdatedAt || '') || 0;
          if (!localPatch || cloudMs >= localMs) {
            merged[subKey] = { ...(localPatch || {}), ...cloudPatch };
          }
        });
        return merged;
      });
    }

    if (cloudData.completedTopicMeta && Object.keys(cloudData.completedTopicMeta).length > 0) {
      setCompletedTopicsState((prev) => {
        const next = { ...prev };
        Object.entries(cloudData.completedTopicMeta).forEach(([compositeKey, meta]) => {
          const [subKey, topicKey] = compositeKey.split('::');
          const list = new Set(next[subKey] || []);
          if (meta.completed) {
            list.add(topicKey);
          } else {
            list.delete(topicKey);
          }
          next[subKey] = Array.from(list);
        });
        return next;
      });
    }

    if (Array.isArray(cloudData.assignments) && cloudData.assignments.length > 0) {
      setAssignmentsState((prev) => mergeCloudAndLocalList(cloudData.assignments, prev));
    }

    if (Array.isArray(cloudData.tasks) && cloudData.tasks.length > 0) {
      setTasksState((prev) => mergeCloudAndLocalList(cloudData.tasks, prev));
    }

    if (Array.isArray(cloudData.studySessions) && cloudData.studySessions.length > 0) {
      setStudySessionsState((prev) => mergeCloudAndLocalList(cloudData.studySessions, prev));
    }

    if (Array.isArray(cloudData.notes) && cloudData.notes.length > 0) {
      setNotesState((prev) => mergeCloudAndLocalList(cloudData.notes, prev));
    }
  }, []);

  // Hydrate authenticated student workspace cleanly (safe when offline or retrying)
  const syncUserWorkspace = useCallback(
    async (user) => {
      if (!user?.id) {
        activeUserIdRef.current = null;
        setSyncStatus(SYNC_STATUS.OFFLINE);
        setPendingSyncCount(0);
        setSyncError('');
        return;
      }

      activeUserIdRef.current = user.id;
      const queued = loadPendingSyncQueue(user.id);
      setPendingSyncCount(queued.length);

      // Load per-user cache immediately for offline responsiveness
      const cached = loadUserCloudCache(user.id);
      if (cached) applyCloudWorkspaceToState(cached);

      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        setSyncStatus(SYNC_STATUS.OFFLINE);
        return;
      }

      setSyncStatus(SYNC_STATUS.SYNCING);
      setSyncError('');
      try {
        const ensuredProfile = await ensureOwnCloudProfile(user);
        if (activeUserIdRef.current !== user.id) return;
        if (ensuredProfile) setCloudProfile(ensuredProfile);

        await flushPendingSyncQueue(user.id);
        setPendingSyncCount(0);

        const cloudWorkspace = await fetchUserCloudWorkspace(user.id);
        if (activeUserIdRef.current !== user.id) return;

        saveUserCloudCache(user.id, cloudWorkspace);
        applyCloudWorkspaceToState(cloudWorkspace);
        setSyncStatus(SYNC_STATUS.SYNCED);
        setLastSyncedAt(new Date().toISOString());
      } catch (err) {
        if (activeUserIdRef.current !== user.id) return;
        const msg = err?.message || 'Unable to synchronize with Supabase.';
        setSyncError(msg);
        setPendingSyncCount(loadPendingSyncQueue(user.id).length);
        setSyncStatus(
          typeof navigator !== 'undefined' && navigator.onLine === false
            ? SYNC_STATUS.OFFLINE
            : SYNC_STATUS.FAILED
        );
      }
    },
    [applyCloudWorkspaceToState]
  );

  // Enqueue and flush incremental Phase 4A operations safely
  const queueAndSync = useCallback(async (ops = []) => {
    const userId = activeUserIdRef.current;
    if (!userId || !Array.isArray(ops) || ops.length === 0) return;

    ops.forEach((op) => {
      enqueueSyncOperation(userId, op);
    });
    const pendingNow = loadPendingSyncQueue(userId);
    setPendingSyncCount(pendingNow.length);

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setSyncStatus(SYNC_STATUS.OFFLINE);
      return;
    }

    setSyncStatus(SYNC_STATUS.SYNCING);
    setSyncError('');
    try {
      const flushRes = await flushPendingSyncQueue(userId);
      setPendingSyncCount(flushRes.remainingCount);
      setSyncStatus(flushRes.offline ? SYNC_STATUS.OFFLINE : SYNC_STATUS.SYNCED);
      if (!flushRes.offline) {
        setLastSyncedAt(new Date().toISOString());
      }
    } catch (err) {
      setSyncError(err?.message || 'Sync error — changes saved locally for retry.');
      setPendingSyncCount(loadPendingSyncQueue(userId).length);
      setSyncStatus(
        typeof navigator !== 'undefined' && navigator.onLine === false
          ? SYNC_STATUS.OFFLINE
          : SYNC_STATUS.FAILED
      );
    }
  }, []);

  // Restore persisted Supabase Auth session & auto-flush when network returns
  useEffect(() => {
    let mounted = true;

    getAuthSession().then((session) => {
      if (!mounted) return;
      setAuthSession(session);
      if (session?.user) {
        syncUserWorkspace(session.user);
      } else {
        setSyncStatus(SYNC_STATUS.OFFLINE);
      }
    });

    const unsubscribe = subscribeToAuthChanges((event, session) => {
      if (!mounted) return;
      setAuthSession(session);
      if (session?.user) {
        syncUserWorkspace(session.user);
      } else {
        activeUserIdRef.current = null;
        setCloudProfile(null);
        setSyncStatus(SYNC_STATUS.OFFLINE);
        setPendingSyncCount(0);
        setSyncError('');
        if (event === 'SIGNED_OUT') {
          restoreLocalStateFromStorage();
        }
      }
    });

    const handleOnline = () => {
      if (activeUserIdRef.current) {
        syncUserWorkspace({ id: activeUserIdRef.current });
      }
    };
    const handleOffline = () => {
      setSyncStatus(SYNC_STATUS.OFFLINE);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      mounted = false;
      unsubscribe();
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [syncUserWorkspace, restoreLocalStateFromStorage]);

  // Keep storage states in sync with external events (including NotesView folder/revised/recent updates)
  useEffect(() => {
    const handleRevisedUpdate = () => {
      if (!activeUserIdRef.current) return;
      const revisedSet = new Set(getRevisedNoteIds());
      const ops = [];
      notesRef.current.forEach((n) => {
        const nextRevised = revisedSet.has(n.id);
        if (Boolean(n.isRevised) !== nextRevised && (cloudKnownIdsRef.current.notes.has(n.id) || n._syncOrigin === 'cloud')) {
          ops.push({
            domain: 'note',
            action: 'upsert',
            dedupeKey: `note:${n.id}`,
            payload: { ...n, isRevised: nextRevised }
          });
        }
      });
      if (ops.length > 0) queueAndSync(ops);
    };

    const handleRecentUpdate = () => {
      if (!activeUserIdRef.current) return;
      const recentIds = getRecentNoteIds();
      if (recentIds.length === 0) return;
      const topId = recentIds[0];
      const target = notesRef.current.find((n) => n.id === topId);
      if (target && (cloudKnownIdsRef.current.notes.has(target.id) || target._syncOrigin === 'cloud')) {
        queueAndSync([
          {
            domain: 'note',
            action: 'upsert',
            dedupeKey: `note:${target.id}`,
            payload: { ...target, lastViewedAt: new Date().toISOString() }
          }
        ]);
      }
    };

    const handleFoldersUpdate = () => {
      if (!activeUserIdRef.current) return;
      const folders = getCustomFolders();
      const ops = folders.map((f) => {
        cloudKnownIdsRef.current.folders.add(f.id);
        return {
          domain: 'note_folder',
          action: 'upsert',
          dedupeKey: `folder:${f.id}`,
          payload: f
        };
      });
      if (ops.length > 0) queueAndSync(ops);
    };

    window.addEventListener('studynest-revised-notes-updated', handleRevisedUpdate);
    window.addEventListener('studynest-recent-notes-updated', handleRecentUpdate);
    window.addEventListener('studynest-folders-updated', handleFoldersUpdate);
    return () => {
      window.removeEventListener('studynest-revised-notes-updated', handleRevisedUpdate);
      window.removeEventListener('studynest-recent-notes-updated', handleRecentUpdate);
      window.removeEventListener('studynest-folders-updated', handleFoldersUpdate);
    };
  }, [queueAndSync]);

  // Keep storage states in sync with external events
  useEffect(() => {
    const handlePlannedSessionsUpdate = () => setPlannedSessionsState(getPlannedSessions());
    const handleExamsUpdate = () => setUpcomingExamsState(getUpcomingExams());
    const handleRecentVideosUpdate = () => setRecentlyWatchedVideosState(getRecentlyWatchedVideos());
    const handleCustomVideosUpdate = () => setCustomVideosState(getCustomVideos());
    const handlePlaylistsUpdate = () => setVideoPlaylistsState(getVideoPlaylists());
    const handleBookmarksUpdate = () => setVideoBookmarksState(getVideoBookmarks());
    const handleCustomSubjectsUpdate = () => setCustomSubjectsState(getCustomSubjects());
    const handleSubjectOverridesUpdate = () => setSubjectOverridesState(getSubjectOverrides());

    window.addEventListener('studynest-planned-sessions-updated', handlePlannedSessionsUpdate);
    window.addEventListener('studynest-exams-updated', handleExamsUpdate);
    window.addEventListener('studynest-recent-videos-updated', handleRecentVideosUpdate);
    window.addEventListener('studynest-custom-videos-updated', handleCustomVideosUpdate);
    window.addEventListener('studynest-playlists-updated', handlePlaylistsUpdate);
    window.addEventListener('studynest-video-bookmarks-updated', handleBookmarksUpdate);
    window.addEventListener('studynest-custom-subjects-updated', handleCustomSubjectsUpdate);
    window.addEventListener('studynest-subject-overrides-updated', handleSubjectOverridesUpdate);

    return () => {
      window.removeEventListener('studynest-planned-sessions-updated', handlePlannedSessionsUpdate);
      window.removeEventListener('studynest-exams-updated', handleExamsUpdate);
      window.removeEventListener('studynest-recent-videos-updated', handleRecentVideosUpdate);
      window.removeEventListener('studynest-custom-videos-updated', handleCustomVideosUpdate);
      window.removeEventListener('studynest-playlists-updated', handlePlaylistsUpdate);
      window.removeEventListener('studynest-video-bookmarks-updated', handleBookmarksUpdate);
      window.removeEventListener('studynest-custom-subjects-updated', handleCustomSubjectsUpdate);
      window.removeEventListener('studynest-subject-overrides-updated', handleSubjectOverridesUpdate);
    };
  }, []);

  // Auto-dismiss toast
  useEffect(() => {
    if (!toastMessage) return;
    const timer = setTimeout(() => {
      setToastMessage(null);
    }, 4000);
    return () => clearTimeout(timer);
  }, [toastMessage]);

  const showToast = useCallback((msg) => {
    setToastMessage(msg);
  }, []);

  // Save changes to localStorage AND enqueue incremental cloud sync when authenticated
  const handleUpdateProfile = (newProfile) => {
    const stamped = {
      ...newProfile,
      _localUpdatedAt: new Date().toISOString(),
      _cloudUpdatedAt: cloudProfile?.updated_at || newProfile?._cloudUpdatedAt || null
    };
    setProfileState(stamped);
    saveProfile(stamped);
    queueAndSync([
      {
        domain: 'profile',
        action: 'upsert',
        dedupeKey: 'profile:own',
        baseCloudUpdatedAt: cloudProfile?.updated_at || null,
        payload: stamped
      }
    ]);
  };

  const handleUpdateSemester = (newSemLabel) => {
    const semNum = Number.parseInt(String(newSemLabel).replace(/\D/g, ''), 10) || 1;
    let autoYear = 'First Year';
    if (semNum >= 3 && semNum <= 4) autoYear = 'Second Year';
    else if (semNum >= 5 && semNum <= 6) autoYear = 'Third Year';
    else if (semNum >= 7 && semNum <= 8) autoYear = 'Final Year';

    const updatedProfile = {
      ...profile,
      semester: newSemLabel,
      year: autoYear,
      _localUpdatedAt: new Date().toISOString(),
      _cloudUpdatedAt: cloudProfile?.updated_at || profile?._cloudUpdatedAt || null
    };
    setProfileState(updatedProfile);
    saveProfile(updatedProfile);
    queueAndSync([
      {
        domain: 'profile',
        action: 'upsert',
        dedupeKey: 'profile:own',
        baseCloudUpdatedAt: cloudProfile?.updated_at || null,
        payload: updatedProfile
      }
    ]);
    showToast(`Active term switched to ${newSemLabel} (${autoYear})`);
  };

  const handleCompleteOnboarding = ({ profile: newProfile, curriculumChoice }) => {
    const stamped = {
      ...newProfile,
      _localUpdatedAt: new Date().toISOString(),
      _cloudUpdatedAt: cloudProfile?.updated_at || newProfile?._cloudUpdatedAt || null
    };
    setProfileState(stamped);
    saveProfile(stamped);
    setIsOnboardingOpen(false);
    queueAndSync([
      {
        domain: 'profile',
        action: 'upsert',
        dedupeKey: 'profile:own',
        baseCloudUpdatedAt: cloudProfile?.updated_at || null,
        payload: stamped
      }
    ]);

    if (curriculumChoice === 'upload_pdf') {
      setActiveView('subjects');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleToggleTopic = (topicId) => {
    if (!selectedSubject) return;
    const subId = selectedSubject.id;
    const currentList = completedTopics[subId] || [];
    const isDone = currentList.includes(topicId);
    const updatedList = isDone
      ? currentList.filter((id) => id !== topicId)
      : [...currentList, topicId];

    const updatedMap = {
      ...completedTopics,
      [subId]: updatedList
    };
    setCompletedTopicsState(updatedMap);
    saveCompletedTopics(updatedMap);
    queueAndSync([
      {
        domain: 'learning_progress',
        action: 'upsert',
        dedupeKey: `progress:${subId}:${topicId}`,
        payload: {
          subjectKey: subId,
          topicKey: topicId,
          completed: !isDone
        }
      }
    ]);
    showToast(isDone ? 'Topic marked pending' : 'Topic marked completed!');
  };

  const handleTogglePythonModule = (moduleId, title) => {
    const isDone = completedModuleIds.includes(moduleId);
    const updated = isDone
      ? completedModuleIds.filter((id) => id !== moduleId)
      : [...completedModuleIds, moduleId];

    setCompletedModuleIdsState(updated);
    savePythonCompletedLessons(updated);
    showToast(isDone ? `Module marked pending: ${title}` : `🎉 Module mastered: ${title}!`);
  };

  const handleSaveTasks = (newTasks) => {
    const stampedTasks = newTasks.map((t) => ({
      ...t,
      _localUpdatedAt: t._localUpdatedAt || new Date().toISOString()
    }));
    const { upserts, deletes } = diffListById(tasks, stampedTasks, cloudKnownIdsRef.current.tasks);
    setTasksState(stampedTasks);
    saveTasks(stampedTasks);

    const ops = [
      ...upserts.map((t) => {
        cloudKnownIdsRef.current.tasks.add(t.id);
        return {
          domain: 'task',
          action: 'upsert',
          dedupeKey: `task:${t.id}`,
          payload: { ...t, _localUpdatedAt: new Date().toISOString() }
        };
      }),
      ...deletes.map((t) => {
        cloudKnownIdsRef.current.tasks.delete(t.id);
        return {
          domain: 'task',
          action: 'delete',
          dedupeKey: `task:${t.id}`,
          payload: { id: t.id }
        };
      })
    ];
    if (ops.length > 0) queueAndSync(ops);
  };

  const handleSaveNotes = (newNotes) => {
    const revisedSet = new Set(getRevisedNoteIds());
    const stampedNotes = newNotes.map((n) => ({
      ...n,
      isRevised: Boolean(n.isRevised || revisedSet.has(n.id)),
      _localUpdatedAt: n._localUpdatedAt || new Date().toISOString()
    }));
    const { upserts, deletes } = diffListById(notes, stampedNotes, cloudKnownIdsRef.current.notes);
    setNotesState(stampedNotes);
    saveNotes(stampedNotes);

    const ops = [
      ...upserts.map((n) => {
        cloudKnownIdsRef.current.notes.add(n.id);
        return {
          domain: 'note',
          action: 'upsert',
          dedupeKey: `note:${n.id}`,
          payload: { ...n, _localUpdatedAt: new Date().toISOString() }
        };
      }),
      ...deletes.map((n) => {
        cloudKnownIdsRef.current.notes.delete(n.id);
        return {
          domain: 'note',
          action: 'delete',
          dedupeKey: `note:${n.id}`,
          payload: { id: n.id }
        };
      })
    ];
    if (ops.length > 0) queueAndSync(ops);
  };

  const handleAddNoteFromSubject = (note) => {
    const stamped = { ...note, _localUpdatedAt: new Date().toISOString() };
    const updated = [stamped, ...notes];
    setNotesState(updated);
    saveNotes(updated);
    cloudKnownIdsRef.current.notes.add(stamped.id);
    queueAndSync([
      {
        domain: 'note',
        action: 'upsert',
        dedupeKey: `note:${stamped.id}`,
        payload: stamped
      }
    ]);
    showToast('Note added to course notes!');
  };

  const handleLogStudySession = (session) => {
    const updated = logStudySession(session);
    setStudySessionsState(updated);
    queueAndSync([
      {
        domain: 'study_session',
        action: 'upsert',
        dedupeKey: `session:${session.id}`,
        payload: session
      }
    ]);
  };

  const handleSaveAssignments = (newAsgs) => {
    const stampedAsgs = newAsgs.map((a) => ({
      ...a,
      _localUpdatedAt: a._localUpdatedAt || new Date().toISOString()
    }));
    const { upserts, deletes } = diffListById(assignments, stampedAsgs, cloudKnownIdsRef.current.assignments);
    setAssignmentsState(stampedAsgs);
    saveAssignments(stampedAsgs);

    const ops = [
      ...upserts.map((a) => {
        cloudKnownIdsRef.current.assignments.add(a.id);
        return {
          domain: 'assignment',
          action: 'upsert',
          dedupeKey: `asg:${a.id}`,
          payload: { ...a, _localUpdatedAt: new Date().toISOString() }
        };
      }),
      ...deletes.map((a) => {
        cloudKnownIdsRef.current.assignments.delete(a.id);
        return {
          domain: 'assignment',
          action: 'delete',
          dedupeKey: `asg:${a.id}`,
          payload: { id: a.id }
        };
      })
    ];
    if (ops.length > 0) queueAndSync(ops);
  };

  const handleToggleCompleteVideo = (videoId, title) => {
    const isDone = completedVideoIds.includes(videoId);
    const updated = isDone
      ? completedVideoIds.filter((id) => id !== videoId)
      : [...completedVideoIds, videoId];

    setCompletedVideoIdsState(updated);
    saveCompletedVideos(updated);
    showToast(isDone ? `Marked uncompleted: ${title}` : `🎉 Watched lecture: ${title}!`);
  };

  const handleToggleWatchLater = (videoId, title) => {
    const isSaved = watchLaterVideoIds.includes(videoId);
    const updated = isSaved
      ? watchLaterVideoIds.filter((id) => id !== videoId)
      : [...watchLaterVideoIds, videoId];

    setWatchLaterVideoIdsState(updated);
    saveWatchLaterVideos(updated);
    showToast(isSaved ? `Removed from Watch Later: ${title}` : `🔖 Added to Watch Later: ${title}`);
  };

  const handleLogRecentlyWatchedVideo = (entry) => {
    const updated = logRecentlyWatchedVideo(entry);
    setRecentlyWatchedVideosState(updated);
  };

  const handleSaveCustomVideos = (videos) => {
    setCustomVideosState(videos);
    saveCustomVideos(videos);
  };

  const handleSaveVideoPlaylists = (playlists) => {
    setVideoPlaylistsState(playlists);
    saveVideoPlaylists(playlists);
  };

  const handleSaveVideoBookmarks = (bookmarks) => {
    setVideoBookmarksState(bookmarks);
    saveVideoBookmarks(bookmarks);
  };

  const handleSaveAIConversations = (newConvs) => {
    setAiConversationsState(newConvs);
    saveAIConversations(newConvs);
  };

  const handleSavePlannedSessions = (newSessions) => {
    setPlannedSessionsState(newSessions);
    savePlannedSessions(newSessions);
  };

  const handleSaveUpcomingExams = (newExams) => {
    setUpcomingExamsState(newExams);
    saveUpcomingExams(newExams);
  };

  const handleAddCustomSubject = (newSub) => {
    const stamped = { ...newSub, _localUpdatedAt: new Date().toISOString() };
    const updated = [stamped, ...customSubjects];
    setCustomSubjectsState(updated);
    saveCustomSubjects(updated);
    cloudKnownIdsRef.current.customSubjects.add(stamped.id);
    queueAndSync([
      {
        domain: 'custom_subject',
        action: 'upsert',
        dedupeKey: `sub:${stamped.id}`,
        payload: stamped
      }
    ]);
  };

  const handleImportCurriculum = ({ metadata = {}, subjects: newSubs = [] }) => {
    // Prevent duplicate subjects by checking code and semester
    const existingKeys = new Set(
      customSubjects.map((s) => `${s.semester}_${(s.code || '').toUpperCase().trim()}`)
    );
    const nonDuplicates = newSubs
      .filter((s) => !existingKeys.has(`${s.semester}_${(s.code || '').toUpperCase().trim()}`))
      .map((s) => ({ ...s, _localUpdatedAt: new Date().toISOString() }));
    const updated = [...nonDuplicates, ...customSubjects];
    setCustomSubjectsState(updated);
    saveCustomSubjects(updated);

    const ops = nonDuplicates.map((s) => {
      cloudKnownIdsRef.current.customSubjects.add(s.id);
      return {
        domain: 'custom_subject',
        action: 'upsert',
        dedupeKey: `sub:${s.id}`,
        payload: s
      };
    });

    if (metadata.university || metadata.degree || metadata.regulation) {
      const updatedProfile = {
        ...profile,
        ...(metadata.university ? { college: metadata.university } : {}),
        ...(metadata.degree ? { degree: metadata.degree } : {}),
        ...(metadata.regulation ? { curriculum: metadata.regulation } : {}),
        _localUpdatedAt: new Date().toISOString(),
        _cloudUpdatedAt: cloudProfile?.updated_at || profile?._cloudUpdatedAt || null
      };
      setProfileState(updatedProfile);
      saveProfile(updatedProfile);
      ops.push({
        domain: 'profile',
        action: 'upsert',
        dedupeKey: 'profile:own',
        baseCloudUpdatedAt: cloudProfile?.updated_at || null,
        payload: updatedProfile
      });
    }

    if (ops.length > 0) queueAndSync(ops);
  };

  const handleUpdateSubject = (subjectId, updates) => {
    const nowIso = new Date().toISOString();
    const isCustom = customSubjects.some((cs) => cs.id === subjectId);
    if (isCustom) {
      const updated = customSubjects.map((cs) =>
        cs.id === subjectId ? { ...cs, ...updates, _localUpdatedAt: nowIso } : cs
      );
      setCustomSubjectsState(updated);
      saveCustomSubjects(updated);
      const targetSub = updated.find((cs) => cs.id === subjectId);
      if (targetSub) {
        cloudKnownIdsRef.current.customSubjects.add(subjectId);
        queueAndSync([
          {
            domain: 'custom_subject',
            action: 'upsert',
            dedupeKey: `sub:${subjectId}`,
            payload: targetSub
          }
        ]);
      }
    } else {
      const stampedUpdates = { ...updates, _localUpdatedAt: nowIso };
      const updatedOverrides = updateSubjectOverride(subjectId, stampedUpdates);
      setSubjectOverridesState(updatedOverrides);
      const mergedOverride = {
        ...(updatedOverrides[subjectId] || stampedUpdates),
        semester: selectedSubject?.semester || parseSemesterNumber(profile?.semester)
      };
      queueAndSync([
        {
          domain: 'subject_override',
          action: 'upsert',
          dedupeKey: `override:${subjectId}`,
          payload: {
            subjectId,
            override: mergedOverride
          }
        }
      ]);
    }
    setSelectedSubject((prev) => (prev && prev.id === subjectId ? { ...prev, ...updates } : prev));
  };

  const handleNavigate = (viewId) => {
    setActiveView(viewId);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Global search result navigation handler
  const handleNavigateToResult = (target) => {
    if (target.type === 'subject') {
      setSelectedSubject(target.data);
    } else if (target.type === 'topic') {
      setSelectedSubject(target.subject);
    } else if (target.type === 'python') {
      handleNavigate('python');
    } else if (target.type === 'video') {
      handleNavigate('videos');
    } else if (target.type === 'exam-prep' || target.type === 'exam') {
      handleNavigate('exam-prep');
    } else if (target.type === 'planner' || target.type === 'assignment') {
      handleNavigate('planner');
    } else if (target.type === 'ai' || target.type === 'ai-assistant') {
      handleNavigate('ai-assistant');
    }
  };

  // Ensure currentView is strictly one of the valid active sections
  const currentView = VALID_VIEWS.includes(activeView) ? activeView : 'dashboard';

  return (
    <div className="app-shell">
      {/* 1. Sidebar Navigation */}
      <Sidebar
        activeView={currentView}
        onNavigate={handleNavigate}
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
        profile={profile}
        onOpenProfile={() => setIsProfileOpen(true)}
        authSession={authSession}
        onOpenAuth={() => setIsAuthModalOpen(true)}
      />

      {/* Main Content Area */}
      <div className="main-content-wrap">
        {/* Top Navigation Header with Single Global Search & Profile */}
        <TopNav
          profile={profile}
          onOpenProfile={() => setIsProfileOpen(true)}
          authSession={authSession}
          syncStatus={syncStatus}
          pendingSyncCount={pendingSyncCount}
          onOpenAuth={() => setIsAuthModalOpen(true)}
          onToggleSidebar={() => setIsSidebarOpen((prev) => !prev)}
          searchTerm={searchTerm}
          onSearchChange={setSearchTerm}
          assignments={assignments}
          onNavigateToResult={handleNavigateToResult}
          onShowToast={showToast}
          onUpdateSemester={handleUpdateSemester}
          customSubjects={customSubjects}
          subjectOverrides={subjectOverrides}
        />

        {/* Scrollable Page Container */}
        <main className={`page-scroll-area ${currentView === 'ai-assistant' ? 'page-scroll-area-ai' : ''}`}>
          {currentView === 'dashboard' && (
            <DashboardView
              profile={profile}
              completedTopics={completedTopics}
              completedModuleIds={completedModuleIds}
              tasks={tasks}
              onSaveTasks={handleSaveTasks}
              quizHistory={quizHistory}
              assignments={assignments}
              studySessions={studySessions}
              plannedSessions={plannedSessions}
              upcomingExams={upcomingExams}
              recentlyWatchedVideos={recentlyWatchedVideos}
              watchLaterVideoIds={watchLaterVideoIds}
              completedVideoIds={completedVideoIds}
              onSelectSubject={(sub) => setSelectedSubject(sub)}
              onNavigate={handleNavigate}
              searchTerm={searchTerm}
              onShowToast={showToast}
              onOpenPlayground={() => setIsPlaygroundOpen(true)}
              customSubjects={customSubjects}
              subjectOverrides={subjectOverrides}
            />
          )}

          {currentView === 'learning-studio' && (
            <LearningStudioView
              profile={profile}
              completedTopics={completedTopics}
              customSubjects={customSubjects}
              subjectOverrides={subjectOverrides}
              onNavigate={handleNavigate}
            />
          )}

          {currentView === 'ai-assistant' && (
            <AIAssistantView
              profile={profile}
              conversations={aiConversations}
              onSaveConversations={handleSaveAIConversations}
              onNavigate={handleNavigate}
              onShowToast={showToast}
              onSaveNote={(note) => {
                const updatedNotes = [note, ...notes];
                handleSaveNotes(updatedNotes);
              }}
              customSubjects={customSubjects}
              subjectOverrides={subjectOverrides}
            />
          )}

          {currentView === 'subjects' && (
            <SubjectsView
              profile={profile}
              onSelectSubject={(sub) => setSelectedSubject(sub)}
              completedTopics={completedTopics}
              searchTerm={searchTerm}
              onShowToast={showToast}
              customSubjects={customSubjects}
              onAddCustomSubject={handleAddCustomSubject}
              onImportCurriculum={handleImportCurriculum}
              subjectOverrides={subjectOverrides}
              onOpenPlayground={() => setIsPlaygroundOpen(true)}
              onUpdateSemester={handleUpdateSemester}
            />
          )}

          {currentView === 'python' && (
            <PythonAcademyView
              completedModuleIds={completedModuleIds}
              onToggleModuleCompletion={handleTogglePythonModule}
              onShowToast={showToast}
            />
          )}

          {currentView === 'videos' && (
            <VideoLearningView
              completedVideoIds={completedVideoIds}
              onToggleCompleteVideo={handleToggleCompleteVideo}
              watchLaterVideoIds={watchLaterVideoIds}
              onToggleWatchLater={handleToggleWatchLater}
              recentlyWatchedVideos={recentlyWatchedVideos}
              onLogRecentlyWatchedVideo={handleLogRecentlyWatchedVideo}
              customVideos={customVideos}
              onSaveCustomVideos={handleSaveCustomVideos}
              videoPlaylists={videoPlaylists}
              onSaveVideoPlaylists={handleSaveVideoPlaylists}
              videoBookmarks={videoBookmarks}
              onSaveVideoBookmarks={handleSaveVideoBookmarks}
              profile={profile}
              onNavigate={handleNavigate}
              onShowToast={showToast}
              customSubjects={customSubjects}
              subjectOverrides={subjectOverrides}
            />
          )}

          {currentView === 'exam-prep' && (
            <ExamPrepView
              profile={profile}
              completedTopics={completedTopics}
              quizHistory={quizHistory}
              onShowToast={showToast}
              onNavigateToPython={() => handleNavigate('python')}
              onNavigate={handleNavigate}
              customSubjects={customSubjects}
              subjectOverrides={subjectOverrides}
            />
          )}

          {currentView === 'planner' && (
            <StudyPlannerView
              tasks={tasks}
              onSaveTasks={handleSaveTasks}
              assignments={assignments}
              profile={profile}
              onUpdateProfile={handleUpdateProfile}
              studySessions={studySessions}
              onLogStudySession={handleLogStudySession}
              plannedSessions={plannedSessions}
              onSavePlannedSessions={handleSavePlannedSessions}
              upcomingExams={upcomingExams}
              onSaveUpcomingExams={handleSaveUpcomingExams}
              completedTopics={completedTopics}
              onNavigate={handleNavigate}
              onShowToast={showToast}
              customSubjects={customSubjects}
              subjectOverrides={subjectOverrides}
            />
          )}
        </main>

        {/* Mobile Bottom Navigation Bar */}
        <BottomNav
          activeView={currentView}
          onNavigate={handleNavigate}
          onToggleSidebar={() => setIsSidebarOpen((prev) => !prev)}
        />
      </div>

      {/* Clickable Subject Detail Modal with Checkboxes, Assignments, Questions & Video Lectures */}
      {selectedSubject && (
        <SubjectModal
          subject={selectedSubject}
          completedTopicIds={completedTopics[selectedSubject.id] || []}
          onToggleTopic={handleToggleTopic}
          assignments={assignments.filter((a) => a.subjectId === selectedSubject.id)}
          onSaveAssignments={(newSubAsgs) => {
            const others = assignments.filter((a) => a.subjectId !== selectedSubject.id);
            handleSaveAssignments([...newSubAsgs, ...others]);
          }}
          subjectNotes={notes.filter((n) => n.subjectCode === selectedSubject.code)}
          onAddNote={handleAddNoteFromSubject}
          onOpenExam={() => handleNavigate('exam-prep')}
          onOpenVideos={() => handleNavigate('videos')}
          onOpenPythonAcademy={() => handleNavigate('python')}
          onOpenAIAssistant={() => handleNavigate('ai-assistant')}
          onClose={() => setSelectedSubject(null)}
          onShowToast={showToast}
          onUpdateSubject={handleUpdateSubject}
        />
      )}

      {/* First-Time Academic Onboarding Modal */}
      <AcademicOnboardingModal
        isOpen={isOnboardingOpen}
        initialProfile={profile}
        onComplete={handleCompleteOnboarding}
        onOpenSyllabusUpload={() => {
          setActiveView('subjects');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onShowToast={showToast}
      />

      {/* Editable Student Profile Modal */}
      {isProfileOpen && (
        <StudentProfileModal
          profile={profile}
          onSave={handleUpdateProfile}
          onClose={() => setIsProfileOpen(false)}
          onShowToast={showToast}
        />
      )}

      {/* Non-blocking Supabase Authentication & Sync Modal */}
      {isAuthModalOpen && (
        <AuthModal
          onClose={() => setIsAuthModalOpen(false)}
          authSession={authSession}
          cloudProfile={cloudProfile}
          localProfileName={profile?.name}
          workspaceState={{
            profile,
            completedTopics,
            completedModuleIds,
            tasks,
            notes,
            quizHistory,
            studySessions,
            completedVideoIds,
            watchLaterVideoIds,
            aiConversations,
            plannedSessions,
            upcomingExams,
            recentlyWatchedVideos,
            customVideos,
            videoPlaylists,
            videoBookmarks,
            customSubjects,
            subjectOverrides,
            assignments
          }}
          syncStatus={syncStatus}
          lastSyncedAt={lastSyncedAt}
          syncError={syncError}
          pendingSyncCount={pendingSyncCount}
          onRetrySync={() => authSession?.user && syncUserWorkspace(authSession.user)}
          onRestoreComplete={async () => {
            if (authSession?.user) {
              await syncUserWorkspace(authSession.user);
            }
          }}
          onAuthSuccess={({ session, cloudProfile: cp }) => {
            setAuthSession(session || null);
            if (cp) setCloudProfile(cp);
          }}
          onSignedOut={() => {
            setAuthSession(null);
            setCloudProfile(null);
            setSyncStatus(SYNC_STATUS.OFFLINE);
            setPendingSyncCount(0);
            setSyncError('');
            restoreLocalStateFromStorage();
          }}
          onShowToast={showToast}
        />
      )}

      {/* Interactive Engineering Playground Modal */}
      <EngineeringPlayground
        isOpen={isPlaygroundOpen}
        onClose={() => setIsPlaygroundOpen(false)}
      />

      {/* Toast Notification */}
      {toastMessage && <Toast message={toastMessage} onClose={() => setToastMessage(null)} />}
    </div>
  );
}
