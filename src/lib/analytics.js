import { toLocalDateKey } from './reminders.js';

export function getMondayOfDateKey(dateStr) {
  const d = new Date(`${dateStr}T00:00:00`);
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  return toLocalDateKey(d);
}

export function formatWeekLabel(mondayStr) {
  const mon = new Date(`${mondayStr}T00:00:00`);
  const sun = new Date(mon);
  sun.setDate(mon.getDate() + 6);
  const f = (d) => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  return `${f(mon)} – ${f(sun)}`;
}

export function formatMonthLabel(monthKey) {
  const [y, m] = monthKey.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });
}

export function getRecentWeeks(now = new Date(), count = 8) {
  const thisMon = getMondayOfDateKey(toLocalDateKey(now));
  const out = [];
  for (let i = 0; i < count; i++) {
    const d = new Date(`${thisMon}T00:00:00`);
    d.setDate(d.getDate() - i * 7);
    const key = toLocalDateKey(d);
    out.push({ key, label: i === 0 ? `This Week (${formatWeekLabel(key)})` : formatWeekLabel(key) });
  }
  return out;
}

export function getRecentMonths(now = new Date(), count = 6) {
  const out = [];
  for (let i = 0; i < count; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    out.push({ key, label: formatMonthLabel(key) });
  }
  return out;
}

export function computeTimeSummary(timeLogs = [], now = new Date()) {
  const todayStr = toLocalDateKey(now);
  const thisWeekMon = getMondayOfDateKey(todayStr);
  const thisMonthKey = todayStr.slice(0, 7);

  let todaySeconds = 0;
  let weekSeconds = 0;
  let monthSeconds = 0;
  let allTimeSeconds = 0;

  const taskTotals = new Map();

  for (const log of timeLogs) {
    const sec = log.durationSeconds || 0;
    allTimeSeconds += sec;
    if (log.date === todayStr) todaySeconds += sec;
    if (getMondayOfDateKey(log.date) === thisWeekMon) {
      weekSeconds += sec;
      const k = `${log.scope}:${log.targetId}`;
      const existing = taskTotals.get(k) || {
        key: k,
        scope: log.scope,
        targetId: log.targetId,
        title: log.targetTitle,
        rootTitle: log.rootTitle,
        category: log.category,
        seconds: 0,
        sessions: 0,
      };
      existing.seconds += sec;
      existing.sessions += 1;
      taskTotals.set(k, existing);
    }
    if (log.date.startsWith(thisMonthKey)) monthSeconds += sec;
  }

  const topWeekTasks = [...taskTotals.values()]
    .sort((a, b) => b.seconds - a.seconds)
    .slice(0, 5);

  return {
    todaySeconds,
    weekSeconds,
    monthSeconds,
    allTimeSeconds,
    topWeekTasks,
  };
}

export function computePeriodAnalytics(timeLogs = [], mode = 'day', selectedKey, now = new Date()) {
  const todayStr = toLocalDateKey(now);
  const activeKey =
    selectedKey ||
    (mode === 'day'
      ? todayStr
      : mode === 'week'
        ? getMondayOfDateKey(todayStr)
        : todayStr.slice(0, 7));

  let matchingLogs = [];
  let chartBuckets = [];

  if (mode === 'day') {
    matchingLogs = timeLogs.filter((l) => l.date === activeKey);
    // 14-day bar chart centered up to today (or activeKey if in future)
    const endDate = new Date(`${activeKey > todayStr ? activeKey : todayStr}T00:00:00`);
    const daySums = new Map();
    for (const l of timeLogs) {
      daySums.set(l.date, (daySums.get(l.date) || 0) + (l.durationSeconds || 0));
    }
    for (let i = 13; i >= 0; i--) {
      const d = new Date(endDate);
      d.setDate(endDate.getDate() - i);
      const k = toLocalDateKey(d);
      chartBuckets.push({
        key: k,
        label: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        shortLabel: String(d.getDate()),
        seconds: daySums.get(k) || 0,
        active: k === activeKey,
      });
    }
  } else if (mode === 'week') {
    matchingLogs = timeLogs.filter((l) => getMondayOfDateKey(l.date) === activeKey);
    const daySums = new Map();
    for (const l of matchingLogs) {
      daySums.set(l.date, (daySums.get(l.date) || 0) + (l.durationSeconds || 0));
    }
    const mon = new Date(`${activeKey}T00:00:00`);
    for (let i = 0; i < 7; i++) {
      const d = new Date(mon);
      d.setDate(mon.getDate() + i);
      const k = toLocalDateKey(d);
      chartBuckets.push({
        key: k,
        label: d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }),
        shortLabel: d.toLocaleDateString('en-US', { weekday: 'short' }),
        seconds: daySums.get(k) || 0,
        active: k === todayStr,
      });
    }
  } else {
    matchingLogs = timeLogs.filter((l) => l.date.startsWith(activeKey));
    const [y, m] = activeKey.split('-').map(Number);
    const daysInMonth = new Date(y, m, 0).getDate();
    const daySums = new Map();
    for (const l of matchingLogs) {
      daySums.set(l.date, (daySums.get(l.date) || 0) + (l.durationSeconds || 0));
    }
    for (let day = 1; day <= daysInMonth; day++) {
      const k = `${activeKey}-${String(day).padStart(2, '0')}`;
      chartBuckets.push({
        key: k,
        label: k,
        shortLabel: String(day),
        seconds: daySums.get(k) || 0,
        active: k === todayStr,
      });
    }
  }

  const totalSeconds = matchingLogs.reduce((s, l) => s + (l.durationSeconds || 0), 0);

  // Per-specific-task breakdown
  const byTaskMap = new Map();
  const byScopeMap = new Map([
    ['task', { scope: 'task', label: 'Tasks Kanban', seconds: 0, sessions: 0 }],
    ['internship', { scope: 'internship', label: 'Internship Tracks', seconds: 0, sessions: 0 }],
  ]);

  for (const log of matchingLogs) {
    const sec = log.durationSeconds || 0;
    const tk = `${log.scope}:${log.targetId}`;
    const item = byTaskMap.get(tk) || {
      key: tk,
      scope: log.scope,
      targetId: log.targetId,
      title: log.targetTitle,
      rootTitle: log.rootTitle,
      category: log.category,
      seconds: 0,
      sessions: 0,
    };
    item.seconds += sec;
    item.sessions += 1;
    byTaskMap.set(tk, item);

    const sc = byScopeMap.get(log.scope);
    if (sc) {
      sc.seconds += sec;
      sc.sessions += 1;
    }
  }

  const taskBreakdown = [...byTaskMap.values()]
    .sort((a, b) => b.seconds - a.seconds)
    .map((item) => ({
      ...item,
      pct: totalSeconds > 0 ? Math.round((item.seconds / totalSeconds) * 100) : 0,
    }));

  const scopeBreakdown = [...byScopeMap.values()].map((sc) => ({
    ...sc,
    pct: totalSeconds > 0 ? Math.round((sc.seconds / totalSeconds) * 100) : 0,
  }));

  return {
    mode,
    activeKey,
    totalSeconds,
    sessionCount: matchingLogs.length,
    chartBuckets,
    taskBreakdown,
    scopeBreakdown,
    sessions: matchingLogs,
  };
}
