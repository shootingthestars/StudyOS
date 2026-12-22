import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Calendar,
  Plus,
  CheckCircle2,
  Circle,
  Pencil,
  Save,
  Trash2,
  Archive,
  RotateCcw,
} from 'lucide-react';
import { toLocalDateKey } from '../lib/reminders.js';

function shiftDateKey(dateKey, deltaDays) {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, m - 1, d + deltaDays);
  return toLocalDateKey(dt);
}

function formatReadableDate(dateKey) {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function formatShortChipDate(dateKey) {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function PlannerPage({
  planner = { pages: [], items: [] },
  now = new Date(),
  onSaveNotes,
  onArchivePage,
  onDeletePage,
  onCreateItem,
  onUpdateItem,
  onDeleteItem,
  onOpenArchive,
}) {
  const todayKey = toLocalDateKey(now);
  const [selectedDate, setSelectedDate] = useState(todayKey);
  const [newItemTitle, setNewItemTitle] = useState('');
  const [notesDraft, setNotesDraft] = useState('');
  const [saveStatus, setSaveStatus] = useState('saved'); // 'saved' | 'dirty' | 'saving'
  const [confirmDeleteDay, setConfirmDeleteDay] = useState(false);

  const [editingItemId, setEditingItemId] = useState(null);
  const [editItemTitle, setEditItemTitle] = useState('');

  const saveTimerRef = useRef(null);
  const latestDraftRef = useRef({ date: selectedDate, notes: '' });

  const pages = planner?.pages || [];
  const allItems = planner?.items || [];

  const pageMap = useMemo(() => new Map(pages.map((p) => [p.date, p])), [pages]);
  const currentPage = pageMap.get(selectedDate) || null;
  const isDayArchived = Boolean(currentPage?.archived);

  const dayItems = useMemo(
    () => allItems.filter((i) => i.date === selectedDate && !i.archived),
    [allItems, selectedDate]
  );
  const completedCount = dayItems.filter((i) => i.completed).length;
  const progressPct =
    dayItems.length > 0 ? Math.round((completedCount / dayItems.length) * 100) : 0;

  // Recent non-archived dates that have content (notes or active items)
  const activeDates = useMemo(() => {
    const set = new Set();
    for (const p of pages) {
      if (!p.archived && p.notes?.trim()) set.add(p.date);
    }
    for (const i of allItems) {
      if (!i.archived) set.add(i.date);
    }
    return [...set].sort((a, b) => (a < b ? 1 : -1)).slice(0, 10);
  }, [pages, allItems]);

  // Sync draft when switching dates or server notes change
  useEffect(() => {
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    const serverNotes = currentPage?.notes || '';
    setNotesDraft(serverNotes);
    latestDraftRef.current = { date: selectedDate, notes: serverNotes };
    setSaveStatus('saved');
    setConfirmDeleteDay(false);
    setEditingItemId(null);
  }, [selectedDate, currentPage?.notes]);

  useEffect(() => {
    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, []);

  function handleNotesChange(val) {
    setNotesDraft(val);
    setSaveStatus('dirty');
    latestDraftRef.current = { date: selectedDate, notes: val };

    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(async () => {
      const target = latestDraftRef.current;
      setSaveStatus('saving');
      try {
        await onSaveNotes(target.date, target.notes);
        setSaveStatus('saved');
      } catch {
        setSaveStatus('dirty');
      }
    }, 650);
  }

  async function handleFlushSaveNotes() {
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    setSaveStatus('saving');
    try {
      await onSaveNotes(selectedDate, notesDraft);
      setSaveStatus('saved');
    } catch {
      setSaveStatus('dirty');
    }
  }

  async function handleAddItem(e) {
    e.preventDefault();
    const clean = newItemTitle.trim();
    if (!clean) return;
    await onCreateItem(selectedDate, clean);
    setNewItemTitle('');
  }

  async function handleSaveItemEdit(id) {
    const clean = editItemTitle.trim();
    if (!clean) return;
    await onUpdateItem(id, { title: clean });
    setEditingItemId(null);
  }

  const hasContentForDay = Boolean(currentPage?.notes?.trim()) || dayItems.length > 0;

  return (
    <div className="space-y-5">
      {/* Header & Date Navigation */}
      <section className="rounded-2xl border border-zinc-200 bg-white p-5 space-y-4 dark:border-zinc-800 dark:bg-[#111114]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-red-600 text-white">
              <BookOpen className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-extrabold tracking-tight text-zinc-950 dark:text-white">
                  Daily Planner
                </h1>
                {selectedDate === todayKey && (
                  <span className="rounded-md bg-red-600 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                    Today
                  </span>
                )}
              </div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Each date has its own fresh page with to-dos and notes.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center rounded-xl border border-zinc-200 bg-zinc-50 p-1 dark:border-zinc-800 dark:bg-zinc-950">
              <button
                type="button"
                onClick={() => setSelectedDate((d) => shiftDateKey(d, -1))}
                title="Previous day"
                className="rounded-lg p-1.5 text-zinc-600 hover:bg-white hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-white"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setSelectedDate(todayKey)}
                className="rounded-lg px-2.5 py-1 text-xs font-bold text-zinc-800 hover:bg-white dark:text-zinc-200 dark:hover:bg-zinc-900"
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => setSelectedDate((d) => shiftDateKey(d, 1))}
                title="Next day"
                className="rounded-lg p-1.5 text-zinc-600 hover:bg-white hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-white"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            <label className="relative inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs font-semibold text-zinc-800 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-200">
              <Calendar className="h-3.5 w-3.5 text-red-600 dark:text-red-500" />
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
                className="bg-transparent font-mono-num text-xs outline-none"
              />
            </label>
          </div>
        </div>

        {/* Active Date Heading + Day Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-200 pt-3.5 dark:border-zinc-800">
          <div>
            <h2 className="text-base font-extrabold text-zinc-950 dark:text-white">
              {formatReadableDate(selectedDate)}
            </h2>
            <p className="font-mono-num text-[11px] text-zinc-500 dark:text-zinc-400">
              {selectedDate} · {dayItems.length} item(s) · {completedCount} done
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isDayArchived ? (
              <>
                <button
                  type="button"
                  onClick={() => onArchivePage(selectedDate, false)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-950 px-3 py-1.5 text-xs font-bold text-white hover:bg-zinc-800 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Restore Day
                </button>
                {onOpenArchive && (
                  <button
                    type="button"
                    onClick={onOpenArchive}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 px-3 py-1.5 text-xs font-semibold text-zinc-700 hover:border-red-500 dark:border-zinc-800 dark:text-zinc-300"
                  >
                    Open Archive
                  </button>
                )}
              </>
            ) : (
              hasContentForDay && (
                <>
                  <button
                    type="button"
                    onClick={() => onArchivePage(selectedDate, true)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 px-3 py-1.5 text-xs font-semibold text-zinc-700 transition hover:border-red-500 hover:text-red-600 dark:border-zinc-800 dark:text-zinc-300 dark:hover:border-red-500 dark:hover:text-red-400"
                  >
                    <Archive className="h-3.5 w-3.5" />
                    Archive Day
                  </button>
                  {confirmDeleteDay ? (
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={async () => {
                          await onDeletePage(selectedDate);
                          setConfirmDeleteDay(false);
                        }}
                        className="rounded-xl bg-red-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-red-500"
                      >
                        Confirm Delete
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteDay(false)}
                        className="rounded-xl border border-zinc-200 px-2.5 py-1.5 text-xs font-semibold text-zinc-600 dark:border-zinc-800 dark:text-zinc-400"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteDay(true)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 px-3 py-1.5 text-xs font-semibold text-zinc-600 transition hover:border-red-500 hover:text-red-600 dark:border-zinc-800 dark:text-zinc-400 dark:hover:border-red-500 dark:hover:text-red-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete Day
                    </button>
                  )}
                </>
              )
            )}
          </div>
        </div>

        {/* Quick Jump to Recent Active Pages */}
        {activeDates.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            <span className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400 mr-1">
              Recent pages:
            </span>
            {activeDates.map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setSelectedDate(d)}
                className={`rounded-lg px-2 py-1 font-mono-num text-[11px] font-semibold transition ${
                  d === selectedDate
                    ? 'bg-red-600 text-white'
                    : 'border border-zinc-200 bg-zinc-50 text-zinc-700 hover:border-red-500 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300'
                }`}
              >
                {d === todayKey ? `Today (${formatShortChipDate(d)})` : formatShortChipDate(d)}
              </button>
            ))}
          </div>
        )}
      </section>

      {isDayArchived && (
        <div className="rounded-2xl border border-red-500/40 bg-red-500/[0.06] px-4 py-3 text-xs text-zinc-800 dark:text-zinc-200">
          This day page is currently stored in your <strong>Archive Vault</strong>. Restore it to edit or add new items for {selectedDate}.
        </div>
      )}

      {/* Main Split: Daily To-Do List + Free-Form Notes */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* To-Do Checklist */}
        <section className="lg:col-span-6 rounded-2xl border border-zinc-200 bg-white p-5 space-y-4 dark:border-zinc-800 dark:bg-[#111114]">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              To-Do List ({completedCount}/{dayItems.length})
            </h3>
            {dayItems.length > 0 && (
              <span className="font-mono-num text-xs font-bold text-red-600 dark:text-red-400">
                {progressPct}%
              </span>
            )}
          </div>

          {dayItems.length > 0 && (
            <div className="h-1.5 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
              <div
                className="h-full rounded-full bg-red-600 transition-all dark:bg-red-500"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          )}

          {!isDayArchived && (
            <form onSubmit={handleAddItem} className="flex gap-2">
              <input
                type="text"
                value={newItemTitle}
                onChange={(e) => setNewItemTitle(e.target.value)}
                placeholder={`What do you want to do on ${formatShortChipDate(selectedDate)}?`}
                className="flex-1 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs text-zinc-950 outline-none focus:border-red-600 dark:border-zinc-800 dark:bg-zinc-950 dark:text-white"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1 rounded-xl bg-red-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-red-500"
              >
                <Plus className="h-3.5 w-3.5" />
                Add
              </button>
            </form>
          )}

          {dayItems.length === 0 ? (
            <div className="rounded-xl border border-dashed border-zinc-200 p-5 text-center text-xs text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
              No to-dos for {formatShortChipDate(selectedDate)} yet.
            </div>
          ) : (
            <div className="space-y-2">
              {dayItems.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2.5 text-xs dark:border-zinc-800 dark:bg-zinc-950"
                >
                  {editingItemId === item.id ? (
                    <div className="flex flex-1 items-center gap-1.5">
                      <input
                        type="text"
                        value={editItemTitle}
                        onChange={(e) => setEditItemTitle(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') handleSaveItemEdit(item.id);
                          if (e.key === 'Escape') setEditingItemId(null);
                        }}
                        autoFocus
                        className="flex-1 rounded-lg border border-red-500 bg-white px-2 py-1 text-xs text-zinc-950 outline-none dark:bg-zinc-900 dark:text-white"
                      />
                      <button
                        type="button"
                        onClick={() => handleSaveItemEdit(item.id)}
                        className="rounded-lg bg-red-600 px-2 py-1 text-[11px] font-bold text-white hover:bg-red-500"
                      >
                        Save
                      </button>
                    </div>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => onUpdateItem(item.id, { completed: !item.completed })}
                        className="flex min-w-0 flex-1 items-center gap-2 text-left"
                      >
                        {item.completed ? (
                          <CheckCircle2 className="h-4 w-4 shrink-0 text-red-600 dark:text-red-500" />
                        ) : (
                          <Circle className="h-4 w-4 shrink-0 text-zinc-400" />
                        )}
                        <span
                          className={`break-words ${
                            item.completed
                              ? 'line-through text-zinc-500'
                              : 'font-semibold text-zinc-900 dark:text-zinc-100'
                          }`}
                        >
                          {item.title}
                        </span>
                      </button>

                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingItemId(item.id);
                            setEditItemTitle(item.title);
                          }}
                          title="Edit item"
                          className="rounded-lg p-1 text-zinc-400 hover:text-zinc-900 dark:hover:text-white"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onUpdateItem(item.id, { archived: true })}
                          title="Archive item"
                          className="rounded-lg p-1 text-zinc-400 hover:text-red-600 dark:hover:text-red-400"
                        >
                          <Archive className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteItem(item.id)}
                          title="Delete item"
                          className="rounded-lg p-1 text-zinc-400 hover:text-red-600 dark:hover:text-red-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Free-Form Daily Notes */}
        <section className="lg:col-span-6 rounded-2xl border border-zinc-200 bg-white p-5 flex flex-col gap-3 dark:border-zinc-800 dark:bg-[#111114]">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Daily Notes & Plan
            </h3>
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                {saveStatus === 'saving'
                  ? 'Saving...'
                  : saveStatus === 'dirty'
                    ? 'Unsaved changes'
                    : 'Saved'}
              </span>
              {!isDayArchived && (
                <button
                  type="button"
                  onClick={handleFlushSaveNotes}
                  className="inline-flex items-center gap-1 rounded-lg bg-zinc-950 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-red-600 dark:bg-white dark:text-zinc-950 dark:hover:bg-red-500 dark:hover:text-white"
                >
                  <Save className="h-3 w-3" />
                  Save
                </button>
              )}
            </div>
          </div>

          <textarea
            value={notesDraft}
            disabled={isDayArchived}
            onChange={(e) => handleNotesChange(e.target.value)}
            placeholder={`Write your plan, priorities, or thoughts for ${formatReadableDate(selectedDate)}...`}
            rows={12}
            className="min-h-[260px] flex-1 resize-y rounded-xl border border-zinc-200 bg-zinc-50 p-3.5 text-sm leading-relaxed text-zinc-950 outline-none focus:border-red-600 disabled:opacity-70 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
          />
        </section>
      </div>
    </div>
  );
}
