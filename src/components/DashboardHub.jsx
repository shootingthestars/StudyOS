import React, { useMemo } from 'react';
import {
  Play,
  Kanban,
  GraduationCap,
  Briefcase,
  CalendarDays,
  ArrowRight,
  Bell,
  CheckCircle2,
  AlertTriangle,
  Trophy,
  Flame,
  BarChart3,
  Clock,
  BookOpen,
  Archive,
} from 'lucide-react';
import { evaluateActiveReminders, formatHeaderDate } from '../lib/reminders.js';
import { computeTimeSummary } from '../lib/analytics.js';
import { formatClock, formatHumanDuration } from '../lib/format.js';
import { TaskTimerButton } from './TaskTimerButton.jsx';

export function DashboardHub({
  courses,
  stats,
  tasks,
  academicCourses,
  calendarItems,
  internship,
  planner = { pages: [], items: [] },
  timeLogs = [],
  activeTimer = null,
  timerElapsedSeconds = 0,
  now,
  onNavigate,
  onOpenPlaylist,
  onSortOutReminder,
  onMarkTaskDone,
  onStartTimer,
  onPauseTimer,
  onResumeTimer,
  onStopTimer,
  onToggleFloatingTimer,
  floatingSupported = false,
  isFloatingOpen = false,
}) {
  const profile = stats?.profile || { level: 1, rank: 'Initiate Listener', totalXp: 0, selectedSemester: 3 };
  const timeSummary = useMemo(() => computeTimeSummary(timeLogs, now), [timeLogs, now]);
  const liveTodaySeconds = timeSummary.todaySeconds + (activeTimer ? timerElapsedSeconds : 0);
  const liveWeekSeconds = timeSummary.weekSeconds + (activeTimer ? timerElapsedSeconds : 0);
  const liveMonthSeconds = timeSummary.monthSeconds + (activeTimer ? timerElapsedSeconds : 0);
  const streak = stats?.streak || { currentStreak: 0 };

  const activeAlerts = useMemo(
    () => evaluateActiveReminders(calendarItems, now),
    [calendarItems, now]
  );

  const activeTasks = useMemo(
    () => tasks.filter((t) => !t.archived && t.status === 'active'),
    [tasks]
  );
  const plannedTasks = useMemo(
    () => tasks.filter((t) => !t.archived && t.status === 'planned'),
    [tasks]
  );

  const totalEpisodes = courses.reduce((s, c) => s + (c.totalCount || 0), 0);
  const doneEpisodes = courses.reduce((s, c) => s + (c.completedCount || 0), 0);

  const selectedSem = profile.selectedSemester || 3;
  const semCourses = academicCourses.filter(
    (c) => Number(c.semester) === Number(selectedSem)
  );
  const upcomingExams = semCourses.reduce(
    (s, c) => s + c.exams.filter((e) => !e.completed).length,
    0
  );

  const nextLectureCourse = useMemo(
    () => courses.find((c) => c.progressPct < 100) || courses[0] || null,
    [courses]
  );

  const internTasks = (internship?.tasks || []).filter((t) => !t.archived);
  const internParents = internTasks.filter((t) => !t.parentId);
  const internWeeks = internship?.weeklyPlans || [];
  const latestWeek = internWeeks[0] || null;

  const archivedTasksCount = tasks.filter((t) => t.archived).length;
  const archivedInternCount = (internship?.tasks || []).filter((t) => t.archived && !t.parentId).length;
  const archivedPlannerPagesCount = (planner?.pages || []).filter((p) => p.archived).length;
  const archivedPlannerItemsCount = (planner?.items || []).filter((i) => i.archived).length;
  const totalArchivedCount =
    archivedTasksCount + archivedInternCount + archivedPlannerPagesCount + archivedPlannerItemsCount;
  const plannerPagesActive = (planner?.pages || []).filter((p) => !p.archived).length;

  const tools = [
    {
      id: 'planner',
      title: 'Daily Planner',
      desc: 'Date-wise pages where you move through dates, write daily to-dos & notes, archive or delete.',
      stat: `${plannerPagesActive} active day page(s)`,
      cta: 'Open Daily Planner',
      icon: BookOpen,
    },
    {
      id: 'lectures',
      title: 'LectureTracker',
      desc: 'YouTube lectures & playlists, progress sliders, notes, links, and uploaded PDFs/files.',
      stat:
        courses.length > 0
          ? `${courses.length} tracked · ${doneEpisodes}/${totalEpisodes} episodes`
          : 'No lectures added yet',
      cta: 'Open LectureTracker',
      icon: Play,
    },
    {
      id: 'tasks',
      title: 'Tasks Kanban',
      desc: 'Active and Planned sections in Kanban style with drag-and-drop and full CRUD.',
      stat: `${activeTasks.length} Active · ${plannedTasks.length} Planned`,
      cta: 'Open Tasks Board',
      icon: Kanban,
    },
    {
      id: 'academics',
      title: 'College Academics',
      desc: `Semester ${selectedSem} courses, Quizzes, MTE, ETE scores, and filename material checklists.`,
      stat: `Sem ${selectedSem} · ${semCourses.length} course(s) · ${upcomingExams} pending exam(s)`,
      cta: 'Open Academics',
      icon: GraduationCap,
    },
    {
      id: 'internship',
      title: 'Internship Prep',
      desc: 'Prep tracks with unlimited nested subtasks, weekly planning, source dropdowns & notes.',
      stat:
        internParents.length > 0 || latestWeek
          ? `${internParents.length} track(s)${latestWeek ? ` · Week ${latestWeek.progressPct}%` : ''}`
          : 'Plan DSA, Dev & Weekly goals',
      cta: 'Open Internship',
      icon: Briefcase,
    },
    {
      id: 'calendar',
      title: 'Calendar & Reminders',
      desc: 'Schedule anything onto any date with 24h, 12h, and 6h escalating deadline alerts.',
      stat:
        activeAlerts.length > 0
          ? `${activeAlerts.length} active alert(s) now`
          : `${calendarItems.length} scheduled item(s)`,
      cta: 'Open Calendar',
      icon: CalendarDays,
    },
    {
      id: 'archive',
      title: 'Archive Vault',
      desc: 'Permanent searchable storage for completed Planner pages, Tasks, and Internship tracks with sources & notes.',
      stat: `${totalArchivedCount} archived record(s)`,
      cta: 'Open Archive',
      icon: Archive,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Greeting & Quick Stats */}
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-[#111114]">
        <div>
          <div className="font-mono-num text-[11px] font-bold uppercase tracking-wider text-red-600 dark:text-red-500">
            {formatHeaderDate(now)} · Main Planner
          </div>
          <h1 className="mt-1 text-xl font-extrabold tracking-tight text-zinc-950 dark:text-white sm:text-2xl">
            Your Study & Academic Command Center
          </h1>
          <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
            Choose a tool below, manage active deadlines, and keep your streak moving.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-2 rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2 text-xs dark:border-zinc-800 dark:bg-zinc-950">
            <Flame className="h-4 w-4 text-red-600 dark:text-red-500" />
            <span className="font-mono-num font-bold text-zinc-950 dark:text-white">
              {streak.currentStreak}d
            </span>
            <span className="text-zinc-500 dark:text-zinc-400">streak</span>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('trophies')}
            className="flex items-center gap-2 rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2 text-xs transition hover:border-red-500 dark:border-zinc-800 dark:bg-zinc-950"
          >
            <BarChart3 className="h-4 w-4 text-red-600 dark:text-red-500" />
            <span className="font-bold text-zinc-950 dark:text-white">
              Analytics
            </span>
          </button>
        </div>
      </section>

      {/* Active Reminders & Escalating Deadlines Banner */}
      {activeAlerts.length > 0 && (
        <section className="rounded-2xl border border-red-500/40 bg-red-500/[0.04] p-5 dark:bg-red-500/[0.07]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Bell className="h-4 w-4 text-red-600 dark:text-red-500" />
              <h2 className="text-sm font-extrabold text-zinc-950 dark:text-white">
                Active Reminders & Deadlines ({activeAlerts.length})
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('calendar')}
              className="text-xs font-bold text-red-600 hover:underline dark:text-red-400"
            >
              Open Calendar →
            </button>
          </div>

          <div className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {activeAlerts.map((al) => (
              <div
                key={al.id}
                className="flex items-start justify-between gap-3 rounded-xl border border-red-500/30 bg-white p-3.5 dark:bg-[#111114]"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="inline-flex items-center gap-1 rounded bg-red-600 px-1.5 py-0.5 font-mono-num text-[10px] font-bold text-white">
                      {al.severity >= 3 && <AlertTriangle className="h-3 w-3" />}
                      {al.badge}
                    </span>
                    <span className="font-mono-num text-[11px] font-semibold text-red-600 dark:text-red-400">
                      {al.countdownText}
                    </span>
                  </div>
                  <h3 className="truncate text-xs font-bold text-zinc-950 dark:text-white">
                    {al.title}
                  </h3>
                  <p className="font-mono-num text-[11px] text-zinc-500 dark:text-zinc-400">
                    {al.date} · {al.time}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => onSortOutReminder(al.id)}
                  title="Mark Sorted Out (stops future alerts)"
                  className="shrink-0 inline-flex items-center gap-1 rounded-lg bg-zinc-950 px-2.5 py-1.5 text-[11px] font-bold text-white transition hover:bg-red-600 dark:bg-white dark:text-zinc-950 dark:hover:bg-red-500 dark:hover:text-white"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>Sorted Out</span>
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Main Tools Selector Grid */}
      <section className="space-y-3">
        <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
          Select a Tool
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {tools.map((tool) => {
            const Icon = tool.icon;
            return (
              <button
                key={tool.id}
                type="button"
                onClick={() => onNavigate(tool.id)}
                className="group flex flex-col justify-between rounded-2xl border border-zinc-200 bg-white p-5 text-left transition hover:border-red-600 dark:border-zinc-800 dark:bg-[#111114] dark:hover:border-red-500"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-zinc-950 text-white transition group-hover:bg-red-600 dark:bg-zinc-900 dark:text-red-500 dark:group-hover:bg-red-600 dark:group-hover:text-white">
                      <Icon className="h-5 w-5" />
                    </div>
                    <span className="font-mono-num text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">
                      {tool.stat}
                    </span>
                  </div>
                  <h3 className="mt-4 text-base font-extrabold text-zinc-950 dark:text-white">
                    {tool.title}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
                    {tool.desc}
                  </p>
                </div>

                <div className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-red-600 dark:text-red-400">
                  <span>{tool.cta}</span>
                  <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-1" />
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Time Invested Analytics Summary */}
      <section className="rounded-2xl border border-zinc-200 bg-white p-5 space-y-4 dark:border-zinc-800 dark:bg-[#111114]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <BarChart3 className="h-4 w-4 text-red-600 dark:text-red-500" />
            <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Time Invested Analytics
            </h2>
            {activeTimer && (
              <div className="inline-flex flex-wrap items-center gap-1.5">
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono-num text-[10px] font-bold ${
                    activeTimer.isPaused
                      ? 'bg-zinc-200 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300'
                      : 'bg-red-600/15 text-red-600 dark:text-red-400'
                  }`}
                >
                  <Clock className={`h-3 w-3 ${activeTimer.isPaused ? '' : 'animate-pulse'}`} />
                  {activeTimer.isPaused ? 'Paused' : 'Live'}: {activeTimer.targetTitle} ({formatClock(timerElapsedSeconds)})
                </span>
                {floatingSupported && onToggleFloatingTimer && (
                  <button
                    type="button"
                    onClick={onToggleFloatingTimer}
                    className="rounded-full border border-zinc-200 px-2 py-0.5 text-[10px] font-bold text-zinc-700 hover:border-red-500 hover:text-red-600 dark:border-zinc-700 dark:text-zinc-300 dark:hover:border-red-500 dark:hover:text-red-400"
                  >
                    {isFloatingOpen ? 'Floating Pinned' : 'Pin Across Tabs'}
                  </button>
                )}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => onNavigate('trophies')}
            className="text-xs font-bold text-red-600 hover:underline dark:text-red-400"
          >
            Daily / Weekly / Monthly Analytics →
          </button>
        </div>

        <div className="grid gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 dark:border-zinc-800 dark:bg-zinc-950">
            <div className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">
              Today
            </div>
            <div className="mt-0.5 font-mono-num text-base font-extrabold text-zinc-950 dark:text-white">
              {formatHumanDuration(liveTodaySeconds)}
            </div>
          </div>
          <div className="rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 dark:border-zinc-800 dark:bg-zinc-950">
            <div className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">
              This Week
            </div>
            <div className="mt-0.5 font-mono-num text-base font-extrabold text-red-600 dark:text-red-400">
              {formatHumanDuration(liveWeekSeconds)}
            </div>
          </div>
          <div className="rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 dark:border-zinc-800 dark:bg-zinc-950">
            <div className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">
              This Month
            </div>
            <div className="mt-0.5 font-mono-num text-base font-extrabold text-zinc-950 dark:text-white">
              {formatHumanDuration(liveMonthSeconds)}
            </div>
          </div>
          <div className="rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 dark:border-zinc-800 dark:bg-zinc-950">
            <div className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">
              Sessions Logged
            </div>
            <div className="mt-0.5 font-mono-num text-base font-extrabold text-zinc-950 dark:text-white">
              {timeLogs.length}
            </div>
          </div>
        </div>

        {timeSummary.topWeekTasks.length > 0 ? (
          <div className="space-y-2 pt-1">
            <div className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">
              Top Tasks This Week
            </div>
            {(() => {
              const maxSec = Math.max(...timeSummary.topWeekTasks.map((t) => t.seconds), 1);
              return timeSummary.topWeekTasks.slice(0, 4).map((item) => {
                const pct = Math.max(4, Math.round((item.seconds / maxSec) * 100));
                return (
                  <div key={item.key} className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="truncate font-semibold text-zinc-900 dark:text-zinc-100">
                        {item.rootTitle && item.rootTitle !== item.title
                          ? `${item.rootTitle} › ${item.title}`
                          : item.title}
                        <span className="ml-1.5 text-[10px] font-normal text-zinc-500 dark:text-zinc-400">
                          · {item.scope === 'internship' ? 'Internship' : 'Task'} ({item.sessions}x)
                        </span>
                      </span>
                      <span className="shrink-0 font-mono-num font-bold text-red-600 dark:text-red-400">
                        {formatHumanDuration(item.seconds)}
                      </span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
                      <div
                        className="h-full rounded-full bg-red-600 dark:bg-red-500"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              });
            })()}
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-zinc-200 p-3 text-xs text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
            No task time logged yet. Start a timer on any Active Task below or inside Internship Prep to analyze your effort by date, week, and month.
          </div>
        )}
      </section>

      {/* Bottom Snapshot: Active Tasks + Continue Lecture */}
      <div className="grid gap-4 lg:grid-cols-12">
        {/* Active Tasks Preview */}
        <section className="lg:col-span-6 rounded-2xl border border-zinc-200 bg-white p-5 space-y-3 dark:border-zinc-800 dark:bg-[#111114]">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Active Tasks ({activeTasks.length})
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('tasks')}
              className="text-xs font-bold text-red-600 hover:underline dark:text-red-400"
            >
              Kanban Board →
            </button>
          </div>

          {activeTasks.length === 0 ? (
            <div className="rounded-xl border border-dashed border-zinc-200 p-4 text-xs text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
              No active tasks right now. Add tasks in the Tasks Kanban board.
            </div>
          ) : (
            <div className="space-y-2">
              {activeTasks.slice(0, 4).map((t) => (
                <div
                  key={t.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2.5 text-xs dark:border-zinc-800 dark:bg-zinc-950"
                >
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-bold text-zinc-950 dark:text-white">
                      {t.title}
                    </div>
                    <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                      {t.tag}
                      {t.dueDate ? ` · Due ${t.dueDate}` : ''}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    {onStartTimer && (
                      <TaskTimerButton
                        scope="task"
                        targetId={t.id}
                        investedSeconds={t.timeSpentSeconds || 0}
                        activeTimer={activeTimer}
                        timerElapsedSeconds={timerElapsedSeconds}
                        onStartTimer={onStartTimer}
                        onPauseTimer={onPauseTimer}
                        onResumeTimer={onResumeTimer}
                        onStopTimer={onStopTimer}
                        compact
                      />
                    )}
                    <button
                      type="button"
                      onClick={() => onMarkTaskDone(t.id)}
                      className="shrink-0 inline-flex items-center gap-1 rounded-lg bg-zinc-950 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-red-600 dark:bg-white dark:text-zinc-950 dark:hover:bg-red-500 dark:hover:text-white"
                    >
                      <CheckCircle2 className="h-3 w-3" />
                      Done
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* LectureTracker Quick Resume */}
        <section className="lg:col-span-6 rounded-2xl border border-zinc-200 bg-white p-5 space-y-3 dark:border-zinc-800 dark:bg-[#111114]">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Continue Lecture
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('lectures')}
              className="text-xs font-bold text-red-600 hover:underline dark:text-red-400"
            >
              All Lectures →
            </button>
          </div>

          {nextLectureCourse ? (
            <div className="flex items-center gap-4 rounded-xl border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-950">
              <div className="aspect-video w-28 shrink-0 overflow-hidden rounded-lg bg-zinc-900">
                {nextLectureCourse.thumbnailUrl && (
                  <img
                    src={nextLectureCourse.thumbnailUrl}
                    alt={nextLectureCourse.title}
                    className="h-full w-full object-cover"
                  />
                )}
              </div>
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="truncate text-sm font-bold text-zinc-950 dark:text-white">
                  {nextLectureCourse.title}
                </div>
                <div className="flex items-center justify-between font-mono-num text-[11px] text-zinc-500 dark:text-zinc-400">
                  <span>
                    {nextLectureCourse.completedCount}/{nextLectureCourse.totalCount} episodes
                  </span>
                  <span className="font-bold text-red-600 dark:text-red-400">
                    {nextLectureCourse.progressPct}%
                  </span>
                </div>
                <div className="h-1 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
                  <div
                    className="h-full bg-red-600 dark:bg-red-500"
                    style={{ width: `${nextLectureCourse.progressPct}%` }}
                  />
                </div>
                <button
                  type="button"
                  onClick={() =>
                    nextLectureCourse.type === 'playlist'
                      ? onOpenPlaylist(nextLectureCourse.id)
                      : onNavigate('lectures')
                  }
                  className="mt-1 inline-flex items-center gap-1 text-xs font-bold text-red-600 hover:underline dark:text-red-400"
                >
                  Open {nextLectureCourse.type === 'playlist' ? 'Playlist' : 'in Tracker'} →
                </button>
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-zinc-200 p-4 text-xs text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
              No lectures tracked yet. Open LectureTracker to paste a YouTube link.
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
