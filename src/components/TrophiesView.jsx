import React, { useMemo, useState } from 'react';
import {
  Trophy,
  Flame,
  Clock,
  CheckCircle2,
  Compass,
  Layers,
  Crown,
  Zap,
  BookOpen,
  Library,
  Lock,
  BarChart3,
  Trash2,
} from 'lucide-react';
import { formatHumanDuration } from '../lib/format.js';
import {
  computePeriodAnalytics,
  computeTimeSummary,
  getMondayOfDateKey,
  getRecentMonths,
  getRecentWeeks,
} from '../lib/analytics.js';
import { toLocalDateKey } from '../lib/reminders.js';

const ICON_MAP = {
  Compass,
  CheckCircle2,
  Layers,
  Crown,
  Flame,
  Zap,
  Clock,
  BookOpen,
  Library,
  Trophy,
};

export function TrophiesView({
  stats,
  timeLogs = [],
  now = new Date(),
  onDeleteTimeLog,
}) {
  const profile = stats?.profile || {};
  const streak = stats?.streak || {};
  const totals = stats?.totals || {};
  const achievements = stats?.achievements || [];
  const recentXp = stats?.recentXpEvents || [];

  const todayStr = toLocalDateKey(now);
  const [periodMode, setPeriodMode] = useState('day'); // 'day' | 'week' | 'month'
  const [selectedDay, setSelectedDay] = useState(todayStr);
  const [selectedWeek, setSelectedWeek] = useState(() => getMondayOfDateKey(todayStr));
  const [selectedMonth, setSelectedMonth] = useState(() => todayStr.slice(0, 7));

  const recentWeeks = useMemo(() => getRecentWeeks(now, 8), [now]);
  const recentMonths = useMemo(() => getRecentMonths(now, 6), [now]);
  const timeSummary = useMemo(() => computeTimeSummary(timeLogs, now), [timeLogs, now]);

  const activePeriodKey =
    periodMode === 'day' ? selectedDay : periodMode === 'week' ? selectedWeek : selectedMonth;

  const periodData = useMemo(
    () => computePeriodAnalytics(timeLogs, periodMode, activePeriodKey, now),
    [timeLogs, periodMode, activePeriodKey, now]
  );

  const maxBucketSec = Math.max(1, ...periodData.chartBuckets.map((b) => b.seconds));

  const heatmapDays = useMemo(() => {
    const map = new Map((stats?.activityHistory || []).map((a) => [a.date, a]));
    const days = [];
    const today = new Date();
    for (let i = 83; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      const key = `${y}-${m}-${day}`;
      const row = map.get(key);
      const mins = Math.floor((row?.studySeconds || 0) / 60);
      days.push({
        date: key,
        mins,
        xp: row?.xpEarned || 0,
        completed: row?.lecturesCompleted || 0,
      });
    }
    return days;
  }, [stats?.activityHistory]);

  const unlockedCount = achievements.filter((a) => a.unlocked).length;
  const curStreak = streak.currentStreak || 0;
  const bestStreak = streak.longestStreak || 0;

  return (
    <div className="space-y-6">
      {/* Task Time Analytics — Day / Week / Month */}
      <section className="rounded-2xl border border-zinc-200 bg-white p-5 space-y-5 dark:border-zinc-800 dark:bg-[#111114]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-red-600 text-white">
              <BarChart3 className="h-4 w-4" />
            </div>
            <div>
              <h1 className="text-base font-extrabold text-zinc-950 dark:text-white">
                Time Invested Analytics
              </h1>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Analyze time spent per task across daily, weekly, and monthly periods
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Period Mode Switcher */}
            <div className="flex items-center gap-1 rounded-xl border border-zinc-200 bg-zinc-50 p-1 dark:border-zinc-800 dark:bg-zinc-950">
              {[
                { id: 'day', label: 'Daily' },
                { id: 'week', label: 'Weekly' },
                { id: 'month', label: 'Monthly' },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setPeriodMode(m.id)}
                  className={`rounded-lg px-3 py-1 text-xs font-semibold transition ${
                    periodMode === m.id
                      ? 'bg-red-600 text-white'
                      : 'text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            {/* Period Picker */}
            {periodMode === 'day' && (
              <input
                type="date"
                value={selectedDay}
                onChange={(e) => setSelectedDay(e.target.value || todayStr)}
                aria-label="Select analytics date"
                className="rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-1.5 font-mono-num text-xs text-zinc-950 outline-none focus:border-red-600 dark:border-zinc-800 dark:bg-zinc-950 dark:text-white"
              />
            )}
            {periodMode === 'week' && (
              <select
                value={selectedWeek}
                onChange={(e) => setSelectedWeek(e.target.value)}
                aria-label="Select analytics week"
                className="rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs text-zinc-950 outline-none focus:border-red-600 dark:border-zinc-800 dark:bg-zinc-950 dark:text-white"
              >
                {recentWeeks.map((w) => (
                  <option key={w.key} value={w.key}>
                    {w.label}
                  </option>
                ))}
              </select>
            )}
            {periodMode === 'month' && (
              <select
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                aria-label="Select analytics month"
                className="rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs text-zinc-950 outline-none focus:border-red-600 dark:border-zinc-800 dark:bg-zinc-950 dark:text-white"
              >
                {recentMonths.map((mo) => (
                  <option key={mo.key} value={mo.key}>
                    {mo.label}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>

        {/* Summary Strip: Today / This Week / This Month / Selected Period */}
        <div className="grid gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-red-500/35 bg-red-500/[0.04] p-3.5 dark:bg-red-500/[0.08]">
            <div className="text-[10px] font-bold uppercase tracking-wider text-red-600 dark:text-red-400">
              Selected {periodMode}
            </div>
            <div className="mt-1 font-mono-num text-xl font-extrabold text-zinc-950 dark:text-white">
              {formatHumanDuration(periodData.totalSeconds)}
            </div>
            <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
              {periodData.sessionCount} timer session(s)
            </div>
          </div>

          <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3.5 dark:border-zinc-800 dark:bg-zinc-950">
            <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Today
            </div>
            <div className="mt-1 font-mono-num text-xl font-extrabold text-zinc-950 dark:text-white">
              {formatHumanDuration(timeSummary.todaySeconds)}
            </div>
          </div>

          <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3.5 dark:border-zinc-800 dark:bg-zinc-950">
            <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              This Week
            </div>
            <div className="mt-1 font-mono-num text-xl font-extrabold text-zinc-950 dark:text-white">
              {formatHumanDuration(timeSummary.weekSeconds)}
            </div>
          </div>

          <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3.5 dark:border-zinc-800 dark:bg-zinc-950">
            <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              This Month
            </div>
            <div className="mt-1 font-mono-num text-xl font-extrabold text-zinc-950 dark:text-white">
              {formatHumanDuration(timeSummary.monthSeconds)}
            </div>
          </div>
        </div>

        {/* Bar Chart */}
        <div className="rounded-xl border border-zinc-200 bg-zinc-50/70 p-4 dark:border-zinc-800 dark:bg-zinc-950/60">
          <div className="mb-3 flex items-center justify-between text-xs">
            <span className="font-bold text-zinc-800 dark:text-zinc-200">
              {periodMode === 'day'
                ? 'Last 14 Days (click a bar to inspect that date)'
                : periodMode === 'week'
                  ? 'Daily Breakdown Across Selected Week'
                  : 'Daily Breakdown Across Selected Month'}
            </span>
            <span className="font-mono-num text-[11px] text-zinc-500">
              Peak: {formatHumanDuration(maxBucketSec)}
            </span>
          </div>

          <div className="flex h-36 items-end gap-1.5">
            {periodData.chartBuckets.map((b) => {
              const hPct = b.seconds > 0 ? Math.max(8, Math.round((b.seconds / maxBucketSec) * 100)) : 3;
              const clickable = periodMode === 'day';
              return (
                <button
                  key={b.key}
                  type="button"
                  disabled={!clickable}
                  onClick={() => clickable && setSelectedDay(b.key)}
                  title={`${b.label}: ${formatHumanDuration(b.seconds)}`}
                  className={`group flex flex-1 flex-col items-center justify-end gap-1 h-full ${
                    clickable ? 'cursor-pointer' : 'cursor-default'
                  }`}
                >
                  <div className="flex w-full flex-1 items-end">
                    <div
                      className={`w-full rounded-t transition-all ${
                        b.active
                          ? 'bg-red-600 dark:bg-red-500'
                          : b.seconds > 0
                            ? 'bg-zinc-900 group-hover:bg-red-600 dark:bg-zinc-400 dark:group-hover:bg-red-500'
                            : 'bg-zinc-200 dark:bg-zinc-800'
                      }`}
                      style={{ height: `${hPct}%` }}
                    />
                  </div>
                  <span
                    className={`font-mono-num text-[9px] ${
                      b.active
                        ? 'font-bold text-red-600 dark:text-red-400'
                        : 'text-zinc-400'
                    }`}
                  >
                    {b.shortLabel}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Specific Task Breakdown + Session Log */}
        <div className="grid gap-5 lg:grid-cols-12">
          <div className="lg:col-span-7 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                Time by Specific Task ({periodData.taskBreakdown.length})
              </h2>
              <div className="flex items-center gap-2 text-[11px] font-mono-num">
                {periodData.scopeBreakdown.map((sc) => (
                  <span
                    key={sc.scope}
                    className="rounded border border-zinc-200 bg-zinc-50 px-2 py-0.5 text-zinc-700 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300"
                  >
                    {sc.label}: {formatHumanDuration(sc.seconds)}
                  </span>
                ))}
              </div>
            </div>

            {periodData.taskBreakdown.length === 0 ? (
              <div className="rounded-xl border border-dashed border-zinc-200 p-6 text-center text-xs text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
                No timed task sessions recorded in this {periodMode}. Start a timer on any Task or Internship track!
              </div>
            ) : (
              <div className="space-y-2">
                {periodData.taskBreakdown.map((item) => (
                  <div
                    key={item.key}
                    className="rounded-xl border border-zinc-200 bg-zinc-50/70 p-3 text-xs space-y-1.5 dark:border-zinc-800 dark:bg-zinc-950/60"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2">
                        <span
                          className={`shrink-0 rounded px-1.5 py-0.5 text-[9px] font-bold uppercase ${
                            item.scope === 'internship'
                              ? 'bg-red-600 text-white'
                              : 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950'
                          }`}
                        >
                          {item.scope === 'internship' ? 'Internship' : 'Task'}
                        </span>
                        <span className="truncate font-bold text-zinc-950 dark:text-white">
                          {item.rootTitle && item.rootTitle !== item.title
                            ? `${item.rootTitle} › ${item.title}`
                            : item.title}
                        </span>
                      </div>
                      <span className="font-mono-num shrink-0 font-bold text-red-600 dark:text-red-400">
                        {formatHumanDuration(item.seconds)} ({item.pct}%)
                      </span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
                      <div
                        className="h-full bg-red-600 dark:bg-red-500"
                        style={{ width: `${item.pct}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Session History */}
          <div className="lg:col-span-5 space-y-3">
            <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Timer Sessions ({periodData.sessions.length})
            </h2>

            {periodData.sessions.length === 0 ? (
              <div className="rounded-xl border border-dashed border-zinc-200 p-6 text-center text-xs text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
                Sessions will appear here once you stop a running task timer.
              </div>
            ) : (
              <div className="max-h-64 space-y-1.5 overflow-y-auto pr-1">
                {periodData.sessions.map((s) => (
                  <div
                    key={s.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-zinc-200 bg-zinc-50/70 px-3 py-2 text-xs dark:border-zinc-800 dark:bg-zinc-950/60"
                  >
                    <div className="min-w-0">
                      <div className="truncate font-semibold text-zinc-950 dark:text-white">
                        {s.targetTitle}
                      </div>
                      <div className="font-mono-num text-[10px] text-zinc-500 dark:text-zinc-400">
                        {s.date} · {formatHumanDuration(s.durationSeconds)}
                      </div>
                    </div>
                    {onDeleteTimeLog && (
                      <button
                        type="button"
                        onClick={() => onDeleteTimeLog(s.id)}
                        title="Delete session log"
                        className="shrink-0 p-1 text-zinc-400 hover:text-red-600 dark:hover:text-red-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Top Summary Stats Row (No XP / Levels / Ranks) */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-[#111114]">
          <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            <span>Study Streak</span>
            <Flame className="h-4 w-4 text-red-600 dark:text-red-500" />
          </div>
          <div className="mt-2 font-mono-num text-2xl font-extrabold text-zinc-950 dark:text-white">
            {curStreak} {curStreak === 1 ? 'day' : 'days'}
          </div>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            Best streak:{' '}
            <span className="font-mono-num font-semibold text-zinc-900 dark:text-zinc-200">
              {bestStreak} {bestStreak === 1 ? 'day' : 'days'}
            </span>
          </p>
        </div>

        <div className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-[#111114]">
          <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            <span>Lectures Watched</span>
            <CheckCircle2 className="h-4 w-4 text-red-600 dark:text-red-500" />
          </div>
          <div className="mt-2 font-mono-num text-2xl font-extrabold text-zinc-950 dark:text-white">
            {totals.completedLectures || 0}{' '}
            <span className="text-sm font-medium text-zinc-400">
              / {totals.totalLectures || 0}
            </span>
          </div>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            Across {totals.totalCourses || 0} tracked course(s)
          </p>
        </div>

        <div className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-[#111114]">
          <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            <span>Total Time Logged</span>
            <Clock className="h-4 w-4 text-red-600 dark:text-red-500" />
          </div>
          <div className="mt-2 font-mono-num text-2xl font-extrabold text-zinc-950 dark:text-white">
            {formatHumanDuration(totals.totalStudySeconds || 0)}
          </div>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            Today: {stats?.today?.studyMinutes || 0} min
          </p>
        </div>
      </div>

      {/* Activity Heatmap */}
      <div className="rounded-2xl border border-zinc-200 bg-white p-5 space-y-4 dark:border-zinc-800 dark:bg-[#111114]">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-zinc-950 dark:text-white">
              12-Week Study Consistency
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Includes both lecture sliders and timed task sessions
            </p>
          </div>
          <div className="flex items-center gap-1.5 text-[10px] text-zinc-500 dark:text-zinc-400">
            <span>Less</span>
            <span className="h-3 w-3 rounded bg-zinc-200 dark:bg-zinc-800" />
            <span className="h-3 w-3 rounded bg-red-300 dark:bg-red-950" />
            <span className="h-3 w-3 rounded bg-red-500 dark:bg-red-700" />
            <span className="h-3 w-3 rounded bg-red-600 dark:bg-red-500" />
            <span>More</span>
          </div>
        </div>

        <div className="grid grid-cols-12 gap-1.5 sm:grid-cols-14">
          {heatmapDays.map((d) => {
            let color =
              'bg-zinc-100 border-zinc-200 dark:bg-zinc-900 dark:border-zinc-800';
            if (d.mins >= 45)
              color = 'bg-red-600 border-red-600 dark:bg-red-500 dark:border-red-400';
            else if (d.mins >= 20)
              color = 'bg-red-500/80 border-red-500/50 dark:bg-red-700 dark:border-red-600';
            else if (d.mins >= 1 || d.completed > 0)
              color = 'bg-red-300/70 border-red-300 dark:bg-red-950 dark:border-red-900';

            return (
              <div
                key={d.date}
                title={`${d.date}: ${d.mins}m · ${d.completed} watched`}
                className={`aspect-square rounded border ${color} transition hover:scale-110`}
              />
            );
          })}
        </div>
      </div>
    </div>
  );
}
