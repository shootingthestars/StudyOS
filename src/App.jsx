import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  Search,
  Sparkles,
  Trophy,
  AlertCircle,
  Loader2,
  BookOpenCheck,
} from 'lucide-react';
import { api } from './lib/api.js';
import { isSupabaseConfigured, supabase } from './lib/supabase.js';
import { AuthGate } from './components/AuthGate.jsx';
import { evaluateActiveReminders } from './lib/reminders.js';
import {
  calcTimerElapsedSeconds,
  closeFloatingTimer,
  getFloatingTimerMode,
  isFloatingTimerOpen,
  openFloatingTimer,
  subscribeFloatingTimerOpen,
  syncBrowserTabIndicator,
  syncFloatingTimerState,
} from './lib/floatingTimer.js';
import {
  playXpPing,
  playLectureClear,
  playLevelUp,
  playQuestClaim,
} from './lib/sound.js';
import { HeaderBar } from './components/HeaderBar.jsx';
import { DashboardHub } from './components/DashboardHub.jsx';
import { ImportHero } from './components/ImportHero.jsx';
import { CourseTile } from './components/CourseTile.jsx';
import { EditCourseModal } from './components/EditCourseModal.jsx';
import { PlaylistPage } from './components/PlaylistPage.jsx';
import { TasksPage } from './components/TasksPage.jsx';
import { PlannerPage } from './components/PlannerPage.jsx';
import { ArchivePage } from './components/ArchivePage.jsx';
import { AcademicsPage } from './components/AcademicsPage.jsx';
import { InternshipPage } from './components/InternshipPage.jsx';
import { InternshipTaskPage } from './components/InternshipTaskPage.jsx';
import { CalendarPage } from './components/CalendarPage.jsx';
import { TrophiesView } from './components/TrophiesView.jsx';
import { SettingsModal } from './components/SettingsModal.jsx';

const FILTER_TABS = [
  { id: 'all', label: 'All' },
  { id: 'in_progress', label: 'In Progress' },
  { id: 'not_started', label: 'Not Started' },
  { id: 'completed', label: 'Watched' },
  { id: 'playlists', label: 'Playlists' },
  { id: 'videos', label: 'Videos' },
];

function applyThemeClass(mode) {
  if (typeof document === 'undefined') return;
  if (mode === 'light') {
    document.documentElement.classList.remove('dark');
  } else {
    document.documentElement.classList.add('dark');
  }
  try {
    localStorage.setItem('lecturequest_theme', mode);
  } catch {
    // ignore
  }
}

