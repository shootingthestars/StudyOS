import React, { useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  Bell,
  CheckCircle2,
  RotateCcw,
  Trash2,
  Clock,
  AlertTriangle,
  CalendarDays,
  Pencil,
  Save,
} from 'lucide-react';
import { evaluateActiveReminders, toLocalDateKey } from '../lib/reminders.js';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const CAL_CATEGORIES = ['General', 'Deadline', 'Exam', 'Task', 'Lecture', 'Personal'];

export function CalendarPage({
  calendarItems,
  now,
  onCreateItem,
  onUpdateItem,
  onDeleteItem,
}) {
  const todayStr = toLocalDateKey(now);
  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [viewYear, setViewYear] = useState(now.getFullYear());
  const [viewMonth, setViewMonth] = useState(now.getMonth()); // 0-11

  // Add item form
  const [title, setTitle] = useState('');
  const [time, setTime] = useState('09:00');
  const [category, setCategory] = useState('General');
  const [description, setDescription] = useState('');
  const [isDeadline, setIsDeadline] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  // Edit existing item
  const [editingId, setEditingId] = useState(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDate, setEditDate] = useState('');
  const [editTime, setEditTime] = useState('');
  const [editDeadline, setEditDeadline] = useState(false);

  const itemsByDate = useMemo(() => {
    const map = new Map();
    for (const item of calendarItems) {
      if (!map.has(item.date)) map.set(item.date, []);
      map.get(item.date).push(item);
    }
    return map;
  }, [calendarItems]);

  const activeAlerts = useMemo(
    () => evaluateActiveReminders(calendarItems, now),
    [calendarItems, now]
  );

  // Build calendar cells for current viewMonth
  const calendarCells = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1);
    const startOffset = firstDay.getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const cells = [];

    for (let i = 0; i < startOffset; i++) {
      cells.push(null);
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-${String(d).padStart(
        2,
        '0'
      )}`;
      cells.push({
        day: d,
        dateStr,
        items: itemsByDate.get(dateStr) || [],
      });
    }
    return cells;
  }, [viewYear, viewMonth, itemsByDate]);

  const selectedDayItems = useMemo(
    () => itemsByDate.get(selectedDate) || [],
    [itemsByDate, selectedDate]
  );

  const monthTitle = new Date(viewYear, viewMonth, 1).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });

  function prevMonth() {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  }

  function nextMonth() {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  }

  function jumpToToday() {
    setViewYear(now.getFullYear());
    setViewMonth(now.getMonth());
    setSelectedDate(todayStr);
  }

  async function handleAdd(e) {
    e.preventDefault();
    setError('');
    if (!title.trim()) {
      setError('Enter a reminder or event title.');
      return;
    }
    setSaving(true);
    try {
      await onCreateItem({
        title: title.trim(),
        description: description.trim(),
        category: isDeadline && category === 'General' ? 'Deadline' : category,
        date: selectedDate,
        time: time || (isDeadline ? '23:59' : '09:00'),
        isDeadline,
      });
      setTitle('');
      setDescription('');
      setIsDeadline(false);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveEdit(id) {
    if (!editTitle.trim()) return;
    await onUpdateItem(id, {
      title: editTitle.trim(),
      date: editDate,
      time: editTime,
      isDeadline: editDeadline,
    });
    setEditingId(null);
  }

  return (
    <div className="space-y-6">
      {/* Active Escalating Reminders Strip */}
      <section className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-[#111114]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Bell className="h-4 w-4 text-red-600 dark:text-red-500" />
            <h1 className="text-sm font-bold text-zinc-950 dark:text-white">
              Active Reminders & Deadline Alerts ({activeAlerts.length})
            </h1>
          </div>
          <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
            Deadlines escalate at 24h, 12h, and 6h before due time until marked Sorted Out
          </span>
        </div>

        {activeAlerts.length > 0 ? (
          <div className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {activeAlerts.map((al) => (
              <div
                key={al.id}
                className={`flex flex-col justify-between gap-3 rounded-xl border p-3.5 ${
                  al.severity >= 3
                    ? 'border-red-600 bg-red-600/10'
                    : 'border-red-500/35 bg-red-500/[0.04]'
                }`}
              >
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 rounded bg-red-600 px-1.5 py-0.5 font-mono-num text-[10px] font-bold text-white">
                      {al.severity >= 3 && <AlertTriangle className="h-3 w-3" />}
                      {al.badge}
                    </span>
                    <span className="font-mono-num text-[11px] font-semibold text-red-600 dark:text-red-400">
                      {al.countdownText}
                    </span>
                  </div>
                  <h3 className="text-xs font-bold text-zinc-950 dark:text-white">{al.title}</h3>
                  <p className="font-mono-num text-[11px] text-zinc-500 dark:text-zinc-400">
                    {al.date} · {al.time} · {al.category}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const [y, m] = al.date.split('-').map(Number);
                      setViewYear(y);
                      setViewMonth(m - 1);
                      setSelectedDate(al.date);
                    }}
                    className="text-[11px] font-semibold text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white"
                  >
                    View on Date
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateItem(al.id, { sortedOut: true })}
                    className="inline-flex items-center gap-1 rounded-lg bg-zinc-950 px-2.5 py-1.5 text-[11px] font-bold text-white transition hover:bg-red-600 dark:bg-white dark:text-zinc-950 dark:hover:bg-red-500 dark:hover:text-white"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Sorted Out
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="mt-2.5 text-xs text-zinc-500 dark:text-zinc-400">
            All clear right now — no active deadlines inside 24h or unsorted reminders for today.
          </p>
        )}
      </section>

      {/* Interactive Monthly Calendar + Day Panel */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Monthly Grid */}
        <section className="lg:col-span-7 rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-[#111114]">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CalendarDays className="h-4 w-4 text-red-600 dark:text-red-500" />
              <h2 className="text-base font-extrabold text-zinc-950 dark:text-white">
                {monthTitle}
              </h2>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={jumpToToday}
                className="rounded-xl border border-zinc-200 px-3 py-1.5 text-xs font-semibold text-zinc-700 hover:border-zinc-400 dark:border-zinc-800 dark:text-zinc-300"
              >
                Today
              </button>
              <button
                type="button"
                onClick={prevMonth}
                aria-label="Previous month"
                className="rounded-xl border border-zinc-200 p-1.5 text-zinc-600 hover:border-zinc-400 dark:border-zinc-800 dark:text-zinc-300"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={nextMonth}
                aria-label="Next month"
                className="rounded-xl border border-zinc-200 p-1.5 text-zinc-600 hover:border-zinc-400 dark:border-zinc-800 dark:text-zinc-300"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-7 gap-1.5 text-center text-[11px] font-bold uppercase tracking-wider text-zinc-400">
            {WEEKDAYS.map((d) => (
              <div key={d} className="py-1">
                {d}
              </div>
            ))}
          </div>

          <div className="mt-1 grid grid-cols-7 gap-1.5">
            {calendarCells.map((cell, idx) => {
              if (!cell) {
                return <div key={`empty-${idx}`} className="aspect-square rounded-xl" />;
              }
              const isToday = cell.dateStr === todayStr;
              const isSelected = cell.dateStr === selectedDate;
              const activeItems = cell.items.filter((i) => !i.sortedOut);
              const hasDeadline = activeItems.some((i) => i.isDeadline);
              const allSorted = cell.items.length > 0 && activeItems.length === 0;

              return (
                <button
                  key={cell.dateStr}
                  type="button"
                  onClick={() => setSelectedDate(cell.dateStr)}
                  className={`relative flex aspect-square flex-col items-start justify-between rounded-xl border p-1.5 text-left transition sm:p-2 ${
                    isSelected
                      ? 'border-red-600 bg-red-600 text-white shadow-sm'
                      : isToday
                        ? 'border-red-500/60 bg-red-500/[0.06] text-zinc-950 dark:text-white'
                        : 'border-zinc-200 bg-zinc-50/70 text-zinc-800 hover:border-zinc-400 dark:border-zinc-800 dark:bg-zinc-950/60 dark:text-zinc-200 dark:hover:border-zinc-600'
                  }`}
                >
                  <span className="font-mono-num text-xs font-bold">{cell.day}</span>

                  {cell.items.length > 0 && (
                    <div className="flex w-full items-center justify-between gap-1">
                      <div className="flex items-center gap-0.5">
                        {activeItems.slice(0, 3).map((it) => (
                          <span
                            key={it.id}
                            className={`h-1.5 w-1.5 rounded-full ${
                              isSelected
                                ? 'bg-white'
                                : it.isDeadline
                                  ? 'bg-red-600 dark:bg-red-500'
                                  : 'bg-zinc-500 dark:bg-zinc-400'
                            }`}
                          />
                        ))}
                        {allSorted && (
                          <CheckCircle2
                            className={`h-3 w-3 ${
                              isSelected ? 'text-white' : 'text-zinc-400'
                            }`}
                          />
                        )}
                      </div>
                      <span
                        className={`hidden font-mono-num text-[9px] font-bold sm:inline ${
                          isSelected
                            ? 'text-white/90'
                            : hasDeadline
                              ? 'text-red-600 dark:text-red-400'
                              : 'text-zinc-500'
                        }`}
                      >
                        {cell.items.length}
                      </span>
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </section>

        {/* Selected Date Schedule & Quick Add */}
        <section className="lg:col-span-5 flex flex-col rounded-2xl border border-zinc-200 bg-white p-5 space-y-4 dark:border-zinc-800 dark:bg-[#111114]">
          <div className="border-b border-zinc-200 pb-3 dark:border-zinc-800">
            <div className="text-[11px] font-bold uppercase tracking-wider text-red-600 dark:text-red-500">
              {selectedDate === todayStr ? 'Today' : 'Selected Date'}
            </div>
            <h2 className="mt-0.5 font-mono-num text-base font-extrabold text-zinc-950 dark:text-white">
              {new Date(`${selectedDate}T00:00:00`).toLocaleDateString('en-US', {
                weekday: 'long',
                month: 'long',
                day: 'numeric',
                year: 'numeric',
              })}
            </h2>
          </div>

          {/* Add to Selected Date Form */}
          <form onSubmit={handleAdd} className="space-y-2.5 rounded-xl border border-zinc-200 bg-zinc-50/70 p-3.5 dark:border-zinc-800 dark:bg-zinc-950/60">
            <div className="text-xs font-bold text-zinc-900 dark:text-zinc-100">
              Add to {selectedDate}
            </div>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Event, task, exam, or deadline title..."
              className="w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-950 placeholder-zinc-400 outline-none focus:border-red-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
            />
            <div className="grid grid-cols-2 gap-2">
              <div className="relative">
                <Clock className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
                <input
                  type="time"
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                  aria-label="Reminder time"
                  className="w-full rounded-xl border border-zinc-200 bg-white py-2 pl-8 pr-2 font-mono-num text-xs text-zinc-950 outline-none focus:border-red-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
                />
              </div>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                aria-label="Reminder category"
                className="rounded-xl border border-zinc-200 bg-white px-2.5 py-2 text-xs text-zinc-800 outline-none focus:border-red-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200"
              >
                {CAL_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Optional notes..."
              className="w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-950 placeholder-zinc-400 outline-none focus:border-red-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
            />

            <label className="flex cursor-pointer items-start gap-2 rounded-xl border border-zinc-200 bg-white p-2.5 text-xs dark:border-zinc-800 dark:bg-zinc-900">
              <input
                type="checkbox"
                checked={isDeadline}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setIsDeadline(checked);
                  if (checked && time === '09:00') setTime('23:59');
                }}
                className="mt-0.5 h-4 w-4 accent-red-600"
              />
              <div>
                <div className="font-semibold text-zinc-900 dark:text-zinc-100">
                  Mark as Deadline
                </div>
                <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  Reminds 1 day before, 12 hrs before, and 6 hrs before until sorted out
                </div>
              </div>
            </label>

            {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}

            <button
              type="submit"
              disabled={saving}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-red-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-red-500 disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{saving ? 'Adding...' : 'Add to Date'}</span>
            </button>
          </form>

          {/* Items on Selected Date */}
          <div className="flex-1 space-y-2 overflow-y-auto max-h-[360px]">
            {selectedDayItems.length === 0 ? (
              <p className="py-6 text-center text-xs text-zinc-500 dark:text-zinc-400">
                Nothing scheduled on {selectedDate}.
              </p>
            ) : (
              selectedDayItems.map((item) => {
                const isEditing = editingId === item.id;
                return (
                  <div
                    key={item.id}
                    className={`rounded-xl border p-3 text-xs transition ${
                      item.sortedOut
                        ? 'border-zinc-200 bg-zinc-50 opacity-65 dark:border-zinc-800 dark:bg-zinc-950/40'
                        : item.isDeadline
                          ? 'border-red-500/40 bg-red-500/[0.04]'
                          : 'border-zinc-200 bg-zinc-50/70 dark:border-zinc-800 dark:bg-zinc-950/60'
                    }`}
                  >
                    {isEditing ? (
                      <div className="space-y-2">
                        <input
                          type="text"
                          value={editTitle}
                          onChange={(e) => setEditTitle(e.target.value)}
                          className="w-full rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
                        />
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            type="date"
                            value={editDate}
                            onChange={(e) => setEditDate(e.target.value)}
                            className="rounded-lg border border-zinc-200 bg-white px-2 py-1.5 text-xs dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
                          />
                          <input
                            type="time"
                            value={editTime}
                            onChange={(e) => setEditTime(e.target.value)}
                            className="rounded-lg border border-zinc-200 bg-white px-2 py-1.5 text-xs dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
                          />
                        </div>
                        <label className="flex items-center gap-2 text-[11px]">
                          <input
                            type="checkbox"
                            checked={editDeadline}
                            onChange={(e) => setEditDeadline(e.target.checked)}
                            className="accent-red-600"
                          />
                          Deadline (24h / 12h / 6h alerts)
                        </label>
                        <div className="flex justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="rounded-lg border border-zinc-200 px-2.5 py-1 text-[11px] dark:border-zinc-800"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSaveEdit(item.id)}
                            className="inline-flex items-center gap-1 rounded-lg bg-red-600 px-2.5 py-1 text-[11px] font-bold text-white"
                          >
                            <Save className="h-3 w-3" /> Save
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              {item.isDeadline && (
                                <span className="rounded bg-red-600 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-white">
                                  Deadline
                                </span>
                              )}
                              <span className="rounded bg-zinc-200 px-1.5 py-0.5 text-[10px] font-semibold text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                                {item.category}
                              </span>
                              <span className="font-mono-num text-[11px] text-zinc-500">
                                {item.time}
                              </span>
                            </div>
                            <h4
                              className={`mt-1 font-bold ${
                                item.sortedOut
                                  ? 'line-through text-zinc-500'
                                  : 'text-zinc-950 dark:text-white'
                              }`}
                            >
                              {item.title}
                            </h4>
                            {item.description && (
                              <p className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                                {item.description}
                              </p>
                            )}
                          </div>

                          <div className="flex shrink-0 items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingId(item.id);
                                setEditTitle(item.title);
                                setEditDate(item.date);
                                setEditTime(item.time);
                                setEditDeadline(item.isDeadline);
                              }}
                              title="Edit"
                              className="rounded p-1 text-zinc-400 hover:text-zinc-950 dark:hover:text-white"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteItem(item.id)}
                              title="Delete"
                              className="rounded p-1 text-zinc-400 hover:text-red-600 dark:hover:text-red-400"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>

                        <div className="flex justify-end">
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateItem(item.id, { sortedOut: !item.sortedOut })
                            }
                            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                              item.sortedOut
                                ? 'border border-zinc-300 text-zinc-600 hover:border-red-500 hover:text-red-600 dark:border-zinc-700 dark:text-zinc-300'
                                : 'bg-zinc-950 text-white hover:bg-red-600 dark:bg-white dark:text-zinc-950 dark:hover:bg-red-500 dark:hover:text-white'
                            }`}
                          >
                            {item.sortedOut ? (
                              <>
                                <RotateCcw className="h-3 w-3" />
                                Sorted Out (Reopen)
                              </>
                            ) : (
                              <>
                                <CheckCircle2 className="h-3 w-3" />
                                Mark Sorted Out
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
