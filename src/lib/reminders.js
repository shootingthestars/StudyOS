export function toLocalDateKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatHeaderDate(date = new Date()) {
  return date.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function formatRemaining(diffMs) {
  const totalMins = Math.max(1, Math.round(diffMs / 60000));
  const h = Math.floor(totalMins / 60);
  const m = totalMins % 60;
  if (h >= 24) {
    const d = Math.floor(h / 24);
    const remH = h % 24;
    return remH > 0 ? `${d}d ${remH}h` : `${d}d`;
  }
  if (h > 0) return m > 0 ? `${h}h ${m}m` : `${h}h`;
  return `${m}m`;
}

/**
 * Evaluate which calendar items and deadlines should actively remind the user right now.
 * - Sorted out items NEVER remind again.
 * - Deadlines remind at <= 24h (1 day before), <= 12h, <= 6h, and Overdue.
 * - Standard items remind on their exact date (`date === today`).
 */
export function evaluateActiveReminders(calendarItems = [], now = new Date()) {
  const todayStr = toLocalDateKey(now);
  const alerts = [];

  for (const item of calendarItems) {
    if (item.sortedOut) continue;

    const timeStr = item.time || (item.isDeadline ? '23:59' : '09:00');
    const target = new Date(`${item.date}T${timeStr}:00`);
    const diffMs = target.getTime() - now.getTime();
    const hoursLeft = diffMs / 3600000;

    if (item.isDeadline) {
      if (hoursLeft <= 0) {
        alerts.push({
          ...item,
          tier: 'overdue',
          severity: 4,
          badge: 'OVERDUE',
          countdownText: 'Deadline passed',
        });
      } else if (hoursLeft <= 6) {
        alerts.push({
          ...item,
          tier: '6h',
          severity: 3,
          badge: '6H ALERT',
          countdownText: `Due in ${formatRemaining(diffMs)}`,
        });
      } else if (hoursLeft <= 12) {
        alerts.push({
          ...item,
          tier: '12h',
          severity: 2,
          badge: '12H ALERT',
          countdownText: `Due in ${formatRemaining(diffMs)}`,
        });
      } else if (hoursLeft <= 24) {
        alerts.push({
          ...item,
          tier: '24h',
          severity: 1,
          badge: '24H ALERT',
          countdownText: `Due in ${formatRemaining(diffMs)}`,
        });
      } else if (item.date === todayStr) {
        alerts.push({
          ...item,
          tier: 'today',
          severity: 1,
          badge: 'DUE TODAY',
          countdownText: `Today at ${timeStr}`,
        });
      }
    } else if (item.date === todayStr) {
      alerts.push({
        ...item,
        tier: 'today',
        severity: 1,
        badge: 'TODAY',
        countdownText: `Today · ${timeStr}`,
      });
    }
  }

  alerts.sort((a, b) => {
    if (b.severity !== a.severity) return b.severity - a.severity;
    return `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`);
  });

  return alerts;
}