function parseHashRoute() {
  if (typeof window === 'undefined') return { view: 'dashboard', playlistId: null, internTaskId: null };
  const h = window.location.hash || '';
  const pm = h.match(/^#\/playlist\/([a-zA-Z0-9-]+)$/);
  if (pm) return { view: 'playlist', playlistId: pm[1], internTaskId: null };
  const im = h.match(/^#\/internship\/task\/([a-zA-Z0-9-]+)$/);
  if (im) return { view: 'internship_task', playlistId: null, internTaskId: im[1] };
  if (h === '#/lectures') return { view: 'lectures', playlistId: null, internTaskId: null };
  if (h === '#/planner') return { view: 'planner', playlistId: null, internTaskId: null };
  if (h === '#/archive') return { view: 'archive', playlistId: null, internTaskId: null };
  if (h === '#/tasks') return { view: 'tasks', playlistId: null, internTaskId: null };
  if (h === '#/academics') return { view: 'academics', playlistId: null, internTaskId: null };
  if (h === '#/internship') return { view: 'internship', playlistId: null, internTaskId: null };
  if (h === '#/calendar') return { view: 'calendar', playlistId: null, internTaskId: null };
  if (h === '#/stats') return { view: 'trophies', playlistId: null, internTaskId: null };
  return { view: 'dashboard', playlistId: null, internTaskId: null };
}

export default function App() {
  const initialRoute = parseHashRoute();
  const [courses, setCourses] = useState([]);
  const [stats, setStats] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [academicCourses, setAcademicCourses] = useState([]);
  const [calendarItems, setCalendarItems] = useState([]);
  const [internship, setInternship] = useState({ tasks: [], weeklyPlans: [] });
  const [planner, setPlanner] = useState({ pages: [], items: [] });
  const [timeLogs, setTimeLogs] = useState([]);
  const [activeTimer, setActiveTimer] = useState(null);
  const [timerElapsedSeconds, setTimerElapsedSeconds] = useState(0);
  const [isFloatingOpen, setIsFloatingOpen] = useState(false);
  const floatingSupported = useMemo(() => getFloatingTimerMode() !== 'none', []);
  const timerCallbacksRef = useRef({});

  const [loading, setLoading] = useState(true);
  const [authReady, setAuthReady] = useState(!isSupabaseConfigured);
  const [session, setSession] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [now, setNow] = useState(() => new Date());

  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem('lecturequest_theme') === 'light' ? 'light' : 'dark';
    } catch {
      return 'dark';
    }
  });

  const [activeView, setActiveView] = useState(initialRoute.view);
  const [playlistCourseId, setPlaylistCourseId] = useState(initialRoute.playlistId);
  const [internTaskId, setInternTaskId] = useState(initialRoute.internTaskId);
  const [editingCourse, setEditingCourse] = useState(null);
  const [showSettings, setShowSettings] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [filterTab, setFilterTab] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [sortBy, setSortBy] = useState('recent');

  const [toasts, setToasts] = useState([]);

  const soundEnabled = stats?.profile?.soundEnabled ?? true;

  useEffect(() => {
    applyThemeClass(theme);
  }, [theme]);

  // Live minute ticker for date header & 24h/12h/6h deadline countdowns
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(id);
  }, []);

  const pushToast = useCallback((message, tone = 'xp') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { id, message, tone }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3100);
  }, []);

  const triggerConfetti = useCallback((big = false) => {
    try {
      confetti({
        particleCount: big ? 95 : 50,
        spread: big ? 80 : 55,
        origin: { y: 0.72 },
        colors: ['#DC2626', '#EF4444', '#FFFFFF', '#18181B'],
      });
    } catch {
      // ignore
    }
  }, []);

  const handleUnlockAchievements = useCallback(() => {}, []);

  useEffect(() => {
    return subscribeFloatingTimerOpen(setIsFloatingOpen);
  }, []);

  useEffect(() => {
    if (!activeTimer) {
      setTimerElapsedSeconds(0);
      syncBrowserTabIndicator(null, 0);
      return undefined;
    }

    const tick = () => {
      const elapsed = calcTimerElapsedSeconds(activeTimer);
      setTimerElapsedSeconds(elapsed);
      syncBrowserTabIndicator(activeTimer, elapsed);
    };

    tick();
    if (activeTimer.isPaused) {
      return undefined;
    }

    const id = setInterval(tick, 1000);
    window.addEventListener('focus', tick);
    document.addEventListener('visibilitychange', tick);
    return () => {
      clearInterval(id);
      window.removeEventListener('focus', tick);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [activeTimer]);

  useEffect(() => {
    syncFloatingTimerState({
      timer: activeTimer,
      theme,
      callbacks: timerCallbacksRef.current,
    });
  }, [activeTimer, theme]);

  useEffect(() => {
    if (loading || !activeTimer) return;
    const exists =
      activeTimer.scope === 'task'
        ? tasks.some((t) => t.id === activeTimer.targetId && !t.archived)
        : internship.tasks.some((t) => t.id === activeTimer.targetId && !t.archived);
    if (!exists) setActiveTimer(null);
  }, [loading, activeTimer, tasks, internship.tasks]);

  const loadState = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const data = await api.getState();
      setCourses(data.courses || []);
      setStats(data.stats || null);
      setTasks(data.tasks || []);
      setAcademicCourses(data.academicCourses || []);
      setCalendarItems(data.calendarItems || []);
      setInternship(data.internship || { tasks: [], weeklyPlans: [] });
      setPlanner(data.planner || { pages: [], items: [] });
      setTimeLogs(data.timeLogs || []);
      setActiveTimer(data.activeTimer || null);
      if (data.stats?.profile?.theme) {
        setTheme(data.stats.profile.theme === 'light' ? 'light' : 'dark');
      }
    } catch (err) {
      setLoadError(err.message || 'Could not reach local StudyOS backend.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return undefined;
    let active = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      setSession(data?.session || null);
      setAuthReady(true);
    });
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession || null);
      setAuthReady(true);
    });
    return () => {
      active = false;
      subscription?.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (isSupabaseConfigured && (!authReady || !session)) return;
    loadState();
  }, [authReady, session, loadState]);

  useEffect(() => {
    const onHashChange = () => {
      const route = parseHashRoute();
      setActiveView(route.view);
      setPlaylistCourseId(route.playlistId);
      setInternTaskId(route.internTaskId);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const activeAlerts = useMemo(
    () => evaluateActiveReminders(calendarItems, now),
    [calendarItems, now]
  );

  const navigateView = useCallback((view) => {
    setActiveView(view);
    setPlaylistCourseId(null);
    setInternTaskId(null);
    const hashMap = {
      dashboard: '',
      planner: '#/planner',
      lectures: '#/lectures',
      tasks: '#/tasks',
      academics: '#/academics',
      internship: '#/internship',
      calendar: '#/calendar',
      archive: '#/archive',
      trophies: '#/stats',
    };
    window.location.hash = hashMap[view] ?? '';
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const navigatePlaylist = useCallback((cid) => {
    setPlaylistCourseId(cid);
    setInternTaskId(null);
    setActiveView('playlist');
    window.location.hash = `#/playlist/${cid}`;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const navigateInternshipTask = useCallback((tid) => {
    setInternTaskId(tid);
    setPlaylistCourseId(null);
    setActiveView('internship_task');
    window.location.hash = `#/internship/task/${tid}`;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  function replaceCourseInList(updatedCourse) {
    if (!updatedCourse) return;
    setCourses((prev) => {
      const idx = prev.findIndex((c) => c.id === updatedCourse.id);
      if (idx === -1) return [updatedCourse, ...prev];
      const next = [...prev];
      next[idx] = updatedCourse;
      return next;
    });
    if (editingCourse?.id === updatedCourse.id) {
      setEditingCourse(updatedCourse);
    }
  }

  function replaceAcademicCourse(updated) {
    if (!updated) return;
    setAcademicCourses((prev) => {
      const idx = prev.findIndex((c) => c.id === updated.id);
      if (idx === -1) return [...prev, updated];
      const next = [...prev];
      next[idx] = updated;
      return next;
    });
  }

  async function handleToggleTheme() {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    applyThemeClass(next);
    try {
      const res = await api.updateProfile({ theme: next });
      setStats(res.stats);
    } catch {
      // localStorage already updated
    }
  }

  // LectureTracker Handlers
  async function handleImportUrl(payload) {
    const res = await api.importYouTube(payload);
    replaceCourseInList(res.course);
    setStats(res.stats);
    playQuestClaim(soundEnabled);
    pushToast(
      res.course.type === 'playlist'
        ? `Imported "${res.course.title}" (${res.course.totalCount} episodes)`
        : `Added "${res.course.title}"`,
      'success'
    );
    if (res.newlyUnlocked?.length) handleUnlockAchievements(res.newlyUnlocked);
  }

  async function handleCreateManual(payload) {
    const res = await api.createManualCourse(payload);
    replaceCourseInList(res.course);
    setStats(res.stats);
    playQuestClaim(soundEnabled);
    pushToast(`Created "${res.course.title}"`, 'success');
  }

  async function handleSaveCourseEdit(courseId, updates) {
    const res = await api.updateCourse(courseId, updates);
    replaceCourseInList(res.course);
    setStats(res.stats);
    pushToast('Course updated', 'success');
  }

  async function handleSyncPlaylist(courseId) {
    try {
      const res = await api.syncPlaylist(courseId);
      replaceCourseInList(res.course);
      setStats(res.stats);
      pushToast(
        res.addedCount > 0
          ? `Synced playlist: added ${res.addedCount} episode(s)`
          : 'Playlist is already up to date',
        'success'
      );
    } catch (err) {
      pushToast(err.message, 'error');
    }
  }

  async function handleAddLectureToCourse(courseId, url) {
    const res = await api.addLectureToCourse(courseId, url);
    replaceCourseInList(res.course);
    setStats(res.stats);
    pushToast('Video added to playlist', 'success');
  }

  async function handleDeleteCourse(courseId) {
    const res = await api.deleteCourse(courseId);
    setCourses((prev) => prev.filter((c) => c.id !== courseId));
    setStats(res.stats);
    if (playlistCourseId === courseId) {
      navigateView('lectures');
    }
    pushToast('Course deleted', 'info');
  }

  async function handleDeleteLecture(lectureId) {
    const res = await api.deleteLecture(lectureId);
    setStats(res.stats);
    if (res.deletedCourse) {
      setCourses((prev) => prev.filter((c) => !c.lectures.some((l) => l.id === lectureId)));
      navigateView('lectures');
    } else if (res.course) {
      replaceCourseInList(res.course);
    }
    pushToast('Episode removed', 'info');
  }

  const handleUpdateProgress = useCallback(
    async (lectureId, payload) => {
      const res = await api.updateLectureProgress(lectureId, payload);
      if (res.course) replaceCourseInList(res.course);
      if (res.stats) setStats(res.stats);

      if (res.playlistCompletedNow) {
        playLectureClear(soundEnabled);
        pushToast('Playlist completed!', 'success');
      } else if (res.lectureCompletedNow) {
        playLectureClear(soundEnabled);
        pushToast('Lecture marked as watched', 'success');
      }
      return res;
    },
    [soundEnabled, pushToast]
  );

  // Tasks Handlers
  async function handleCreateTask(payload) {
    const res = await api.createTask(payload);
    setTasks((prev) => [res.task, ...prev]);
    if (res.calendarItem) setCalendarItems((prev) => [...prev, res.calendarItem]);
    if (res.stats) setStats(res.stats);
    pushToast('Task added', 'success');
  }

  async function handleUpdateTask(taskId, updates) {
    const res = await api.updateTask(taskId, updates);
    setTasks((prev) => prev.map((t) => (t.id === taskId ? res.task : t)));
    if (res.stats) setStats(res.stats);
  }

  async function handleArchiveTask(taskId, archived = true) {
    const res = await api.archiveTask(taskId, archived);
    setTasks((prev) => prev.map((t) => (t.id === taskId ? res.task : t)));
    if ('activeTimer' in res) setActiveTimer(res.activeTimer || null);
    pushToast(archived ? 'Task moved to Archive Vault' : 'Task restored from Archive', 'info');
  }

  async function handleDeleteTask(taskId) {
    await api.deleteTask(taskId);
    setTasks((prev) => prev.filter((t) => t.id !== taskId));
    pushToast('Task deleted', 'info');
  }

  async function handleClearDoneTasks() {
    const res = await api.clearDoneTasks();
    setTasks(res.tasks || []);
    pushToast('Cleared completed tasks', 'info');
  }

  // College Academics Handlers
  async function handleSelectSemester(sem) {
    const res = await api.updateProfile({ selectedSemester: sem });
    setStats(res.stats);
  }

  async function handleCreateAcademicCourse(payload) {
    const res = await api.createAcademicCourse(payload);
    replaceAcademicCourse(res.academicCourse);
    pushToast(`Added ${res.academicCourse.name}`, 'success');
    return res.academicCourse;
  }

  async function handleUpdateAcademicCourse(id, updates) {
    const res = await api.updateAcademicCourse(id, updates);
    replaceAcademicCourse(res.academicCourse);
    pushToast('Course updated', 'success');
  }

  async function handleDeleteAcademicCourse(id) {
    await api.deleteAcademicCourse(id);
    setAcademicCourses((prev) => prev.filter((c) => c.id !== id));
    pushToast('Course deleted', 'info');
  }

  async function handleAddExam(courseId, payload) {
    const res = await api.addAcademicExam(courseId, payload);
    replaceAcademicCourse(res.academicCourse);
    if (res.calendarItem) setCalendarItems((prev) => [...prev, res.calendarItem]);
    pushToast(res.calendarItem ? 'Assessment & deadline added' : 'Assessment added', 'success');
  }

  async function handleUpdateExam(examId, updates) {
    const res = await api.updateAcademicExam(examId, updates);
    replaceAcademicCourse(res.academicCourse);
    pushToast('Assessment updated', 'success');
  }

  async function handleDeleteExam(examId) {
    const res = await api.deleteAcademicExam(examId);
    replaceAcademicCourse(res.academicCourse);
    pushToast('Assessment removed', 'info');
  }

  async function handleAddMaterials(courseId, names) {
    const res = await api.addAcademicMaterials(courseId, names);
    replaceAcademicCourse(res.academicCourse);
    return res.addedCount;
  }

  async function handleToggleMaterial(materialId, completed) {
    const res = await api.toggleAcademicMaterial(materialId, completed);
    replaceAcademicCourse(res.academicCourse);
    if (res.stats) setStats(res.stats);
  }

  async function handleDeleteMaterial(materialId) {
    const res = await api.deleteAcademicMaterial(materialId);
    replaceAcademicCourse(res.academicCourse);
  }

  // Calendar & Reminders Handlers
  async function handleCreateCalendarItem(payload) {
    const res = await api.createCalendarItem(payload);
    setCalendarItems((prev) => [...prev, res.calendarItem]);
    pushToast(
      res.calendarItem.isDeadline ? 'Deadline reminder scheduled' : 'Added to calendar',
      'success'
    );
  }

  async function handleUpdateCalendarItem(id, updates) {
    const res = await api.updateCalendarItem(id, updates);
    setCalendarItems((prev) => prev.map((c) => (c.id === id ? res.calendarItem : c)));
    if (updates.sortedOut === true) {
      pushToast('Marked Sorted Out — reminders cleared', 'success');
    }
  }

  async function handleDeleteCalendarItem(id) {
    await api.deleteCalendarItem(id);
    setCalendarItems((prev) => prev.filter((c) => c.id !== id));
    pushToast('Removed from calendar', 'info');
  }

  // Internship Handlers
  async function handleCreateInternshipTask(payload) {
    const res = await api.createInternshipTask(payload);
    setInternship(res.internship);
    pushToast(payload.parentId ? 'Subtask added' : 'Track added', 'success');
    return res.id;
  }

  async function handleUpdateInternshipTask(id, updates) {
    const res = await api.updateInternshipTask(id, updates);
    setInternship(res.internship);
    if (res.stats) setStats(res.stats);
  }

  async function handleDeleteInternshipTask(id) {
    const res = await api.deleteInternshipTask(id);
    setInternship(res.internship);
    pushToast('Task removed', 'info');
  }

  async function handleCreateInternshipSource(taskId, payload) {
    const res = await api.createInternshipSource(taskId, payload);
    setInternship(res.internship);
    pushToast('Source link saved', 'success');
  }

  async function handleUpdateInternshipSource(sourceId, updates) {
    const res = await api.updateInternshipSource(sourceId, updates);
    setInternship(res.internship);
    pushToast('Source updated', 'success');
  }

  async function handleDeleteInternshipSource(sourceId) {
    const res = await api.deleteInternshipSource(sourceId);
    setInternship(res.internship);
    pushToast('Source deleted', 'info');
  }

  async function handleCreateInternshipNote(taskId, payload) {
    const res = await api.createInternshipNote(taskId, payload);
    setInternship(res.internship);
    pushToast('Note saved', 'success');
  }

  async function handleUpdateInternshipNote(noteId, updates) {
    const res = await api.updateInternshipNote(noteId, updates);
    setInternship(res.internship);
    pushToast('Note updated', 'success');
  }

  async function handleDeleteInternshipNote(noteId) {
    const res = await api.deleteInternshipNote(noteId);
    setInternship(res.internship);
    pushToast('Note deleted', 'info');
  }

  async function handleCreateWeeklyPlan(payload) {
    const res = await api.createWeeklyPlan(payload);
    setInternship(res.internship);
    pushToast('Weekly plan created', 'success');
  }

  async function handleUpdateWeeklyPlan(id, updates) {
    const res = await api.updateWeeklyPlan(id, updates);
    setInternship(res.internship);
  }

  async function handleDeleteWeeklyPlan(id) {
    const res = await api.deleteWeeklyPlan(id);
    setInternship(res.internship);
    pushToast('Weekly plan deleted', 'info');
  }

  async function handleAddWeeklyGoal(planId, title) {
    const res = await api.addWeeklyGoal(planId, title);
    setInternship(res.internship);
  }

  async function handleToggleWeeklyGoal(goalId, completed) {
    const res = await api.toggleWeeklyGoal(goalId, completed);
    setInternship(res.internship);
  }

  async function handleDeleteWeeklyGoal(goalId) {
    const res = await api.deleteWeeklyGoal(goalId);
    setInternship(res.internship);
  }

  async function handleClaimQuest(questId) {
    try {
      const res = await api.claimQuest(questId);
      setStats(res.stats);
      playQuestClaim(soundEnabled);
      triggerConfetti(false);
      pushToast(`Bounty Claimed! +${res.xpGained} XP`, 'xp');
      if (res.leveledUp) {
        triggerConfetti(true);
        playLevelUp(soundEnabled);
        pushToast(`Level Up! Reached Level ${res.newLevel}`, 'trophy');
      }
    } catch (err) {
      pushToast(err.message, 'error');
    }
  }

  async function handleUpdateProfile(updates) {
    const res = await api.updateProfile(updates);
    setStats(res.stats);
  }

  async function handleStartTimer(scope, targetId) {
    const targetObj =
      scope === 'task'
        ? tasks.find((t) => t.id === targetId)
        : internship.tasks.find((t) => t.id === targetId);
    const previewTimer = {
      scope,
      targetId,
      targetTitle: targetObj?.title || 'Task Timer',
      rootTitle: '',
      category:
        scope === 'task'
          ? targetObj?.tag || 'Task'
          : targetObj?.category || 'Internship',
      startedAt: new Date().toISOString(),
      isPaused: false,
      accumulatedMs: 0,
    };

    const wasOpen = isFloatingTimerOpen();
    const hadPrevious = Boolean(activeTimer);
    // Open always-on-top floating PiP synchronously inside click gesture
    if (floatingSupported) {
      openFloatingTimer({
        timer: previewTimer,
        theme,
        callbacks: timerCallbacksRef.current,
      });
    }

    try {
      const res = await api.startTimer(scope, targetId);
      if (res.tasks) setTasks(res.tasks);
      if (res.internship) setInternship(res.internship);
      if (res.timeLogs) setTimeLogs(res.timeLogs);
      if (res.stats) setStats(res.stats);
      setActiveTimer(res.activeTimer || null);
      if (res.stoppedPrevious?.durationSeconds > 0) {
        pushToast(
          `Saved "${res.stoppedPrevious.targetTitle}" & started "${res.activeTimer?.targetTitle}"`,
          'info'
        );
      } else {
        pushToast(`Timer started: ${res.activeTimer?.targetTitle}`, 'success');
      }
    } catch (err) {
      if (!wasOpen && !hadPrevious) closeFloatingTimer();
      pushToast(err.message || 'Could not start timer', 'error');
    }
  }

  async function handlePauseTimer() {
    try {
      const res = await api.pauseTimer();
      if ('activeTimer' in res) setActiveTimer(res.activeTimer || null);
      pushToast('Timer paused', 'info');
    } catch (err) {
      pushToast(err.message || 'Could not pause timer', 'error');
    }
  }

  async function handleResumeTimer() {
    try {
      const res = await api.resumeTimer();
      if ('activeTimer' in res) setActiveTimer(res.activeTimer || null);
      pushToast('Timer resumed', 'success');
    } catch (err) {
      pushToast(err.message || 'Could not resume timer', 'error');
    }
  }

  async function handleStopTimer() {
    try {
      const res = await api.stopTimer();
      setActiveTimer(null);
      setTimerElapsedSeconds(0);
      closeFloatingTimer();
      if (res.tasks) setTasks(res.tasks);
      if (res.internship) setInternship(res.internship);
      if (res.timeLogs) setTimeLogs(res.timeLogs);
      if (res.stats) setStats(res.stats);
      if (res.logged) {
        pushToast('Timer stopped & time logged', 'success');
      } else {
        pushToast('Timer stopped (under 1s, not logged)', 'info');
      }
    } catch (err) {
      pushToast(err.message || 'Could not stop timer', 'error');
    }
  }

  async function handleToggleFloatingTimer() {
    if (isFloatingTimerOpen()) {
      await closeFloatingTimer();
      return;
    }
    if (!activeTimer) return;
    const res = await openFloatingTimer({
      timer: activeTimer,
      theme,
      callbacks: timerCallbacksRef.current,
      allowPopupFallback: true,
    });
    if (!res?.opened && res?.mode === 'blocked') {
      pushToast(
        'Browser blocked floating Picture-in-Picture / popup; live timer stays visible in the tab title.',
        'info'
      );
    }
  }

  timerCallbacksRef.current = {
    onPause: handlePauseTimer,
    onResume: handleResumeTimer,
    onStop: handleStopTimer,
  };

  async function handleDeleteTimeLog(id) {
    try {
      const res = await api.deleteTimeLog(id);
      if (res.tasks) setTasks(res.tasks);
      if (res.internship) setInternship(res.internship);
      if (res.timeLogs) setTimeLogs(res.timeLogs);
      pushToast('Time entry deleted', 'info');
    } catch (err) {
      pushToast(err.message || 'Could not delete time entry', 'error');
    }
  }

  async function handleArchiveInternshipTask(id, archived = true) {
    const res = await api.archiveInternshipTask(id, archived);
    if (res.internship) setInternship(res.internship);
    if ('activeTimer' in res) setActiveTimer(res.activeTimer || null);
    pushToast(
      archived
        ? 'Internship track archived (sources & notes saved)'
        : 'Internship track restored from Archive',
      'info'
    );
  }

  // Date-wise Daily Planner Handlers
  async function handleSavePlannerNotes(date, notes) {
    const res = await api.savePlannerNotes(date, notes);
    if (res.planner) setPlanner(res.planner);
  }

  async function handleArchivePlannerPage(date, archived = true) {
    const res = await api.archivePlannerPage(date, archived);
    if (res.planner) setPlanner(res.planner);
    pushToast(archived ? `Planner page ${date} archived` : `Planner page ${date} restored`, 'info');
  }

  async function handleDeletePlannerPage(date) {
    const res = await api.deletePlannerPage(date);
    if (res.planner) setPlanner(res.planner);
    pushToast(`Deleted planner page ${date}`, 'info');
  }

  async function handleCreatePlannerItem(date, title) {
    const res = await api.createPlannerItem(date, title);
    if (res.planner) setPlanner(res.planner);
  }

  async function handleUpdatePlannerItem(id, payload) {
    const res = await api.updatePlannerItem(id, payload);
    if (res.planner) setPlanner(res.planner);
    if (payload.archived === true) pushToast('To-do moved to Archive Vault', 'info');
    if (payload.archived === false) pushToast('To-do restored from Archive', 'info');
  }

  async function handleDeletePlannerItem(id) {
    const res = await api.deletePlannerItem(id);
    if (res.planner) setPlanner(res.planner);
    pushToast('To-do deleted', 'info');
  }

  async function handleImportBackup(json) {
    const res = await api.importBackup(json);
    setCourses(res.courses || []);
    setStats(res.stats || null);
    setTasks(res.tasks || []);
    setAcademicCourses(res.academicCourses || []);
    setCalendarItems(res.calendarItems || []);
    if (res.internship) setInternship(res.internship);
    if (res.planner) setPlanner(res.planner);
    setTimeLogs(res.timeLogs || []);
    setActiveTimer(res.activeTimer || null);
    pushToast('Local backup restored', 'success');
  }

  const availableCategories = useMemo(() => {
    const set = new Set(['All']);
    courses.forEach((c) => {
      if (c.category) set.add(c.category);
    });
    return [...set];
  }, [courses]);

  const filteredCourses = useMemo(() => {
    let list = [...courses];

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(
        (c) =>
          c.title.toLowerCase().includes(q) ||
          c.channel.toLowerCase().includes(q) ||
          c.lectures?.some((l) => l.title.toLowerCase().includes(q))
      );
    }

    if (categoryFilter !== 'All') {
      list = list.filter((c) => c.category === categoryFilter);
    }

    if (filterTab === 'in_progress') {
      list = list.filter((c) => c.progressPct > 0 && c.progressPct < 100);
    } else if (filterTab === 'not_started') {
      list = list.filter((c) => c.progressPct === 0);
    } else if (filterTab === 'completed') {
      list = list.filter((c) => c.progressPct === 100 && c.completedCount === c.totalCount);
    } else if (filterTab === 'playlists') {
      list = list.filter((c) => c.type === 'playlist');
    } else if (filterTab === 'videos') {
      list = list.filter((c) => c.type === 'video');
    }

    if (sortBy === 'almost_done') {
      list.sort((a, b) => {
        const aDone = a.progressPct === 100 ? -1 : a.progressPct;
        const bDone = b.progressPct === 100 ? -1 : b.progressPct;
        return bDone - aDone;
      });
    } else if (sortBy === 'shortest_left') {
      list.sort((a, b) => {
        const aRem = Math.max(0, (a.totalDurationSeconds || 0) - (a.totalWatchedSeconds || 0));
        const bRem = Math.max(0, (b.totalDurationSeconds || 0) - (b.totalWatchedSeconds || 0));
        return aRem - bRem;
      });
    } else if (sortBy === 'newest') {
      list.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    }

    return list;
  }, [courses, searchQuery, categoryFilter, filterTab, sortBy]);

  const activePlaylistCourse = useMemo(
    () => courses.find((c) => c.id === playlistCourseId) || null,
    [courses, playlistCourseId]
  );

  async function handleExportBackup() {
    try {
      const data = await api.exportBackup();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `studyos-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      pushToast('Backup JSON exported', 'success');
    } catch (err) {
      pushToast(err.message || 'Could not export backup', 'error');
    }
  }

  async function handleSignOut() {
    if (supabase) {
      await supabase.auth.signOut();
    }
    setShowSettings(false);
    setSession(null);
    setCourses([]);
    setTasks([]);
    setAcademicCourses([]);
    setCalendarItems([]);
    setInternship({ tasks: [], weeklyPlans: [] });
    setPlanner({ pages: [], items: [] });
    setTimeLogs([]);
    setActiveTimer(null);
  }

  if (isSupabaseConfigured && !authReady) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-3 bg-zinc-50 text-xs text-zinc-500 dark:bg-[#09090B] dark:text-zinc-400">
        <Loader2 className="h-7 w-7 animate-spin text-red-600" />
        <span>Checking session...</span>
      </div>
    );
  }

  if (isSupabaseConfigured && !session) {
    return <AuthGate onAuthSuccess={(s) => setSession(s)} />;
  }

  return (
    <div className="min-h-screen bg-[#FAFAFA] text-zinc-950 dark:bg-[#09090B] dark:text-zinc-50">
      <HeaderBar
        stats={stats}
        activeView={activeView}
        theme={theme}
        activeAlertCount={activeAlerts.length}
        activeTimer={activeTimer}
        timerElapsedSeconds={timerElapsedSeconds}
        isFloatingOpen={isFloatingOpen}
        floatingSupported={floatingSupported}
        now={now}
        onNavigate={navigateView}
        onToggleTheme={handleToggleTheme}
        onToggleSound={() => handleUpdateProfile({ soundEnabled: !soundEnabled })}
        onOpenSettings={() => setShowSettings(true)}
        onPauseTimer={handlePauseTimer}
        onResumeTimer={handleResumeTimer}
        onStopTimer={handleStopTimer}
        onToggleFloatingTimer={handleToggleFloatingTimer}
      />

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {loading ? (
          <div className="flex flex-col items-center justify-center gap-3 py-24 text-xs text-zinc-500 dark:text-zinc-400">
            <Loader2 className="h-7 w-7 animate-spin text-red-600" />
            <span>Loading your StudyOS workspace...</span>
          </div>
        ) : loadError ? (
          <div className="mx-auto max-w-lg rounded-2xl border border-red-500/30 bg-red-500/10 p-6 text-center space-y-3">
            <AlertCircle className="mx-auto h-8 w-8 text-red-600 dark:text-red-400" />
            <h2 className="text-base font-bold">Local Server Unavailable</h2>
            <p className="text-xs text-red-600 dark:text-red-300">{loadError}</p>
            <button
              type="button"
              onClick={loadState}
              className="rounded-xl bg-zinc-950 px-4 py-2 text-xs font-bold text-white dark:bg-white dark:text-zinc-950"
            >
              Retry
            </button>
          </div>
        ) : activeView === 'planner' ? (
          <PlannerPage
            planner={planner}
            now={now}
            onSaveNotes={handleSavePlannerNotes}
            onArchivePage={handleArchivePlannerPage}
            onDeletePage={handleDeletePlannerPage}
            onCreateItem={handleCreatePlannerItem}
            onUpdateItem={handleUpdatePlannerItem}
            onDeleteItem={handleDeletePlannerItem}
            onOpenArchive={() => navigateView('archive')}
          />
        ) : activeView === 'archive' ? (
          <ArchivePage
            planner={planner}
            tasks={tasks}
            internship={internship}
            onRestorePlannerPage={(date) => handleArchivePlannerPage(date, false)}
            onDeletePlannerPage={handleDeletePlannerPage}
            onRestorePlannerItem={(id) => handleUpdatePlannerItem(id, { archived: false })}
            onDeletePlannerItem={handleDeletePlannerItem}
            onRestoreTask={(id) => handleArchiveTask(id, false)}
            onDeleteTask={handleDeleteTask}
            onRestoreInternshipTask={(id) => handleArchiveInternshipTask(id, false)}
            onDeleteInternshipTask={handleDeleteInternshipTask}
          />
        ) : activeView === 'trophies' ? (
          <TrophiesView
            stats={stats}
            timeLogs={timeLogs}
            now={now}
            onDeleteTimeLog={handleDeleteTimeLog}
          />
        ) : activeView === 'tasks' ? (
          <TasksPage
            tasks={tasks}
            activeTimer={activeTimer}
            timerElapsedSeconds={timerElapsedSeconds}
            onStartTimer={handleStartTimer}
            onPauseTimer={handlePauseTimer}
            onResumeTimer={handleResumeTimer}
            onStopTimer={handleStopTimer}
            onCreateTask={handleCreateTask}
            onUpdateTask={handleUpdateTask}
            onArchiveTask={(id) => handleArchiveTask(id, true)}
            onDeleteTask={handleDeleteTask}
            onClearDone={handleClearDoneTasks}
          />
        ) : activeView === 'academics' ? (
          <AcademicsPage
            academicCourses={academicCourses}
            selectedSemester={stats?.profile?.selectedSemester || 3}
            onSelectSemester={handleSelectSemester}
            onCreateCourse={handleCreateAcademicCourse}
            onUpdateCourse={handleUpdateAcademicCourse}
            onDeleteCourse={handleDeleteAcademicCourse}
            onAddExam={handleAddExam}
            onUpdateExam={handleUpdateExam}
            onDeleteExam={handleDeleteExam}
            onAddMaterials={handleAddMaterials}
            onToggleMaterial={handleToggleMaterial}
            onDeleteMaterial={handleDeleteMaterial}
            onNotify={pushToast}
          />
        ) : activeView === 'calendar' ? (
          <CalendarPage
            calendarItems={calendarItems}
            now={now}
            onCreateItem={handleCreateCalendarItem}
            onUpdateItem={handleUpdateCalendarItem}
            onDeleteItem={handleDeleteCalendarItem}
          />
        ) : activeView === 'internship' ? (
          <InternshipPage
            internship={internship}
            activeTimer={activeTimer}
            timerElapsedSeconds={timerElapsedSeconds}
            onStartTimer={handleStartTimer}
            onPauseTimer={handlePauseTimer}
            onResumeTimer={handleResumeTimer}
            onStopTimer={handleStopTimer}
            onOpenTask={navigateInternshipTask}
            onCreateTask={handleCreateInternshipTask}
            onUpdateTask={handleUpdateInternshipTask}
            onArchiveTask={(id) => handleArchiveInternshipTask(id, true)}
            onDeleteTask={handleDeleteInternshipTask}
            onCreateSource={handleCreateInternshipSource}
            onDeleteSource={handleDeleteInternshipSource}
            onCreateWeeklyPlan={handleCreateWeeklyPlan}
            onUpdateWeeklyPlan={handleUpdateWeeklyPlan}
            onDeleteWeeklyPlan={handleDeleteWeeklyPlan}
            onAddWeeklyGoal={handleAddWeeklyGoal}
            onToggleWeeklyGoal={handleToggleWeeklyGoal}
            onDeleteWeeklyGoal={handleDeleteWeeklyGoal}
          />
        ) : activeView === 'internship_task' && internTaskId ? (
          <InternshipTaskPage
            taskId={internTaskId}
            internship={internship}
            activeTimer={activeTimer}
            timerElapsedSeconds={timerElapsedSeconds}
            onStartTimer={handleStartTimer}
            onPauseTimer={handlePauseTimer}
            onResumeTimer={handleResumeTimer}
            onStopTimer={handleStopTimer}
            onBack={() => navigateView('internship')}
            onOpenTask={navigateInternshipTask}
            onCreateTask={handleCreateInternshipTask}
            onUpdateTask={handleUpdateInternshipTask}
            onArchiveTask={(id) => handleArchiveInternshipTask(id, true)}
            onDeleteTask={handleDeleteInternshipTask}
            onCreateSource={handleCreateInternshipSource}
            onUpdateSource={handleUpdateInternshipSource}
            onDeleteSource={handleDeleteInternshipSource}
            onCreateNote={handleCreateInternshipNote}
            onUpdateNote={handleUpdateInternshipNote}
            onDeleteNote={handleDeleteInternshipNote}
          />
        ) : activeView === 'playlist' && activePlaylistCourse ? (
          <PlaylistPage
            course={activePlaylistCourse}
            onBack={() => navigateView('lectures')}
            onUpdateProgress={handleUpdateProgress}
            onSyncPlaylist={handleSyncPlaylist}
            onAddLecture={handleAddLectureToCourse}
            onDeleteLecture={handleDeleteLecture}
            onEditCourse={(c) => setEditingCourse(c)}
            onDeleteCourse={handleDeleteCourse}
            onCourseSynced={replaceCourseInList}
            onNotify={pushToast}
          />
        ) : activeView === 'lectures' ? (
          <div className="space-y-6">
            <ImportHero
              courses={courses}
              stats={stats}
              onImportUrl={handleImportUrl}
              onCreateManual={handleCreateManual}
              onUpdateProgress={handleUpdateProgress}
              onOpenPlaylist={navigatePlaylist}
              onClaimQuest={handleClaimQuest}
            />

            <section className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  {FILTER_TABS.map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setFilterTab(tab.id)}
                      className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                        filterTab === tab.id
                          ? 'bg-red-600 text-white'
                          : 'border border-zinc-200 bg-white text-zinc-600 hover:border-zinc-400 hover:text-zinc-950 dark:border-zinc-800 dark:bg-[#111114] dark:text-zinc-400 dark:hover:border-zinc-600 dark:hover:text-white'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search lectures..."
                      className="w-44 rounded-xl border border-zinc-200 bg-white py-1.5 pl-8 pr-3 text-xs text-zinc-950 placeholder-zinc-400 outline-none focus:border-red-600 dark:border-zinc-800 dark:bg-[#111114] dark:text-white dark:placeholder-zinc-500 sm:w-52"
                    />
                  </div>

                  {availableCategories.length > 2 && (
                    <select
                      value={categoryFilter}
                      onChange={(e) => setCategoryFilter(e.target.value)}
                      aria-label="Filter by category"
                      className="rounded-xl border border-zinc-200 bg-white px-3 py-1.5 text-xs text-zinc-700 outline-none focus:border-red-600 dark:border-zinc-800 dark:bg-[#11114] dark:text-zinc-200"
                    >
                      {availableCategories.map((c) => (
                        <option key={c} value={c}>
                          {c === 'All' ? 'All Categories' : c}
                        </option>
                      ))}
                    </select>
                  )}

                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value)}
                    aria-label="Sort quests"
                    className="rounded-xl border border-zinc-200 bg-white px-3 py-1.5 text-xs text-zinc-700 outline-none focus:border-red-600 dark:border-zinc-800 dark:bg-[#111114] dark:text-zinc-200"
                  >
                    <option value="recent">Pinned & Recent</option>
                    <option value="almost_done">Almost Finished</option>
                    <option value="shortest_left">Shortest Remaining</option>
                    <option value="newest">Newest Added</option>
                  </select>
                </div>
              </div>

              {filteredCourses.length > 0 ? (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {filteredCourses.map((course) => (
                    <CourseTile
                      key={course.id}
                      course={course}
                      onOpenPlaylist={navigatePlaylist}
                      onUpdateProgress={handleUpdateProgress}
                      onEdit={(c) => setEditingCourse(c)}
                      onSyncPlaylist={handleSyncPlaylist}
                      onDelete={handleDeleteCourse}
                    />
                  ))}
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-zinc-200 bg-white/60 px-6 py-16 text-center dark:border-zinc-800 dark:bg-[#111114]/50">
                  <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-red-600/10 text-red-600 dark:text-red-500">
                    <BookOpenCheck className="h-5 w-5" />
                  </div>
                  <h3 className="mt-3 text-sm font-bold text-zinc-950 dark:text-white">
                    {courses.length === 0 ? 'Your Library is Empty' : 'No matching lectures'}
                  </h3>
                  <p className="mt-1 max-w-md text-xs text-zinc-500 dark:text-zinc-400">
                    {courses.length === 0
                      ? 'Paste a YouTube video or playlist link above to create your tile and track your progress.'
                      : 'Try clearing your search or switching filter tabs.'}
                  </p>
                </div>
              )}
            </section>
          </div>
        ) : (
          <DashboardHub
            courses={courses}
            stats={stats}
            tasks={tasks}
            academicCourses={academicCourses}
            calendarItems={calendarItems}
            internship={internship}
            planner={planner}
            timeLogs={timeLogs}
            activeTimer={activeTimer}
            timerElapsedSeconds={timerElapsedSeconds}
            now={now}
            onNavigate={navigateView}
            onOpenPlaylist={navigatePlaylist}
            onSortOutReminder={(id) => handleUpdateCalendarItem(id, { sortedOut: true })}
            onMarkTaskDone={(id) => handleUpdateTask(id, { status: 'done' })}
            onStartTimer={handleStartTimer}
            onPauseTimer={handlePauseTimer}
            onResumeTimer={handleResumeTimer}
            onStopTimer={handleStopTimer}
            onToggleFloatingTimer={handleToggleFloatingTimer}
            floatingSupported={floatingSupported}
            isFloatingOpen={isFloatingOpen}
          />
        )}
      </main>

      {editingCourse && (
        <EditCourseModal
          course={editingCourse}
          onClose={() => setEditingCourse(null)}
          onSave={handleSaveCourseEdit}
          onAddLecture={handleAddLectureToCourse}
          onSyncPlaylist={handleSyncPlaylist}
        />
      )}

      {showSettings && (
        <SettingsModal
          profile={stats?.profile}
          theme={theme}
          userEmail={session?.user?.email || null}
          isCloud={isSupabaseConfigured}
          onToggleTheme={handleToggleTheme}
          onClose={() => setShowSettings(false)}
          onSaveSettings={handleUpdateProfile}
          onImportBackup={handleImportBackup}
          onExportBackup={handleExportBackup}
          onSignOut={isSupabaseConfigured ? handleSignOut : null}
        />
      )}

      {toasts.length > 0 && (
        <div className="pointer-events-none fixed top-20 right-5 z-50 flex flex-col items-end gap-2">
          {toasts.map((t) => (
            <div
              key={t.id}
              className={`animate-xp-toast pointer-events-auto flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-bold shadow-lg backdrop-blur-md ${
                t.tone === 'trophy' || t.tone === 'success'
                  ? 'border-red-600/60 bg-zinc-950 text-white dark:bg-red-600'
                  : t.tone === 'error'
                    ? 'border-red-600 bg-red-600 text-white'
                    : 'border-zinc-200 bg-white text-zinc-950 dark:border-zinc-800 dark:bg-zinc-950 dark:text-white'
              }`}
            >
              {t.tone === 'trophy' ? (
                <Trophy className="h-3.5 w-3.5 text-red-500 dark:text-white" />
              ) : (
                <Sparkles className="h-3.5 w-3.5 text-red-600 dark:text-red-400" />
              )}
              <span>{t.message}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
